import { router } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, s } from '@/ui/components';

const SECTIONS: [string, string][] = [
  [
    'What we collect',
    'The first name and resolutions you type when you start a pool, the first names and dates your friends pick, and the days you check in. We do not ask for an email, phone number or account.',
  ],
  [
    'How it is used',
    'To show your pool to anyone with its link and to make your survival card. Your resolutions are sent to an AI service (Anthropic) to write the prediction, roast and tip.',
  ],
  [
    'Who can see it',
    'Anyone with your pool link can see your first name, resolutions, picks and check-in count. Do not put anything private in a resolution.',
  ],
  [
    'On your device',
    'A private key that proves you own your pool is stored only on your device. If you delete the app or clear your browser, you lose access to your pool.',
  ],
  ['Removing data', 'Pool owners can remove any pick. To delete a whole pool, contact us with its link and we will remove it.'],
  ['Contact', 'support@appveda.ai · AppVeda Inc., 800 N King Street Suite 304-2184, Wilmington, DE 19801'],
];

export default function Privacy() {
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.h1}>Privacy</Text>
        <Text style={s.muted}>Last updated Dec 31, 2026</Text>
        {SECTIONS.map(([h, b]) => (
          <Text key={h} style={s.body}>
            <Text style={{ fontWeight: '800' }}>{h}. </Text>
            {b}
          </Text>
        ))}
        <Button title="Back" kind="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </ScrollView>
    </SafeAreaView>
  );
}
