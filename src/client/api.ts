// Small fetch helpers for talking to our own server (/api/...). No outside requests.
import type { RoundFinishResponse, RoundStartResponse, TodayResponse } from '../shared/api';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

type Guard<T> = (data: unknown) => data is T;

const isObj = (d: unknown): d is Record<string, unknown> => typeof d === 'object' && d !== null;

export const isToday: Guard<TodayResponse> = (d): d is TodayResponse =>
  isObj(d) && isObj(d.matchup) && typeof d.date === 'string' && typeof d.ropePos === 'number';

export const isRoundStart: Guard<RoundStartResponse> = (d): d is RoundStartResponse =>
  isObj(d) && typeof d.roundId === 'string';

export const isRoundFinish: Guard<RoundFinishResponse> = (d): d is RoundFinishResponse =>
  isObj(d) && typeof d.power === 'number' && typeof d.bonus === 'number' && isToday(d.today);

const messageOf = (data: unknown): string =>
  isObj(data) && typeof data.message === 'string' ? data.message : 'Something went wrong. Try again.';

export const api = async <T>(path: string, guard: Guard<T>, body?: object): Promise<ApiResult<T>> => {
  try {
    const init: RequestInit = body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { method: 'GET' };
    const res = await fetch(path, init);
    const data: unknown = await res.json();
    if (res.ok && guard(data)) return { ok: true, data };
    return { ok: false, status: res.status, message: messageOf(data) };
  } catch {
    return { ok: false, status: 0, message: 'Connection problem. Try again.' };
  }
};
