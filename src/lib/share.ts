import { Platform, Share } from 'react-native';

/** Opens the share sheet; on web without one, copies to the clipboard. Returns 'copied' when it copied. */
export async function shareLink(message: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      if (nav?.share) {
        await nav.share({ text: message, url });
        return 'shared';
      }
      if (nav?.clipboard) {
        await nav.clipboard.writeText(`${message} ${url}`);
        return 'copied';
      }
      return 'failed';
    }
    await Share.share(Platform.OS === 'ios' ? { message, url } : { message: `${message} ${url}` });
    return 'shared';
  } catch {
    return 'failed';
  }
}
