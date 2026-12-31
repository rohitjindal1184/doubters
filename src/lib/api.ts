import { Platform } from 'react-native';

export type Pick = { id: string; name: string; pick_date: string };
export type Pool = {
  id: string;
  owner_name: string;
  resolutions: string[];
  survival_pct: number;
  predicted_quit: string;
  roast: string;
  tip: string;
  created_at: string;
  picks: Pick[];
  checkins: string[];
};

// Public site URL, used for share links and by the native app to reach the API.
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://doubters.app').replace(/\/$/, '');

function base(): string {
  // During local web development the API is on the same origin; the phone apps use SITE_URL.
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hostname === 'localhost') return window.location.origin;
  return SITE_URL;
}

/** Link friends get: opens a small page with the code and store buttons. */
export function poolUrl(id: string): string {
  return `${SITE_URL}/p/${id}`;
}

/** Normalizes what a friend types into a pool code: uppercase, letters and digits only. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

export function storyImageUrl(id: string): string {
  return `${base()}/api/og?id=${id}&size=story`;
}

async function call<T>(method: string, route: string, body?: unknown, ownerToken?: string): Promise<T> {
  const res = await fetch(`${base()}/api/v1/${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(ownerToken ? { 'X-Owner-Token': ownerToken } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  createPool: (name: string, resolutions: string[]) =>
    call<{ pool: Pool; ownerToken: string }>('POST', 'pools', { name, resolutions }),
  getPool: (id: string, ownerToken?: string) =>
    call<{ pool: Pool; isOwner: boolean }>('GET', `pools/${id}`, undefined, ownerToken),
  addPick: (id: string, name: string, pick_date: string) =>
    call<{ pick: Pick }>('POST', `pools/${id}/picks`, { name, pick_date }),
  removePick: (id: string, pickId: string, ownerToken: string) =>
    call<{ ok: true }>('DELETE', `pools/${id}/picks/${pickId}`, undefined, ownerToken),
  reportPick: (id: string, pickId: string) => call<{ ok: true }>('POST', `pools/${id}/picks/${pickId}/report`),
  checkin: (id: string, day: string, ownerToken: string) =>
    call<{ checkins: string[] }>('POST', `pools/${id}/checkin`, { day }, ownerToken),
};
