import { useSyncExternalStore } from 'react';
import { brandLoading } from '@/lib/brandLoading';
import { RithwikBrandLoader } from './RithwikBrandLoader';

export function BrandLoadingOverlay() {
  const message = useSyncExternalStore(brandLoading.subscribe, brandLoading.getSnapshot, () => null);
  return message ? <RithwikBrandLoader size="fullscreen" message={message} /> : null;
}