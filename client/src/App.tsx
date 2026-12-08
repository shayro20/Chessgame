import { Alert, Box, LinearProgress, Snackbar } from '@mui/material';
import Board from './components/Board';
import GamePanel from './components/GamePanel';
import Lobby from './components/Lobby';
import { useGameSocket } from './hooks/useGameSocket';

const initialRoom = new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? '';

export default function App() {
  const { status, game, color, error, clearError, createGame, joinGame, move, resign, rematch, leave } = useGameSocket();

  return (
    <>
      {status !== 'open' && <LinearProgress color="warning" sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 2 }} />}

      {!game ? (
        <Lobby initialRoom={initialRoom} onCreate={createGame} onJoin={joinGame} />
      ) : (
        <Box
          component="main"
          sx={{
            minHeight: '100vh',
            p: { xs: 1.5, md: 4 },
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'center', md: 'flex-start' },
            justifyContent: 'center',
            gap: { xs: 2, md: 4 },
          }}
        >
          <Box sx={{ flex: { xs: '0 0 auto', md: '1 1 640px' }, maxWidth: 640, width: '100%', display: 'flex', justifyContent: 'center' }}>
            <Board
              fen={game.fen}
              orientation={color ?? 'w'}
              playerColor={game.status === 'playing' ? color : null}
              lastMove={game.lastMove}
              inCheck={game.inCheck}
              onMove={move}
            />
          </Box>
          <Box sx={{ flex: '0 1 340px', width: '100%', maxWidth: { xs: 640, md: 340 } }}>
            <GamePanel game={game} color={color} onResign={resign} onRematch={rematch} onLeave={leave} />
          </Box>
        </Box>
      )}

      <Snackbar open={Boolean(error)} autoHideDuration={4000} onClose={clearError} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={clearError}>{error}</Alert>
      </Snackbar>
    </>
  );
}
