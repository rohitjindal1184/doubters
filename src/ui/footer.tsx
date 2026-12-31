import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import { s } from './components';

export function Footer() {
  return (
    <View style={{ flexDirection: 'row', gap: 16, justifyContent: 'center', marginTop: 24 }}>
      <Link href="/privacy">
        <Text style={s.link}>Privacy</Text>
      </Link>
      <Link href="/support">
        <Text style={s.link}>Support</Text>
      </Link>
    </View>
  );
}
