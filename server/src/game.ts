import { Chess } from 'chess.js';
import { randomUUID } from 'node:crypto';
import type { Color, GameState, MoveInput, MoveRecord } from '@chess/shared';

interface Seat {
  playerId: string;
  name: string;
  connected: boolean;
}

/**
 * One chess game between two players.
 * Pure game logic with no networking, so it is easy to unit test.
 * The server is the single source of truth: every move is validated here.
 */
export class GameRoom {
  readonly id: string;
  private chess = new Chess();
  private seats: Record<Color, Seat | null> = { w: null, b: null };
  private history: MoveRecord[] = [];
  private resignedBy: Color | null = null;
  private rematchRequestedBy: Color | null = null;
  lastActivity = Date.now();

  constructor(id: string) {
    this.id = id;
  }

  /** Seats a new player in the first free color. Returns null if the room is full. */
  addPlayer(name: string): { playerId: string; color: Color } | null {
    const color: Color | null = !this.seats.w ? 'w' : !this.seats.b ? 'b' : null;
    if (!color) return null;
    const playerId = randomUUID();
    this.seats[color] = { playerId, name: name.trim().slice(0, 20) || 'Player', connected: true };
    this.touch();
    return { playerId, color };
  }

  colorOf(playerId: string): Color | null {
    if (this.seats.w?.playerId === playerId) return 'w';
    if (this.seats.b?.playerId === playerId) return 'b';
    return null;
  }

  setConnected(playerId: string, connected: boolean): void {
    const color = this.colorOf(playerId);
    if (color && this.seats[color]) this.seats[color]!.connected = connected;
    this.touch();
  }

  get isFull(): boolean {
    return Boolean(this.seats.w && this.seats.b);
  }

  get isEmpty(): boolean {
    return !this.seats.w?.connected && !this.seats.b?.connected;
  }

  private get isOver(): boolean {
    return this.resignedBy !== null || this.chess.isGameOver();
  }

  /** Validates and applies a move. Returns an error message, or null on success. */
  move(playerId: string, input: MoveInput): string | null {
    const color = this.colorOf(playerId);
    if (!color) return 'You are not a player in this game.';
    if (!this.isFull) return 'Waiting for an opponent to join.';
    if (this.isOver) return 'The game is over.';
    if (this.chess.turn() !== color) return 'It is not your turn.';

    try {
      const result = this.chess.move({ from: input.from, to: input.to, promotion: input.promotion });
      this.history.push({ san: result.san, from: result.from, to: result.to, color: result.color });
      this.rematchRequestedBy = null;
      this.touch();
      return null;
    } catch {
      return 'Illegal move.';
    }
  }

  resign(playerId: string): string | null {
    const color = this.colorOf(playerId);
    if (!color) return 'You are not a player in this game.';
    if (!this.isFull || this.isOver) return 'There is no game in progress to resign.';
    this.resignedBy = color;
    this.touch();
    return null;
  }

  /**
   * Both players must request a rematch. When the second request arrives,
   * the board resets and the players swap colors.
   */
  requestRematch(playerId: string): string | null {
    const color = this.colorOf(playerId);
    if (!color) return 'You are not a player in this game.';
    if (!this.isOver) return 'The game is still in progress.';

    if (this.rematchRequestedBy && this.rematchRequestedBy !== color) {
      this.chess.reset();
      this.history = [];
      this.resignedBy = null;
      this.rematchRequestedBy = null;
      this.seats = { w: this.seats.b, b: this.seats.w };
    } else {
      this.rematchRequestedBy = color;
    }
    this.touch();
    return null;
  }

  getState(): GameState {
    const c = this.chess;
    let status: GameState['status'] = 'playing';
    let winner: Color | null = null;
    let drawReason: string | null = null;

    if (!this.isFull) {
      status = 'waiting';
    } else if (this.resignedBy) {
      status = 'resigned';
      winner = this.resignedBy === 'w' ? 'b' : 'w';
    } else if (c.isCheckmate()) {
      status = 'checkmate';
      winner = c.turn() === 'w' ? 'b' : 'w';
    } else if (c.isStalemate()) {
      status = 'stalemate';
    } else if (c.isDraw()) {
      status = 'draw';
      drawReason = c.isThreefoldRepetition()
        ? 'threefold repetition'
        : c.isInsufficientMaterial()
          ? 'insufficient material'
          : '50-move rule';
    }

    const last = this.history.at(-1);
    const seat = (s: Seat | null) => (s ? { name: s.name, connected: s.connected } : null);

    return {
      roomId: this.id,
      fen: c.fen(),
      turn: c.turn(),
      status,
      inCheck: c.inCheck(),
      winner,
      drawReason,
      history: [...this.history],
      lastMove: last ? { from: last.from, to: last.to } : null,
      players: { w: seat(this.seats.w), b: seat(this.seats.b) },
      rematchRequestedBy: this.rematchRequestedBy,
    };
  }

  private touch(): void {
    this.lastActivity = Date.now();
  }
}
