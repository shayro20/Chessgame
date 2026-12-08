import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientMessage, Color, GameState, MoveInput, ServerMessage } from '@chess/shared';

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting';

interface SavedSession {
  roomId: string;
  playerId: string;
}

// sessionStorage (not localStorage) so two tabs in one browser can be two different players.
const STORAGE_KEY = 'chess-session';

const loadSession = (): SavedSession | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedSession) : null;
  } catch {
    return null;
  }
};

const socketUrl = () => {
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.host}/ws`;
};

/**
 * Owns the WebSocket connection: reconnects with backoff, rejoins the
 * current game after a drop or page refresh, and exposes typed actions.
 */
export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const sessionRef = useRef<SavedSession | null>(loadSession());
  const queueRef = useRef<ClientMessage[]>([]);
  const retryRef = useRef(0);

  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [game, setGame] = useState<GameState | null>(null);
  const [color, setColor] = useState<Color | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    else queueRef.current.push(msg); // flushed when the socket opens
  }, []);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;

    const connect = () => {
      const ws = new WebSocket(socketUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        retryRef.current = 0;
        setStatus('open');
        const saved = sessionRef.current;
        if (saved) ws.send(JSON.stringify({ type: 'rejoin', ...saved } satisfies ClientMessage));
        for (const msg of queueRef.current.splice(0)) ws.send(JSON.stringify(msg));
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as ServerMessage;
        switch (msg.type) {
          case 'joined': {
            const session = { roomId: msg.roomId, playerId: msg.playerId };
            sessionRef.current = session;
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
            setColor(msg.color);
            setError(null);
            const url = new URL(window.location.href);
            url.searchParams.set('room', msg.roomId);
            window.history.replaceState(null, '', url);
            break;
          }
          case 'state':
            setGame(msg.state);
            setColor(msg.you);
            break;
          case 'error':
            setError(msg.message);
            if (msg.message.includes('no longer available')) {
              sessionRef.current = null;
              sessionStorage.removeItem(STORAGE_KEY);
              setGame(null);
              setColor(null);
            }
            break;
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setStatus('reconnecting');
        const delay = Math.min(1000 * 2 ** retryRef.current++, 10_000);
        timer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      disposed = true;
      clearTimeout(timer);
      wsRef.current?.close();
    };
  }, []);

  const leave = useCallback(() => {
    sessionRef.current = null;
    sessionStorage.removeItem(STORAGE_KEY);
    setGame(null);
    setColor(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState(null, '', url);
    wsRef.current?.close(); // reconnects as a fresh, unattached socket
  }, []);

  return {
    status,
    game,
    color,
    error,
    clearError: useCallback(() => setError(null), []),
    createGame: useCallback((name: string) => send({ type: 'create', name }), [send]),
    joinGame: useCallback((roomId: string, name: string) => send({ type: 'join', roomId, name }), [send]),
    move: useCallback((move: MoveInput) => send({ type: 'move', move }), [send]),
    resign: useCallback(() => send({ type: 'resign' }), [send]),
    rematch: useCallback(() => send({ type: 'rematch' }), [send]),
    leave,
  };
}
