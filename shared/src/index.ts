/**
 * Types shared by the client and the server.
 * Every WebSocket message is one of these discriminated unions,
 * so both sides get compile-time checks on the protocol.
 */

export type Color = 'w' | 'b';

export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface MoveInput {
  from: string;
  to: string;
  promotion?: PromotionPiece;
}

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  color: Color;
}

export type GameStatus =
  | 'waiting'
  | 'playing'
  | 'checkmate'
  | 'stalemate'
  | 'draw'
  | 'resigned'
  | 'abandoned';

export interface PlayerInfo {
  name: string;
  connected: boolean;
}

export interface GameState {
  roomId: string;
  fen: string;
  turn: Color;
  status: GameStatus;
  inCheck: boolean;
  winner: Color | null;
  /** Human-readable reason for a draw, e.g. "threefold repetition". */
  drawReason: string | null;
  history: MoveRecord[];
  lastMove: { from: string; to: string } | null;
  players: { w: PlayerInfo | null; b: PlayerInfo | null };
  rematchRequestedBy: Color | null;
}

// ---- Client -> Server ----

export type ClientMessage =
  | { type: 'create'; name: string }
  | { type: 'join'; roomId: string; name: string }
  | { type: 'rejoin'; roomId: string; playerId: string }
  | { type: 'move'; move: MoveInput }
  | { type: 'resign' }
  | { type: 'rematch' };

// ---- Server -> Client ----

export type ServerMessage =
  | { type: 'joined'; roomId: string; playerId: string; color: Color }
  /** `you` is the receiving player's color; it changes when colors swap on a rematch. */
  | { type: 'state'; state: GameState; you: Color | null }
  | { type: 'error'; message: string };

export const ROOM_ID_LENGTH = 6;
