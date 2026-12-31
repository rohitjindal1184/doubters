import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, normalizeCode, poolUrl, storyImageUrl, type Pick, type Pool } from '@/lib/api';
import { NEVER_DATE, QUITTERS_DAY, addDays, daysBetween, fmt, quickPicks, stillGoing, streak, today, toISO } from '@/lib/dates';
import { scheduleForPools } from '@/lib/notify';
import { shareLink, shareStoryImage } from '@/lib/share';
import { storage } from '@/lib/storage';
import { Button, Chip, Field, Label, PickList, PoolCard, s } from '@/ui/components';
import { Footer } from '@/ui/footer';
import { C, R } from '@/ui/theme';

function confirm(title: string, message: string, action: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function PoolScreen() {
  const params = useLocalSearchParams<{ id: string; new?: string }>();
  const id = normalizeCode(params.id ?? '');
  const isNew = params.new;
  const [pool, setPool] = useState<Pool | null>(null);
  const [token, setToken] = useState<string | undefined>();
  const [isOwner, setIsOwner] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const t = await storage.tokenFor(id);
      const res = await api.getPool(id, t);
      setToken(t);
      setPool(res.pool);
      setIsOwner(res.isOwner);
      setError('');
      if (res.isOwner) {
        // Keep reminders and outlasted alerts current for every pool this device owns.
        const owned = await storage.ownedPools();
        const others = await Promise.all(
          owned
            .filter((o) => o.id !== id)
            .slice(0, 4)
            .map((o) => api.getPool(o.id, o.token).then((r) => r.pool).catch(() => null)),
        );
        scheduleForPools([res.pool, ...others.filter((p): p is Pool => !!p)]).catch(() => {});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load this pool.');
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error && !pool) {
    return (
      <SafeAreaView style={s.screen}>
        <View style={s.content}>
          <Text style={s.h2}>{error}</Text>
          <Button title="Back to start" onPress={() => router.replace('/?new=1')} />
        </View>
      </SafeAreaView>
    );
  }
  if (!pool) {
    return (
      <View style={[s.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={C.muted}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }>
        {isOwner && token ? (
          <OwnerView pool={pool} token={token} isNew={isNew === '1'} onChange={setPool} reload={load} />
        ) : (
          <PickerView pool={pool} reload={load} />
        )}
        <Footer />
      </ScrollView>
    </SafeAreaView>
  );
}

function shareMessage(pool: Pool) {
  return `AI says I’ll quit “${pool.resolutions[0]}” on ${fmt(pool.predicted_quit)}. When do you think I’ll quit? Get the Doubters app and enter code ${pool.id} to pick your date.`;
}

function OwnerView({
  pool,
  token,
  isNew,
  onChange,
  reload,
}: {
  pool: Pool;
  token: string;
  isNew: boolean;
  onChange: (p: Pool) => void;
  reload: () => Promise<void>;
}) {
  const now = today();
  const [checkingIn, setCheckingIn] = useState(false);
  const [note, setNote] = useState('');
  const [newlyOutlasted, setNewlyOutlasted] = useState<Pick[]>([]);

  const going = stillGoing(pool.checkins, pool.created_at, now);
  const checkedToday = pool.checkins.includes(now);
  const currentStreak = streak(pool.checkins, now);
  const outlasted = useMemo(
    () => (going ? pool.picks.filter((p) => p.pick_date < now && p.pick_date !== NEVER_DATE) : []),
    [pool.picks, going, now],
  );
  const dayOfYear = Math.max(1, daysBetween(`${now.slice(0, 4)}-01-01`, now) + 1);
  const daysToQuitters = daysBetween(now, QUITTERS_DAY);

  useEffect(() => {
    storage.seenOutlasted(pool.id).then((seen) => {
      const fresh = outlasted.filter((p) => !seen.includes(p.id));
      if (fresh.length) setNewlyOutlasted(fresh);
      storage.setSeenOutlasted(pool.id, outlasted.map((p) => p.id));
    });
  }, [pool.id, outlasted]);

  async function share(message = shareMessage(pool)) {
    const r = await shareLink(message, poolUrl(pool.id));
    if (r === 'copied') setNote('Link copied. Paste it in your group chat.');
    if (r === 'failed') setNote(`Share this link: ${poolUrl(pool.id)}`);
  }

  async function checkIn() {
    setCheckingIn(true);
    try {
      const res = await api.checkin(pool.id, now, token);
      onChange({ ...pool, checkins: res.checkins });
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Check-in failed.');
    }
    setCheckingIn(false);
  }

  async function remove(p: Pick) {
    if (!(await confirm('Remove pick?', `Remove ${p.name}'s pick from your pool?`, 'Remove'))) return;
    try {
      await api.removePick(pool.id, p.id, token);
      onChange({ ...pool, picks: pool.picks.filter((x) => x.id !== p.id) });
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not remove that pick.');
    }
  }

  return (
    <>
      {isNew ? (
        <View style={[s.card, { borderColor: C.accent }]}>
          <Text style={s.h2}>Your pool is live. Now send it to your doubters.</Text>
          <Text style={s.body}>Friends get Doubters, enter your code and pick the day they think you’ll quit.</Text>
        </View>
      ) : null}

      {newlyOutlasted.length > 0 ? (
        <View style={[s.card, { borderColor: C.good }]}>
          <Text style={s.h2}>
            You outlasted {newlyOutlasted.map((p) => p.name).join(', ')}.
          </Text>
          <Button
            title="Brag about it"
            kind="ghost"
            onPress={() =>
              share(`Day ${dayOfYear}: I’ve outlasted ${outlasted.length} of ${pool.picks.length} doubters. Who’s next?`)
            }
          />
        </View>
      ) : null}

      <PoolCard pool={pool} />
      <View style={[s.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <View>
          <Text style={s.label}>Your pool code</Text>
          <Text style={[s.bigNumber, { letterSpacing: 4 }]} selectable>
            {pool.id}
          </Text>
        </View>
        <Text style={[s.muted, { flex: 1, textAlign: 'right', marginLeft: 12 }]}>Friends enter this in the app to pick a date.</Text>
      </View>
      <Button title="Send to your doubters" onPress={() => share()} />
      {note ? <Text style={s.muted}>{note}</Text> : null}

      <View style={[s.card, { gap: 12 }]}>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.muted}>Streak</Text>
            <Text style={s.bigNumber}>{currentStreak}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.muted}>Doubters outlasted</Text>
            <Text style={s.bigNumber}>
              {outlasted.length}
              <Text style={{ fontSize: 20, color: C.muted }}>/{pool.picks.length}</Text>
            </Text>
          </View>
        </View>
        {!going ? (
          <Text style={s.body}>You missed a couple of days. A slip isn’t a quit. Check in today to get back on track.</Text>
        ) : daysToQuitters > 0 ? (
          <Text style={s.muted}>
            {daysToQuitters} day{daysToQuitters === 1 ? '' : 's'} until Quitter’s Day ({fmt(QUITTERS_DAY)}).
          </Text>
        ) : null}
        <Button
          title={checkedToday ? 'Checked in for today' : 'I did it today'}
          onPress={checkIn}
          loading={checkingIn}
          disabled={checkedToday}
          kind={checkedToday ? 'ghost' : 'primary'}
        />
      </View>

      <Label>Your doubters</Label>
      <PickList picks={pool.picks} going={going} onRemove={remove} />

      <View style={[s.card, { gap: 6 }]}>
        <Text style={s.label}>Tip to last longer</Text>
        <Text style={s.body}>{pool.tip}</Text>
      </View>

      <Button
        title="Share your card as an image"
        kind="ghost"
        onPress={async () => {
          const ok = await shareStoryImage(pool.id, storyImageUrl(pool.id));
          if (!ok) setNote('Could not open the share sheet. Try again in a moment.');
        }}
      />
      <Button title="Join a friend’s pool or start another" kind="ghost" onPress={() => router.push('/?new=1')} />
      <Pressable onPress={reload}>
        <Text style={[s.muted, { textAlign: 'center' }]}>Refresh picks</Text>
      </Pressable>
    </>
  );
}

function PickerView({ pool, reload }: { pool: Pool; reload: () => Promise<void> }) {
  const now = today();
  const choices = useMemo(() => quickPicks(now), [now]);
  const [myPickId, setMyPickId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [date, setDate] = useState<string>(choices.find((c) => c.date >= pool.predicted_quit)?.date ?? choices[0]?.date ?? addDays(now, 7));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    storage.myPick(pool.id).then(setMyPickId);
  }, [pool.id]);

  const going = stillGoing(pool.checkins, pool.created_at, now);
  const myPick = pool.picks.find((p) => p.id === myPickId);

  function nudge(days: number) {
    const next = addDays(date === NEVER_DATE ? toISO(new Date(2027, 1, 1)) : date, days);
    if (next > now && next < NEVER_DATE) setDate(next);
  }

  async function submit() {
    setError('');
    if (!name.trim()) return setError('Add your first name so they know who doubted them.');
    setSaving(true);
    try {
      const { pick } = await api.addPick(pool.id, name.trim(), date);
      await storage.setMyPick(pool.id, pick.id);
      setMyPickId(pick.id);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your pick.');
    }
    setSaving(false);
  }

  async function report(p: Pick) {
    if (!(await confirm('Report this pick?', `Report ${p.name}'s pick as offensive?`, 'Report'))) return;
    await api.reportPick(pool.id, p.id).catch(() => {});
    setNote('Thanks. We’ll take a look.');
  }

  return (
    <>
      <Text style={[s.h1, { fontSize: 30, lineHeight: 34 }]}>
        When will {pool.owner_name} quit?
      </Text>
      <PoolCard pool={pool} />
      <Text style={s.muted}>
        {pool.owner_name} has checked in {pool.checkins.length} day{pool.checkins.length === 1 ? '' : 's'} so far
        {going ? ' and is still going.' : '.'}
      </Text>

      {myPick ? (
        <View style={[s.card, { borderColor: C.accent, gap: 12 }]}>
          <Text style={s.h2}>
            {myPick.pick_date === NEVER_DATE ? 'You think they’ll make it.' : `You picked ${fmt(myPick.pick_date)}.`}
          </Text>
          <Text style={s.body}>Think you’d last longer than {pool.owner_name}? Start your own pool and see what your friends pick.</Text>
          <Button title="Start your own pool" onPress={() => router.push('/?new=1')} />
          <Button
            title="Send this pool to a friend"
            kind="ghost"
            onPress={async () => {
              const r = await shareLink(
                `When do you think ${pool.owner_name} will quit “${pool.resolutions[0]}”? Get the Doubters app and enter code ${pool.id} to pick.`,
                poolUrl(pool.id),
              );
              if (r === 'copied') setNote('Link copied.');
            }}
          />
        </View>
      ) : (
        <View style={[s.card, { gap: 12 }]}>
          <Text style={s.h2}>Pick the day they’ll quit</Text>
          <View style={s.row}>
            {choices.map((c) => (
              <Chip key={c.label} label={c.label} selected={date === c.date} onPress={() => setDate(c.date)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={() => nudge(-1)} style={stepper} accessibilityLabel="One day earlier">
              <Text style={s.h2}>−</Text>
            </Pressable>
            <Text style={[s.h2, { flex: 1, textAlign: 'center' }]}>{date === NEVER_DATE ? 'They’ll make it' : fmt(date)}</Text>
            <Pressable onPress={() => nudge(1)} style={stepper} accessibilityLabel="One day later">
              <Text style={s.h2}>+</Text>
            </Pressable>
          </View>
          <Field value={name} onChangeText={setName} placeholder="Your first name" maxLength={24} autoCapitalize="words" />
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Button title="Lock in my pick" onPress={submit} loading={saving} />
          <Text style={s.muted}>Just for fun. No money, no prizes, only bragging rights.</Text>
        </View>
      )}

      {note ? <Text style={s.muted}>{note}</Text> : null}
      <Label>
        Doubters so far ({pool.picks.length})
      </Label>
      <PickList picks={pool.picks} going={going} myPickId={myPickId} onReport={report} />
    </>
  );
}

const stepper = {
  width: 52,
  height: 52,
  borderRadius: R.md,
  backgroundColor: C.surface2,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};
