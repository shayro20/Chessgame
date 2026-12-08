import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, Tooltip, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import FlagIcon from '@mui/icons-material/Flag';
import ReplayIcon from '@mui/icons-material/Replay';
import LogoutIcon from '@mui/icons-material/Logout';
import type { Color, GameState, PlayerInfo } from '@chess/shared';

interface Props {
  game: GameState;
  color: Color | null;
  onResign: () => void;
  onRematch: () => void;
  onLeave: () => void;
}

const colorName = (c: Color) => (c === 'w' ? 'White' : 'Black');

/** One-line summary of where the game stands, from this player's point of view. */
function statusText(game: GameState, me: Color | null): string {
  const youWon = game.winner !== null && game.winner === me;
  switch (game.status) {
    case 'waiting':
      return 'Waiting for an opponent to join…';
    case 'playing':
      if (game.turn === me) return game.inCheck ? 'Check! Your move.' : 'Your move.';
      return `${colorName(game.turn)} to move${game.inCheck ? ' (check)' : ''}.`;
    case 'checkmate':
      return youWon ? 'Checkmate. You win!' : `Checkmate. ${colorName(game.winner!)} wins.`;
    case 'resigned':
      return youWon ? 'Your opponent resigned. You win!' : `${colorName(game.winner === 'w' ? 'b' : 'w')} resigned.`;
    case 'stalemate':
      return 'Stalemate. The game is a draw.';
    case 'draw':
      return `Draw by ${game.drawReason}.`;
    default:
      return '';
  }
}

function PlayerRow({ player, color, active, isYou }: { player: PlayerInfo | null; color: Color; active: boolean; isYou: boolean }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1.5}
      sx={{
        p: 1.25,
        borderRadius: 1,
        bgcolor: active ? 'rgba(224,178,92,0.15)' : 'transparent',
        border: '1px solid',
        borderColor: active ? 'primary.main' : 'divider',
      }}
    >
      <Box sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: color === 'w' ? '#fff' : '#111', border: '1px solid #888' }} />
      <Typography sx={{ flex: 1, fontWeight: 600 }} noWrap>
        {player?.name ?? 'Waiting…'} {isYou && <Typography component="span" color="text.secondary">(you)</Typography>}
      </Typography>
      {player && !player.connected && <Chip size="small" color="warning" label="offline" />}
    </Stack>
  );
}

export default function GamePanel({ game, color, onResign, onRematch, onLeave }: Props) {
  const [copied, setCopied] = useState(false);
  const movesRef = useRef<HTMLDivElement>(null);
  const over = !['waiting', 'playing'].includes(game.status);
  const top: Color = color === 'b' ? 'w' : 'b';
  const bottom: Color = top === 'w' ? 'b' : 'w';

  useEffect(() => {
    movesRef.current?.scrollTo({ top: movesRef.current.scrollHeight, behavior: 'smooth' });
  }, [game.history.length]);

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/?room=${game.roomId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // Pair moves into numbered rows: 1. e4 e5
  const rows: Array<[string, string | undefined]> = [];
  for (let i = 0; i < game.history.length; i += 2) rows.push([game.history[i].san, game.history[i + 1]?.san]);

  const rematchLabel =
    game.rematchRequestedBy === color
      ? 'Rematch requested…'
      : game.rematchRequestedBy
        ? 'Accept rematch'
        : 'Rematch';

  return (
    <Paper elevation={4} sx={{ p: 2.5, width: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Box>
          <Typography variant="overline" color="text.secondary">Game code</Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: 3, lineHeight: 1 }}>{game.roomId}</Typography>
        </Box>
        <Tooltip title={copied ? 'Copied!' : 'Copy invite link'}>
          <Button size="small" variant="outlined" startIcon={<ContentCopyIcon />} onClick={copyLink}>
            Invite
          </Button>
        </Tooltip>
      </Stack>

      <Stack spacing={1}>
        <PlayerRow player={game.players[top]} color={top} active={game.status === 'playing' && game.turn === top} isYou={color === top} />
        <PlayerRow player={game.players[bottom]} color={bottom} active={game.status === 'playing' && game.turn === bottom} isYou={color === bottom} />
      </Stack>

      <Alert severity={over ? (game.winner === color ? 'success' : 'info') : game.inCheck ? 'warning' : 'info'} variant="outlined">
        {statusText(game, color)}
      </Alert>

      <Box
        ref={movesRef}
        sx={{ flex: 1, minHeight: 120, maxHeight: 260, overflowY: 'auto', fontFamily: 'monospace', fontSize: 15, bgcolor: 'rgba(0,0,0,0.2)', borderRadius: 1, p: 1 }}
      >
        {rows.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 1, fontSize: 14 }}>No moves yet.</Typography>
        ) : (
          rows.map(([w, b], i) => (
            <Box key={i} sx={{ display: 'grid', gridTemplateColumns: '36px 1fr 1fr', px: 1, py: 0.25, '&:nth-of-type(odd)': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
              <Box sx={{ color: 'text.secondary' }}>{i + 1}.</Box>
              <Box>{w}</Box>
              <Box>{b}</Box>
            </Box>
          ))
        )}
      </Box>

      <Stack direction="row" spacing={1}>
        {over ? (
          <Button
            fullWidth
            variant="contained"
            startIcon={<ReplayIcon />}
            onClick={onRematch}
            disabled={game.rematchRequestedBy === color}
          >
            {rematchLabel}
          </Button>
        ) : (
          <Button
            fullWidth
            variant="outlined"
            color="error"
            startIcon={<FlagIcon />}
            onClick={() => window.confirm('Resign this game?') && onResign()}
            disabled={game.status !== 'playing'}
          >
            Resign
          </Button>
        )}
        <Button variant="text" startIcon={<LogoutIcon />} onClick={onLeave}>
          Leave
        </Button>
      </Stack>
    </Paper>
  );
}
