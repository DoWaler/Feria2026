import { PRIZE_NOTIFY_ENDPOINT } from './settings.js';

export async function notifyPrizeWin(payload) {
  if (!PRIZE_NOTIFY_ENDPOINT) return;

  try {
    const body = JSON.stringify(payload);

    // Prefer sendBeacon (more reliable on mobile), fallback to fetch.
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(PRIZE_NOTIFY_ENDPOINT, blob);
      return;
    }

    await fetch(PRIZE_NOTIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
  } catch {
    // ignore (best effort)
  }
}
