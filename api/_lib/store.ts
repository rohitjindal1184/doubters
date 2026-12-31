// Data layer. Uses Supabase when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set,
// otherwise a local JSON file (for local development and tests only).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export type PoolRow = {
  id: string;
  owner_token_hash: string;
  owner_name: string;
  resolutions: string[];
  survival_pct: number;
  predicted_quit: string; // YYYY-MM-DD
  roast: string;
  tip: string;
  ai: boolean;
  created_at: string;
};

export type PickRow = {
  id: string;
  pool_id: string;
  name: string;
  pick_date: string;
  hidden: boolean;
  reports: number;
  created_at: string;
};

export interface Store {
  createPool(row: PoolRow): Promise<void>;
  getPool(id: string): Promise<PoolRow | null>;
  listPicks(poolId: string): Promise<PickRow[]>;
  countPicks(poolId: string): Promise<number>;
  addPick(row: Omit<PickRow, 'id' | 'hidden' | 'reports' | 'created_at'>): Promise<PickRow>;
  hidePick(poolId: string, pickId: string): Promise<boolean>;
  reportPick(poolId: string, pickId: string): Promise<boolean>;
  listCheckins(poolId: string): Promise<string[]>;
  addCheckin(poolId: string, day: string): Promise<void>;
  logEvent(poolId: string | null, type: string): Promise<void>;
}

// Picks reported this many times are hidden automatically.
export const REPORT_HIDE_THRESHOLD = 3;

class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  async createPool(row: PoolRow) {
    const { error } = await this.db.from('pools').insert(row);
    if (error) throw new Error(error.message);
  }
  async getPool(id: string) {
    const { data, error } = await this.db.from('pools').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as PoolRow | null) ?? null;
  }
  async listPicks(poolId: string) {
    const { data, error } = await this.db
      .from('picks')
      .select('*')
      .eq('pool_id', poolId)
      .eq('hidden', false)
      .order('pick_date', { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data as PickRow[]) ?? [];
  }
  async countPicks(poolId: string) {
    const { count, error } = await this.db
      .from('picks')
      .select('id', { count: 'exact', head: true })
      .eq('pool_id', poolId);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  async addPick(row: Omit<PickRow, 'id' | 'hidden' | 'reports' | 'created_at'>) {
    const { data, error } = await this.db.from('picks').insert(row).select('*').single();
    if (error) throw new Error(error.message);
    return data as PickRow;
  }
  async hidePick(poolId: string, pickId: string) {
    const { data, error } = await this.db
      .from('picks')
      .update({ hidden: true })
      .eq('pool_id', poolId)
      .eq('id', pickId)
      .select('id');
    if (error) throw new Error(error.message);
    return (data?.length ?? 0) > 0;
  }
  async reportPick(poolId: string, pickId: string) {
    const { data, error } = await this.db
      .from('picks')
      .select('reports')
      .eq('pool_id', poolId)
      .eq('id', pickId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return false;
    const reports = (data.reports as number) + 1;
    const { error: upErr } = await this.db
      .from('picks')
      .update({ reports, hidden: reports >= REPORT_HIDE_THRESHOLD })
      .eq('pool_id', poolId)
      .eq('id', pickId);
    if (upErr) throw new Error(upErr.message);
    return true;
  }
  async listCheckins(poolId: string) {
    const { data, error } = await this.db
      .from('checkins')
      .select('day')
      .eq('pool_id', poolId)
      .order('day', { ascending: true })
      .limit(1000);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => r.day as string);
  }
  async addCheckin(poolId: string, day: string) {
    const { error } = await this.db
      .from('checkins')
      .upsert({ pool_id: poolId, day }, { onConflict: 'pool_id,day', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  async logEvent(poolId: string | null, type: string) {
    await this.db.from('events').insert({ pool_id: poolId, type });
  }
}

type FileData = { pools: PoolRow[]; picks: PickRow[]; checkins: { pool_id: string; day: string }[]; events: unknown[] };

class FileStore implements Store {
  private file = process.env.DOUBTERS_DATA_FILE || path.join(process.cwd(), '.data', 'db.json');

  private async load(): Promise<FileData> {
    try {
      return JSON.parse(await fs.readFile(this.file, 'utf8')) as FileData;
    } catch {
      return { pools: [], picks: [], checkins: [], events: [] };
    }
  }
  private async save(d: FileData) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(d, null, 2));
  }
  async createPool(row: PoolRow) {
    const d = await this.load();
    d.pools.push(row);
    await this.save(d);
  }
  async getPool(id: string) {
    return (await this.load()).pools.find((p) => p.id === id) ?? null;
  }
  async listPicks(poolId: string) {
    return (await this.load()).picks
      .filter((p) => p.pool_id === poolId && !p.hidden)
      .sort((a, b) => a.pick_date.localeCompare(b.pick_date));
  }
  async countPicks(poolId: string) {
    return (await this.load()).picks.filter((p) => p.pool_id === poolId).length;
  }
  async addPick(row: Omit<PickRow, 'id' | 'hidden' | 'reports' | 'created_at'>) {
    const d = await this.load();
    const pick: PickRow = { ...row, id: crypto.randomUUID(), hidden: false, reports: 0, created_at: new Date().toISOString() };
    d.picks.push(pick);
    await this.save(d);
    return pick;
  }
  async hidePick(poolId: string, pickId: string) {
    const d = await this.load();
    const p = d.picks.find((x) => x.pool_id === poolId && x.id === pickId);
    if (!p) return false;
    p.hidden = true;
    await this.save(d);
    return true;
  }
  async reportPick(poolId: string, pickId: string) {
    const d = await this.load();
    const p = d.picks.find((x) => x.pool_id === poolId && x.id === pickId);
    if (!p) return false;
    p.reports += 1;
    if (p.reports >= REPORT_HIDE_THRESHOLD) p.hidden = true;
    await this.save(d);
    return true;
  }
  async listCheckins(poolId: string) {
    return (await this.load()).checkins.filter((c) => c.pool_id === poolId).map((c) => c.day).sort();
  }
  async addCheckin(poolId: string, day: string) {
    const d = await this.load();
    if (!d.checkins.some((c) => c.pool_id === poolId && c.day === day)) d.checkins.push({ pool_id: poolId, day });
    await this.save(d);
  }
  async logEvent(poolId: string | null, type: string) {
    const d = await this.load();
    d.events.push({ pool_id: poolId, type, created_at: new Date().toISOString() });
    await this.save(d);
  }
}

let cached: Store | null = null;
export function getStore(): Store {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    cached = new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }));
  } else {
    if (process.env.VERCEL) {
      throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in production');
    }
    cached = new FileStore();
  }
  return cached;
}
