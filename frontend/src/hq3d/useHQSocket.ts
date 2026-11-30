import { useEffect } from 'react';
import { socketUrl } from './api';
import { useHQ } from './store';
import type { HQMessage } from './types';

/** Keeps the store in sync with the backend over a self-healing WebSocket. */
export function useHQSocket() {
  useEffect(() => {
    let ws: WebSocket | null = null;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ping: ReturnType<typeof setInterval> | undefined;
    let disposed = false;
    const { setConnection, apply } = useHQ.getState();

    const connect = () => {
      if (disposed) return;
      setConnection('connecting');
      ws = new WebSocket(socketUrl());
      ws.onopen = () => {
        retry = 0;
        setConnection('open');
        ping = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send('ping'), 25000);
      };
      ws.onmessage = (ev) => {
        try {
          apply(JSON.parse(ev.data) as HQMessage);
        } catch (e) {
          console.warn('[hq] bad message', e);
        }
      };
      ws.onclose = () => {
        clearInterval(ping);
        if (disposed) return;
        setConnection('closed');
        const delay = Math.min(10000, 500 * 2 ** retry++);
        timer = setTimeout(connect, delay);
      };
      ws.onerror = () => ws?.close();
    };

    connect();
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(ping);
      ws?.close();
    };
  }, []);
}
