import { useLayoutEffect } from 'react';
import { brandLoading } from '@/lib/brandLoading';

/** Tracks existing busy state only; never starts, cancels or retries a request. */
export function useBrandLoading(active: boolean, message = 'Loading…', priority = 0) {
  useLayoutEffect(() => {
    if (!active) return;
    return brandLoading.start(message, priority);
  }, [active, message, priority]);
}