import { connectRealtime, disconnectRealtime } from '@devvit/web/client';
import { useCallback, useEffect, useState } from 'react';
import type { RopeMessage, TodayResponse } from '../../shared/api';
import { api, isToday } from '../api';

const POLL_MS = 8000;

const isRopeMessage = (m: unknown): m is RopeMessage =>
  typeof m === 'object' && m !== null && 'type' in m && m.type === 'rope';

/** Today's matchup + live rope. Rope updates arrive by realtime, with polling as backup. */
export const useToday = () => {
  const [today, setToday] = useState<TodayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await api('/api/today', isToday);
    if (res.ok) {
      setToday(res.data);
      setError(null);
    } else {
      setError(res.message);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const poll = setInterval(() => void refresh(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
    };
  }, [refresh]);

  const channel = today?.channel;
  useEffect(() => {
    if (!channel) return;
    try {
      connectRealtime({
        channel,
        onMessage: (msg) => {
          if (!isRopeMessage(msg)) return;
          setToday((t) =>
            t && t.date === msg.date
              ? { ...t, ropePos: msg.ropePos, totals: msg.totals, players: msg.players }
              : t
          );
        },
      });
    } catch (e) {
      console.warn('Realtime unavailable, using polling', e);
      return;
    }
    return () => {
      try {
        disconnectRealtime(channel);
      } catch {
        // ignore
      }
    };
  }, [channel]);

  return { today, setToday, error, refresh } as const;
};
