type EventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: { track: (name: string, data?: EventData) => void };
  }
}

const POLL_MS = 250;
const MAX_WAIT_MS = 10_000;

let waiting: { name: string; data?: EventData }[] = [];

/** Sends the waiting events once Umami loads, or drops them if it doesn't (e.g. an ad blocker). */
function sendWhenLoaded(deadline: number) {
  if (window.umami) {
    for (const event of waiting) window.umami.track(event.name, event.data);
    waiting = [];
  } else if (Date.now() < deadline) {
    setTimeout(() => sendWhenLoaded(deadline), POLL_MS);
  } else {
    waiting = [];
  }
}

/**
 * Sends an event from code, for elements with their own click handlers (umamiAttr would
 * reload the page on links). Production only. Never pass names, emails or other personal data.
 */
export function trackEvent(name: string, data?: EventData): void {
  if (process.env.NODE_ENV !== "production" || typeof window === "undefined") return;
  if (window.umami) {
    window.umami.track(name, data);
    return;
  }
  // The Umami script loads after the page, so an early event waits for it.
  waiting.push({ name, data });
  if (waiting.length === 1) sendWhenLoaded(Date.now() + MAX_WAIT_MS);
}

export function umamiAttr(name: string) {
  return process.env.NODE_ENV === 'production'
    ? { 'data-umami-event': name }
    : {};
}