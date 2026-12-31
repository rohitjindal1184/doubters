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

/** Shares the 1080x1920 story image: the native share sheet on phones, a new tab on web. */
export async function shareStoryImage(poolId: string, imageUrl: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.open(imageUrl, '_blank');
      return true;
    }
    const [{ File, Paths }, Sharing] = await Promise.all([import('expo-file-system'), import('expo-sharing')]);
    const target = new File(Paths.cache, `doubters-${poolId}.png`);
    if (target.exists) target.delete();
    const file = await File.downloadFileAsync(imageUrl, target);
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your Doubters card' });
    return true;
  } catch {
    return false;
  }
}
