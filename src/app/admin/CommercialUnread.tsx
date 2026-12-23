'use client';

import { useEffect, useRef, useState } from 'react';
import { commercialBadge, commercialWatermark } from '@/lib/commercial-unread';

const STORAGE_KEY = 'margemcerta_admin_commercial_seen_v1';
const POLL_MS = 45_000;
const FOCUS_MIN_MS = 5_000;

export function CommercialUnread({ renderedWatermark }: { renderedWatermark: string | null }) {
  const [count, setCount] = useState(0);
  const seenRef = useRef<string | null>(null);
  useEffect(() => {
    let stopped = false;
    let seen = seenRef.current;
    let request: AbortController | null = null;
    let lastPoll = 0;
    let ownedTitle: string | null = null;
    const baseTitle = 'Administração | MargemCerta';

    function readWatermark() {
      try {
        const stored = commercialWatermark(localStorage.getItem(STORAGE_KEY));
        if (stored && (!seen || stored > seen)) seenRef.current = seen = stored;
      } catch { /* Browser storage may be unavailable. */ }
    }
    function acknowledge() {
      if (document.visibilityState !== 'visible') return;
      const rendered = commercialWatermark(renderedWatermark);
      readWatermark();
      if (rendered && (!seen || rendered > seen)) {
        seenRef.current = seen = rendered;
        try { localStorage.setItem(STORAGE_KEY, rendered); } catch { /* Keep in-memory watermark. */ }
      }
    }
    function show(next: number) {
      setCount(next);
      const badge = commercialBadge(next);
      ownedTitle = badge ? '(' + badge + ') Admin | MargemCerta' : baseTitle;
      document.title = ownedTitle;
    }
    async function poll(force = false) {
      if (stopped) return;
      if (!force && Date.now() - lastPoll < FOCUS_MIN_MS) return;
      if (request) request.abort();
      readWatermark();
      acknowledge();
      lastPoll = Date.now();
      const controller = new AbortController();
      request = controller;
      const query = seen ? '?since=' + encodeURIComponent(seen) : '';
      try {
        const response = await fetch('/api/admin/commercial-unread' + query, {
          cache: 'no-store', credentials: 'same-origin', signal: controller.signal,
        });
        if (stopped || controller.signal.aborted) return;
        if (response.status === 404) { show(0); return; }
        if (!response.ok) return;
        const payload = await response.json();
        if (!stopped && !controller.signal.aborted && Number.isInteger(payload.count) && payload.count >= 0) show(payload.count);
      } catch { /* A failed poll does not erase the last known count. */ }
      finally { if (request === controller) request = null; }
    }
    function focus() { void poll(); }
    function visibility() { if (document.visibilityState === 'visible') void poll(true); }
    function storage(event: StorageEvent) {
      if (event.key === STORAGE_KEY) { readWatermark(); void poll(true); }
    }

    acknowledge();
    void poll(true);
    const interval = window.setInterval(focus, POLL_MS);
    window.addEventListener('focus', focus);
    window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      stopped = true;
      request?.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', focus);
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', visibility);
      if (ownedTitle && document.title === ownedTitle) document.title = baseTitle;
    };
  }, [renderedWatermark]);

  const badge = commercialBadge(count);
  return badge ? <span className="ml-auto rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-xs font-bold text-emerald-300" aria-live="polite" aria-label={badge + ' novas solicitações comerciais'} title="Novas solicitações desde a última visualização neste navegador">{badge}</span> : null;
}
