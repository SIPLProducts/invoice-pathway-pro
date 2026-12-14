import { useEffect, useRef } from 'react';

const eventName = 'receipt-workflow-updated';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(eventName) : null;
channel?.addEventListener('message', () => window.dispatchEvent(new Event(eventName)));

/** Notify open screens only after a real local workflow change. */
export function notifyReceiptUpdate() {
  window.dispatchEvent(new Event(eventName));
  channel?.postMessage('updated');
}

/**
 * Subscribe to explicit workflow notifications. Screen entry and the screen's
 * Refresh control own data loading; focus, visibility and idle time do not.
 */
export function useReceiptUpdates(refresh: () => void) {
  const callback = useRef(refresh);
  callback.current = refresh;
  useEffect(() => {
    const changed = () => callback.current();
    window.addEventListener(eventName, changed);
    return () => window.removeEventListener(eventName, changed);
  }, []);
}
