import { describe, it, expect, beforeEach } from 'vitest';
import { GameRoom } from './game.js';

describe('GameRoom', () => {
  let room: GameRoom;
  let white: string;
  let black: string;

  beforeEach(() => {
    room = new GameRoom('TEST01');
    white = room.addPlayer('Alice')!.playerId;
    black = room.addPlayer('Bob')!.playerId;
  });

  it('seats the first player as white and the second as black', () => {
    expect(room.colorOf(white)).toBe('w');
    expect(room.colorOf(black)).toBe('b');
    expect(room.addPlayer('Carol')).toBeNull();
  });

  it('waits for an opponent before allowing moves', () => {
    const solo = new GameRoom('SOLO01');
    const id = solo.addPlayer('Alice')!.playerId;
    expect(solo.getState().status).toBe('waiting');
    expect(solo.move(id, { from: 'e2', to: 'e4' })).toMatch(/opponent/);
  });

  it('enforces turn order', () => {
    expect(room.move(black, { from: 'e7', to: 'e5' })).toBe('It is not your turn.');
    expect(room.move(white, { from: 'e2', to: 'e4' })).toBeNull();
    expect(room.getState().turn).toBe('b');
  });

  it('rejects illegal moves', () => {
    expect(room.move(white, { from: 'e2', to: 'e5' })).toBe('Illegal move.');
    expect(room.getState().history).toHaveLength(0);
  });

  it("detects checkmate (fool's mate)", () => {
    room.move(white, { from: 'f2', to: 'f3' });
    room.move(black, { from: 'e7', to: 'e5' });
    room.move(white, { from: 'g2', to: 'g4' });
    room.move(black, { from: 'd8', to: 'h4' });
    const state = room.getState();
    expect(state.status).toBe('checkmate');
    expect(state.winner).toBe('b');
    expect(state.history.map((m) => m.san)).toEqual(['f3', 'e5', 'g4', 'Qh4#']);
  });

  it('handles resignation and blocks further moves', () => {
    room.move(white, { from: 'e2', to: 'e4' });
    expect(room.resign(black)).toBeNull();
    expect(room.getState()).toMatchObject({ status: 'resigned', winner: 'w' });
    expect(room.move(black, { from: 'e7', to: 'e5' })).toBe('The game is over.');
  });

  it('starts a rematch with swapped colors once both players agree', () => {
    room.resign(white);
    room.requestRematch(white);
    expect(room.getState().rematchRequestedBy).toBe('w');
    room.requestRematch(black);
    const state = room.getState();
    expect(state.status).toBe('playing');
    expect(state.history).toHaveLength(0);
    expect(room.colorOf(white)).toBe('b');
    expect(room.colorOf(black)).toBe('w');
  });

  it('supports pawn promotion', () => {
    const moves: Array<[string, string, string]> = [
      [white, 'a2', 'a4'], [black, 'h7', 'h5'],
      [white, 'a4', 'a5'], [black, 'h5', 'h4'],
      [white, 'a5', 'a6'], [black, 'h4', 'h3'],
      [white, 'a6', 'b7'], [black, 'h3', 'g2'],
    ];
    for (const [p, from, to] of moves) expect(room.move(p, { from, to })).toBeNull();
    expect(room.move(white, { from: 'b7', to: 'a8', promotion: 'q' })).toBeNull();
    expect(room.getState().history.at(-1)?.san).toBe('bxa8=Q');
  });
});
