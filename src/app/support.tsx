import { router } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, s } from '@/ui/components';

const FAQ: [string, string][] = [
  ['Do my friends need the app?', 'No. They open your pool link in any browser and pick a date.'],
  ['Is there money involved?', 'No. Picks are just for fun. There are no bets, stakes or prizes.'],
  ['Someone left a mean pick.', 'If it is your pool, tap Remove next to the pick. Anyone can tap Report.'],
  ['I lost my pool.', 'Your pool lives on the device or browser where you made it. Email us the link and we can help.'],
  ['I missed a day.', 'A slip is not a quit. Check in again today and keep going.'],
];

export default function Support() {
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.h1}>Support</Text>
        <Text style={s.body}>Questions or problems? Email support@appveda.ai and we’ll get back to you.</Text>
        {FAQ.map(([q, a]) => (
          <Text key={q} style={s.body}>
            <Text style={{ fontWeight: '800' }}>{q} </Text>
            {a}
          </Text>
        ))}
        <Button title="Back" kind="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </ScrollView>
    </SafeAreaView>
  );
}
