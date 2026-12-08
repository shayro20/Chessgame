# ♞ Realtime Chess

Multiplayer chess you play live with a friend in the browser. One player creates a game, shares the link, and every move appears on both boards instantly over WebSockets.

**Stack:** React 18 · TypeScript · Material UI · Vite · Node.js · Express · WebSockets (`ws`) · chess.js · Vitest

![Game in progress, showing legal-move hints](docs/screenshot.png)

## Features

- **Live multiplayer** through game codes and shareable invite links
- **Server-authoritative rules:** the server validates every move, so a client can't cheat by sending an illegal one
- **Instant feedback:** legal moves are highlighted as soon as you select a piece, along with the last move and a king in check
- **Full chess rules:** castling, en passant, pawn promotion (with a piece picker), checkmate, stalemate, threefold repetition, insufficient material and the 50-move rule
- **Resilient connections:** automatic reconnect with exponential backoff, and refreshing the page drops you back into your game
- **Presence:** shows when your opponent goes offline
- **Rematch:** when both players agree, the game restarts with colors swapped
- **Responsive UI:** the board flips for Black and fits on mobile screens

<img src="docs/mobile.png" alt="Mobile view" width="260" />

## Architecture

```
realtime-chess/
├── shared/   TypeScript types for the WebSocket protocol, used by both sides
├── server/   Node + Express + ws: game rooms and move validation
│   └── src/
│       ├── game.ts        GameRoom: rules, turns, resign, rematch (no networking, unit tested)
│       ├── rooms.ts       Room creation, lookup and idle cleanup
│       └── index.ts       HTTP + WebSocket server, message routing
└── client/   React + TypeScript + MUI (Vite)
    └── src/
        ├── hooks/useGameSocket.ts   Connection, reconnects, typed actions
        └── components/              Board, GamePanel, Lobby, PromotionDialog
```

Client and server messages are **discriminated unions** defined once in `shared/`:

```ts
type ClientMessage =
  | { type: 'create'; name: string }
  | { type: 'join'; roomId: string; name: string }
  | { type: 'move'; move: MoveInput }
  | ...
```

A protocol change therefore surfaces as a compile error on both sides. The server holds the only real game state and broadcasts it after every change; clients render whatever state they receive.

## Run locally

Requires Node 18+.

```bash
npm install
npm run dev        # server on :3001, client on http://localhost:5173
```

To play against yourself, open the game link in a second browser window. Each tab gets its own player session.

```bash
npm test           # game logic unit tests
npm run typecheck  # type-checks client and server
npm run build && npm start   # production: one server on :3001 serves the app and the socket
```

## Deploy

`npm run build && npm start` runs everything on one port, so it deploys as a single Node service on platforms like Render, Railway or Fly.io. Set `PORT` if the platform requires it.
