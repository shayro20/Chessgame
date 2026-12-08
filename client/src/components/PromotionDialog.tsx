import { Dialog, DialogTitle, Stack, Button } from '@mui/material';
import type { Color, PromotionPiece } from '@chess/shared';

const OPTIONS: Array<{ piece: PromotionPiece; label: string }> = [
  { piece: 'q', label: 'Queen' },
  { piece: 'r', label: 'Rook' },
  { piece: 'b', label: 'Bishop' },
  { piece: 'n', label: 'Knight' },
];

interface Props {
  open: boolean;
  color: Color;
  glyphs: Record<string, string>;
  onSelect: (piece: PromotionPiece | null) => void;
}

export default function PromotionDialog({ open, color, glyphs, onSelect }: Props) {
  return (
    <Dialog open={open} onClose={() => onSelect(null)}>
      <DialogTitle>Promote pawn to</DialogTitle>
      <Stack direction="row" spacing={1} sx={{ px: 3, pb: 3 }}>
        {OPTIONS.map(({ piece, label }) => (
          <Button
            key={piece}
            variant="outlined"
            aria-label={label}
            onClick={() => onSelect(piece)}
            sx={{
              fontSize: 44,
              lineHeight: 1,
              minWidth: 72,
              height: 72,
              color: color === 'w' ? '#fff' : '#111',
              bgcolor: color === 'w' ? '#555' : '#ddd',
              '&:hover': { bgcolor: color === 'w' ? '#666' : '#ccc' },
            }}
          >
            {glyphs[piece]}
          </Button>
        ))}
      </Stack>
    </Dialog>
  );
}
