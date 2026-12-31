// Local notifications only (no push server): a daily check-in reminder and an
// "outlasted" alert the morning after each friend's picked date.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Pool } from './api';
import { NEVER_DATE, parseISO, today } from './dates';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

/** Re-schedules everything for the pools this device owns. Safe to call on every app open. */
export async function scheduleForPools(pools: Pool[]) {
  if (Platform.OS === 'web') return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (pools.length === 0) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Your doubters are watching',
      body: 'Tap to check in and keep your streak alive.',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 20, minute: 0 },
  });

  const now = today();
  let scheduled = 0;
  for (const pool of pools) {
    for (const pick of pool.picks) {
      if (pick.pick_date < now || pick.pick_date === NEVER_DATE || scheduled >= 50) continue;
      const when = parseISO(pick.pick_date);
      when.setDate(when.getDate() + 1);
      when.setHours(9, 0, 0, 0);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `You outlasted ${pick.name}`,
          body: `${pick.name} picked yesterday as the day you'd quit. Check in to make it official.`,
          data: { poolId: pool.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
      });
      scheduled++;
    }
  }
}
