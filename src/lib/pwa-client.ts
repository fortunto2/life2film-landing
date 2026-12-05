import { registerPWA, shouldShowIosHint } from 'superduper-tools/pwa-client';
import { track } from './track';

/**
 * Installability on every page: register the worker, show «Install app» where the browser offers it
 * (Chrome, Edge, Android), a one-line hint on iPhone Safari. Events are ours (superduper-analytics):
 * pwa_prompt_shown / pwa_prompt_accepted / pwa_prompt_dismissed / pwa_installed / pwa_ios_hint, and
 * pwa_launch once per session when the app is opened from the home screen (`?source=pwa`).
 * `kind` says which app: `site`, or `tool-<slug>` on a tool page.
 */
export function initPwa(): void {
  const btn = document.getElementById('pwa-install') as HTMLButtonElement | null;
  const ios = document.getElementById('pwa-ios');
  const path = location.pathname.match(/\/tools\/([^/]+)\//);
  const kind = path ? `tool-${path[1]}` : 'site';
  const standalone = matchMedia('(display-mode: standalone)').matches;

  if (standalone) {
    try {
      if (!sessionStorage.getItem('pwa-launch')) { sessionStorage.setItem('pwa-launch', '1'); track('pwa_launch', { kind }); }
    } catch { track('pwa_launch', { kind }); }
  }

  const pwa = registerPWA({
    onEvent: (e) => track(`pwa_${e}`, { kind }),
    onInstallable: () => { if (btn && !standalone) btn.hidden = false; },
    onInstalled: () => { if (btn) btn.hidden = true; },
  });
  btn?.addEventListener('click', async () => {
    const answer = await pwa.install();
    if (answer !== 'unavailable') btn.hidden = true;
  });

  if (ios && shouldShowIosHint()) {
    ios.hidden = false;
    track('pwa_ios_hint', { kind });
  }
}
