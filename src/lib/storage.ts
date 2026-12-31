import AsyncStorage from '@react-native-async-storage/async-storage';

// Pools this device owns (id -> owner token) and picks this device made (pool id -> pick id).
type Saved = {
  owned: { id: string; token: string; createdAt: string }[];
  myPicks: Record<string, string>;
  seenOutlasted: Record<string, string[]>;
};

const KEY = 'doubters:v1';

async function load(): Promise<Saved> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { owned: [], myPicks: {}, seenOutlasted: {}, ...(JSON.parse(raw) as Partial<Saved>) };
  } catch {}
  return { owned: [], myPicks: {}, seenOutlasted: {} };
}

async function save(s: Saved) {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

export const storage = {
  async ownedPools() {
    return (await load()).owned;
  },
  async tokenFor(id: string) {
    return (await load()).owned.find((p) => p.id === id)?.token;
  },
  async addOwned(id: string, token: string) {
    const s = await load();
    s.owned = [{ id, token, createdAt: new Date().toISOString() }, ...s.owned.filter((p) => p.id !== id)];
    await save(s);
  },
  async myPick(poolId: string) {
    return (await load()).myPicks[poolId];
  },
  async pickedPools() {
    return Object.keys((await load()).myPicks);
  },
  async setMyPick(poolId: string, pickId: string) {
    const s = await load();
    s.myPicks[poolId] = pickId;
    await save(s);
  },
  async seenOutlasted(poolId: string) {
    return (await load()).seenOutlasted[poolId] ?? [];
  },
  async setSeenOutlasted(poolId: string, ids: string[]) {
    const s = await load();
    s.seenOutlasted[poolId] = ids;
    await save(s);
  },
};
