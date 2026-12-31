import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import type { Pick, Pool } from '@/lib/api';
import { NEVER_DATE, fmt, today } from '@/lib/dates';
import { C, R } from './theme';

export function Button({
  title,
  onPress,
  kind = 'primary',
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        primary ? s.btnPrimary : s.btnGhost,
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={primary ? C.bg : C.text} />
      ) : (
        <Text style={[s.btnText, { color: primary ? C.bg : C.text }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor={C.muted} {...props} style={[s.field, props.style]} />;
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, selected && s.chipSelected]} accessibilityRole="button">
      <Text style={[s.chipText, selected && { color: C.bg }]}>{label}</Text>
    </Pressable>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

/** The share card: resolution, AI survival odds and predicted quit date. */
export function PoolCard({ pool }: { pool: Pool }) {
  return (
    <View style={s.card}>
      <Text style={s.brand}>DOUBTERS</Text>
      <Text style={s.muted}>{pool.owner_name}’s resolution{pool.resolutions.length > 1 ? 's' : ''}</Text>
      {pool.resolutions.map((r) => (
        <Text key={r} style={s.resolution}>
          “{r}”
        </Text>
      ))}
      <View style={s.statsRow}>
        <View style={s.stat}>
          <Text style={s.muted}>AI survival odds</Text>
          <Text style={[s.statValue, { color: C.accent }]}>{pool.survival_pct}%</Text>
        </View>
        <View style={s.stat}>
          <Text style={s.muted}>AI says they quit</Text>
          <Text style={s.statValue}>{fmt(pool.predicted_quit)}</Text>
        </View>
      </View>
      <Text style={s.roast}>{pool.roast}</Text>
    </View>
  );
}

/** Everyone's picks, earliest first, with outlasted picks struck through. */
export function PickList({
  picks,
  going,
  myPickId,
  onRemove,
  onReport,
}: {
  picks: Pick[];
  going: boolean;
  myPickId?: string;
  onRemove?: (p: Pick) => void;
  onReport?: (p: Pick) => void;
}) {
  const now = today();
  if (picks.length === 0) {
    return <Text style={[s.muted, { paddingVertical: 12 }]}>No doubters yet. Be the first to pick a date.</Text>;
  }
  return (
    <View style={{ gap: 8 }}>
      {picks.map((p) => {
        const passed = p.pick_date < now && p.pick_date !== NEVER_DATE;
        const outlasted = passed && going;
        return (
          <View key={p.id} style={[s.pickRow, p.id === myPickId && { borderColor: C.accent }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.pickName, outlasted && s.struck]}>
                {p.name}
                {p.id === myPickId ? ' (you)' : ''}
              </Text>
              <Text style={s.muted}>
                {p.pick_date === NEVER_DATE ? 'Thinks they’ll make it' : `Picked ${fmt(p.pick_date)}`}
                {outlasted ? ' · outlasted' : ''}
              </Text>
            </View>
            {onRemove ? (
              <Pressable onPress={() => onRemove(p)} hitSlop={10} accessibilityLabel={`Remove ${p.name}'s pick`}>
                <Text style={s.smallAction}>Remove</Text>
              </Pressable>
            ) : onReport ? (
              <Pressable onPress={() => onReport(p)} hitSlop={10} accessibilityLabel={`Report ${p.name}'s pick`}>
                <Text style={s.smallAction}>Report</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 20, paddingBottom: 60, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  h1: { color: C.text, fontSize: 36, fontWeight: '800', lineHeight: 40 },
  h2: { color: C.text, fontSize: 22, fontWeight: '800' },
  body: { color: C.text, fontSize: 16, lineHeight: 22 },
  muted: { color: C.muted, fontSize: 14 },
  label: { color: C.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  error: { color: C.accent, fontSize: 14 },
  btn: { height: 56, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnPrimary: { backgroundColor: C.accent },
  btnGhost: { backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border },
  btnText: { fontSize: 17, fontWeight: '800' },
  field: {
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.md,
    color: C.text,
    fontSize: 17,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border },
  chipSelected: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: C.surface, borderRadius: R.lg, padding: 22, gap: 8, borderWidth: 1, borderColor: C.border },
  brand: { color: C.accent, fontWeight: '800', letterSpacing: 4, fontSize: 13, marginBottom: 6 },
  resolution: { color: C.text, fontSize: 24, fontWeight: '800', lineHeight: 30 },
  statsRow: { flexDirection: 'row', gap: 16, marginTop: 12 },
  stat: { flex: 1, backgroundColor: C.surface2, borderRadius: R.md, padding: 14, gap: 4 },
  statValue: { color: C.text, fontSize: 32, fontWeight: '800' },
  roast: { color: C.text, fontSize: 15, fontStyle: 'italic', marginTop: 10, opacity: 0.9 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: R.md,
    padding: 14,
    borderWidth: 1,
    borderColor: C.border,
  },
  pickName: { color: C.text, fontSize: 16, fontWeight: '700' },
  struck: { textDecorationLine: 'line-through', color: C.muted },
  smallAction: { color: C.muted, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bigNumber: { color: C.text, fontSize: 44, fontWeight: '800' },
  link: { color: C.muted, fontSize: 13, textDecorationLine: 'underline' },
});
