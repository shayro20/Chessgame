import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '@chess/shared';
import { RoomManager } from './rooms.js';
import type { GameRoom } from './game.js';

const PORT = Number(process.env.PORT) || 3001;

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const rooms = new RoomManager();

/** Which room and player each open socket belongs to. */
interface Session {
  room: GameRoom;
  playerId: string;
}
const sessions = new Map<WebSocket, Session>();

const send = (ws: WebSocket, msg: ServerMessage) => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
};

/** Sends the latest game state to every socket in a room. */
const broadcast = (room: GameRoom) => {
  const state = room.getState();
  for (const [ws, s] of sessions) {
    if (s.room === room) send(ws, { type: 'state', state, you: room.colorOf(s.playerId) });
  }
};

const attach = (ws: WebSocket, room: GameRoom, playerId: string) => {
  sessions.set(ws, { room, playerId });
  room.setConnected(playerId, true);
  send(ws, { type: 'joined', roomId: room.id, playerId, color: room.colorOf(playerId)! });
  broadcast(room);
};

function handle(ws: WebSocket, msg: ClientMessage): void {
  switch (msg.type) {
    case 'create': {
      const room = rooms.create();
      const seat = room.addPlayer(msg.name)!;
      attach(ws, room, seat.playerId);
      return;
    }
    case 'join': {
      const room = rooms.get(msg.roomId);
      if (!room) return send(ws, { type: 'error', message: 'Game not found. Check the code and try again.' });
      const seat = room.addPlayer(msg.name);
      if (!seat) return send(ws, { type: 'error', message: 'This game already has two players.' });
      attach(ws, room, seat.playerId);
      return;
    }
    case 'rejoin': {
      const room = rooms.get(msg.roomId);
      if (!room || !room.colorOf(msg.playerId)) {
        return send(ws, { type: 'error', message: 'That game is no longer available.' });
      }
      attach(ws, room, msg.playerId);
      return;
    }
    case 'move':
    case 'resign':
    case 'rematch': {
      const session = sessions.get(ws);
      if (!session) return send(ws, { type: 'error', message: 'Join a game first.' });
      const { room, playerId } = session;
      const error =
        msg.type === 'move'
          ? room.move(playerId, msg.move)
          : msg.type === 'resign'
            ? room.resign(playerId)
            : room.requestRematch(playerId);
      if (error) {
        send(ws, { type: 'error', message: error });
        // Resync a client that showed the move optimistically.
        send(ws, { type: 'state', state: room.getState(), you: room.colorOf(playerId) });
      } else {
        broadcast(room);
      }
      return;
    }
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return send(ws, { type: 'error', message: 'Invalid message.' });
    }
    handle(ws, msg);
  });

  ws.on('close', () => {
    const session = sessions.get(ws);
    sessions.delete(ws);
    if (!session) return;
    // Only mark the player offline if they have no other open tab on this game.
    const stillHere = [...sessions.values()].some(
      (s) => s.room === session.room && s.playerId === session.playerId,
    );
    if (!stillHere) {
      session.room.setConnected(session.playerId, false);
      broadcast(session.room);
    }
  });
});

setInterval(() => rooms.sweep(), 60_000).unref();

app.get('/api/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

// In production the server also serves the built React app.
if (process.env.NODE_ENV === 'production') {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

server.listen(PORT, () => console.log(`Chess server listening on http://localhost:${PORT}`));
