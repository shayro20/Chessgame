import { ROOM_ID_LENGTH } from '@chess/shared';
import { GameRoom } from './game.js';

// No 0/O or 1/I, so codes are easy to read aloud.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export class RoomManager {
  private rooms = new Map<string, GameRoom>();

  create(): GameRoom {
    let id: string;
    do {
      id = Array.from({ length: ROOM_ID_LENGTH }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
    } while (this.rooms.has(id));
    const room = new GameRoom(id);
    this.rooms.set(id, room);
    return room;
  }

  get(id: string): GameRoom | undefined {
    return this.rooms.get(id.toUpperCase());
  }

  /** Removes rooms where nobody is connected and nothing has happened for a while. */
  sweep(now = Date.now()): void {
    for (const [id, room] of this.rooms) {
      if (room.isEmpty && now - room.lastActivity > IDLE_TIMEOUT_MS) this.rooms.delete(id);
    }
  }

  get size(): number {
    return this.rooms.size;
  }
}
