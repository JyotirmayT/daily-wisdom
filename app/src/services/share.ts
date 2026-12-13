import { RefObject } from 'react';
import * as Sharing from 'expo-sharing';
import { ViewShotRef } from '@/components/ShareCardCanvas';

/**
 * Captures the off-screen ShareCardCanvas as an exact 1080×1920 PNG
 * and opens the native iOS share sheet.
 */
export async function shareQuoteCard(
  viewShotRef: RefObject<ViewShotRef | null>
): Promise<void> {
  if (!viewShotRef.current) {
    throw new Error('Share card is not ready yet');
  }

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Native sharing is unavailable on this device');
  }

  const uri = await viewShotRef.current.capture();

  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: 'Share Daily Wisdom',
  });
}
