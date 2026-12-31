import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { askPermission } from '@/lib/notify';
import { storage } from '@/lib/storage';
import { Button, Field, Label, s } from '@/ui/components';
import { Footer } from '@/ui/footer';
import { C } from '@/ui/theme';

const EXAMPLES = ['Go to the gym 4x a week', 'No phone in bed', 'Read 20 pages a day', 'Stop ordering takeout'];

export default function Home() {
  const params = useLocalSearchParams<{ new?: string }>();
  const [checking, setChecking] = useState(params.new !== '1');
  const [name, setName] = useState('');
  const [resolutions, setResolutions] = useState<string[]>(['']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // A returning owner goes straight to their pool, unless they asked to start another.
  useEffect(() => {
    if (params.new === '1') return;
    storage.ownedPools().then((owned) => {
      if (owned[0]) router.replace(`/p/${owned[0].id}`);
      else setChecking(false);
    });
  }, [params.new]);

  const filled = resolutions.map((r) => r.trim()).filter(Boolean);

  async function submit() {
    setError('');
    if (!name.trim()) return setError('Add your first name.');
    if (filled.length === 0) return setError('Add at least one resolution.');
    setLoading(true);
    try {
      const { pool, ownerToken } = await api.createPool(name.trim(), filled);
      await storage.addOwned(pool.id, ownerToken);
      await askPermission().catch(() => false);
      router.replace(`/p/${pool.id}?new=1`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setLoading(false);
    }
  }

  if (checking) return <View style={s.screen} />;

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={{ color: C.accent, fontWeight: '800', letterSpacing: 4, marginTop: 12 }}>DOUBTERS</Text>
          <Text style={s.h1}>Your friends think you’ll quit by February.</Text>
          <Text style={s.body}>
            Post your resolution. AI predicts the day you’ll quit. Your friends pick their own date. Every day you show up, you
            outlast another doubter.
          </Text>

          <View style={{ gap: 8 }}>
            <Label>Your first name</Label>
            <Field value={name} onChangeText={setName} placeholder="Alex" maxLength={24} autoCapitalize="words" returnKeyType="next" />
          </View>

          <View style={{ gap: 8 }}>
            <Label>Your resolution{resolutions.length > 1 ? 's' : ''}</Label>
            {resolutions.map((r, i) => (
              <Field
                key={i}
                value={r}
                onChangeText={(t) => setResolutions((prev) => prev.map((x, j) => (j === i ? t : x)))}
                placeholder={EXAMPLES[i % EXAMPLES.length]}
                maxLength={120}
              />
            ))}
            {resolutions.length < 3 ? (
              <Pressable onPress={() => setResolutions((p) => [...p, ''])} hitSlop={8}>
                <Text style={[s.muted, { fontWeight: '700' }]}>+ Add another (max 3)</Text>
              </Pressable>
            ) : null}
          </View>

          {error ? <Text style={s.error}>{error}</Text> : null}
          <Button title={loading ? 'Asking the AI…' : 'Find out when I’ll quit'} onPress={submit} loading={loading} />
          <Text style={[s.muted, { textAlign: 'center' }]}>Free. No sign-up. Your friends don’t need the app.</Text>
          <Footer />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
