import { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { Chess, type Square } from 'chess.js';
import type { Color, MoveInput, PromotionPiece } from '@chess/shared';
import PromotionDialog from './PromotionDialog';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

// Filled glyphs for both sides; color comes from CSS. ︎ forces text (not emoji) rendering.
const GLYPHS: Record<string, string> = {
  k: '♚︎', q: '♛︎', r: '♜︎',
  b: '♝︎', n: '♞︎', p: '♟︎',
};

interface BoardProps {
  fen: string;
  orientation: Color;
  /** Null when the player may not move (not their turn, game over, spectator). */
  playerColor: Color | null;
  lastMove: { from: string; to: string } | null;
  inCheck: boolean;
  onMove: (move: MoveInput) => void;
}

export default function Board({ fen, orientation, playerColor, lastMove, inCheck, onMove }: BoardProps) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);

  const canMove = playerColor !== null && chess.turn() === playerColor;

  // Legal destinations for the selected piece, computed locally for instant feedback.
  // The server still validates every move.
  const targets = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set(chess.moves({ square: selected, verbose: true }).map((m) => m.to));
  }, [chess, selected]);

  const kingSquare = useMemo(() => {
    if (!inCheck) return null;
    for (const row of chess.board()) {
      for (const sq of row) if (sq && sq.type === 'k' && sq.color === chess.turn()) return sq.square;
    }
    return null;
  }, [chess, inCheck]);

  const files = orientation === 'w' ? FILES : [...FILES].reverse();
  const ranks = orientation === 'w' ? RANKS : [...RANKS].reverse();

  const tryMove = (from: Square, to: Square) => {
    const piece = chess.get(from);
    const isPromotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1');
    if (isPromotion) setPendingPromotion({ from, to });
    else onMove({ from, to });
    setSelected(null);
  };

  const handleSquareClick = (square: Square) => {
    if (!canMove) return;
    const piece = chess.get(square);
    if (selected && targets.has(square)) return tryMove(selected, square);
    if (piece && piece.color === playerColor) setSelected(square === selected ? null : square);
    else setSelected(null);
  };

  const handlePromotion = (promotion: PromotionPiece | null) => {
    if (pendingPromotion && promotion) onMove({ ...pendingPromotion, promotion });
    setPendingPromotion(null);
  };

  return (
    <Box
      role="grid"
      aria-label="Chess board"
      sx={{
        width: '100%',
        maxWidth: 'min(640px, calc(100vh - 160px))',
        aspectRatio: '1 / 1',
        display: 'grid',
        gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
        gridTemplateRows: 'repeat(8, minmax(0, 1fr))',
        borderRadius: 1,
        overflow: 'hidden',
        boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
        userSelect: 'none',
        containerType: 'inline-size',
      }}
    >
      {ranks.map((rank, r) =>
        files.map((file, f) => {
          const square = `${file}${rank}` as Square;
          const piece = chess.get(square);
          const isLight = (FILES.indexOf(file) + Number(rank)) % 2 === 1;
          const isSelected = selected === square;
          const isLast = lastMove?.from === square || lastMove?.to === square;
          const isTarget = targets.has(square);
          const isChecked = kingSquare === square;

          let bg = isLight ? '#eeeed2' : '#769656';
          if (isLast) bg = isLight ? '#f6f669' : '#baca2b';
          if (isSelected) bg = isLight ? '#f7ec74' : '#dac34b';

          return (
            <Box
              key={square}
              role="gridcell"
              aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
              onClick={() => handleSquareClick(square)}
              sx={{
                position: 'relative',
                bgcolor: bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: canMove && (isTarget || piece?.color === playerColor) ? 'pointer' : 'default',
                backgroundImage: isChecked
                  ? 'radial-gradient(circle, rgba(255,0,0,0.9) 0%, rgba(231,0,0,0.5) 40%, transparent 75%)'
                  : undefined,
              }}
            >
              {piece && (
                <Box
                  component="span"
                  sx={{
                    fontSize: '10cqi',
                    lineHeight: 1,
                    fontFamily: '"Segoe UI Symbol", "DejaVu Sans", "Noto Sans Symbols 2", serif',
                    color: piece.color === 'w' ? '#ffffff' : '#1d1d1d',
                    textShadow:
                      piece.color === 'w'
                        ? '0 0 1px #000, 0 0 2px #000, 0 2px 3px rgba(0,0,0,0.4)'
                        : '0 0 1px #fff4, 0 2px 3px rgba(0,0,0,0.4)',
                    transition: 'transform 120ms',
                    transform: isSelected ? 'scale(1.08)' : undefined,
                  }}
                >
                  {GLYPHS[piece.type]}
                </Box>
              )}

              {isTarget && (
                <Box
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    m: 'auto',
                    borderRadius: '50%',
                    pointerEvents: 'none',
                    ...(piece
                      ? { width: '92%', height: '92%', border: '5px solid rgba(0,0,0,0.25)' }
                      : { width: '30%', height: '30%', bgcolor: 'rgba(0,0,0,0.22)' }),
                  }}
                />
              )}

              {/* Coordinates along the left and bottom edges */}
              {f === 0 && (
                <Box component="span" sx={coordSx(isLight, { top: 2, left: 4 })}>{rank}</Box>
              )}
              {r === 7 && (
                <Box component="span" sx={coordSx(isLight, { bottom: 1, right: 4 })}>{file}</Box>
              )}
            </Box>
          );
        }),
      )}

      <PromotionDialog
        open={pendingPromotion !== null}
        color={playerColor ?? 'w'}
        glyphs={GLYPHS}
        onSelect={handlePromotion}
      />
    </Box>
  );
}

const coordSx = (isLight: boolean, pos: Record<string, number>) => ({
  position: 'absolute' as const,
  ...pos,
  fontSize: '2.2cqi',
  fontWeight: 700,
  color: isLight ? '#769656' : '#eeeed2',
  pointerEvents: 'none' as const,
});
