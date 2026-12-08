import { useState } from 'react';
import { Box, Button, Divider, Paper, Stack, TextField, Typography } from '@mui/material';

interface Props {
  initialRoom: string;
  onCreate: (name: string) => void;
  onJoin: (roomId: string, name: string) => void;
}

const NAME_KEY = 'chess-name';

export default function Lobby({ initialRoom, onCreate, onJoin }: Props) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [code, setCode] = useState(initialRoom);

  const remember = () => localStorage.setItem(NAME_KEY, name.trim());
  const playerName = name.trim() || 'Player';

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Paper elevation={6} sx={{ p: { xs: 3, sm: 5 }, width: '100%', maxWidth: 420 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 800, mb: 0.5 }}>
          {'♞︎'} Realtime Chess
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 4 }}>
          Play a friend live. Create a game and send them the link.
        </Typography>

        <TextField
          label="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          inputProps={{ maxLength: 20 }}
          fullWidth
          sx={{ mb: 3 }}
        />

        <Button
          variant="contained"
          size="large"
          fullWidth
          onClick={() => {
            remember();
            onCreate(playerName);
          }}
        >
          Create new game
        </Button>

        <Divider sx={{ my: 3 }}>or join with a code</Divider>

        <Stack
          component="form"
          direction="row"
          spacing={1}
          onSubmit={(e) => {
            e.preventDefault();
            remember();
            onJoin(code.trim(), playerName);
          }}
        >
          <TextField
            label="Game code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            inputProps={{ maxLength: 6, style: { letterSpacing: 4, fontWeight: 700 } }}
            fullWidth
          />
          <Button type="submit" variant="outlined" disabled={code.trim().length !== 6}>
            Join
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
