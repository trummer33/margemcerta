'use client';

import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

function privateReportPath(url: string) {
  try { return new URL(url,window.location.origin).pathname.startsWith('/auditoria/publica/'); }
  catch { return true; }
}
function filterReport<T extends {url:string}>(event:T):T|null {
  // Bearer report paths contain a secret token. Never send them as telemetry.
  return privateReportPath(event.url) || privateReportPath(window.location.href) ? null : event;
}

export function PrivacyAwareTelemetry() {
  return <><Analytics beforeSend={filterReport}/><SpeedInsights beforeSend={filterReport}/></>;
}
