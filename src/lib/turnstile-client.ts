/**
 * Turnstile in the browser for a form that makes us send mail (the server half: turnstile.ts).
 * As on superduperai.co (NewsletterForm.astro): the script loads only when someone focuses the
 * form, so a page view contacts no third party; the widget is explicit, interaction-only, and runs
 * on submit. A token that never comes (blocked script, failed challenge) resolves to '' and the
 * form shows its "try again" line.
 */
import { TURNSTILE_SITE_KEY, type TurnstileAction } from './turnstile';

type TS = { render(el: HTMLElement, o: Record<string, unknown>): string; execute(id: string): void; reset(id: string): void };
const w = window as unknown as { turnstile?: TS; __tsLoaded?: Promise<void> };

function loadTurnstile(): Promise<void> {
  w.__tsLoaded ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { w.__tsLoaded = undefined; reject(new Error('turnstile')); };
    document.head.appendChild(s);
  });
  return w.__tsLoaded;
}

/** Wires Turnstile to a form; `token()` on submit, `reset()` after the post (a token is single-use). */
export function turnstileFor(form: HTMLFormElement, action: TurnstileAction) {
  let widget: string | null = null;
  let pending: ((t: string) => void) | null = null;
  let timer = 0;
  const settle = (t: string) => { clearTimeout(timer); pending?.(t); pending = null; };

  const prepare = async () => {
    if (widget !== null) return;
    await loadTurnstile();
    const box = document.createElement('div');
    box.className = 'ts-box';
    form.appendChild(box);
    widget = w.turnstile!.render(box, {
      sitekey: TURNSTILE_SITE_KEY, action, appearance: 'interaction-only', execution: 'execute',
      callback: (t: string) => settle(t),
      'error-callback': () => settle(''),
      'expired-callback': () => settle(''),
      // A visible checkbox waits for the person, however long they take: the 30 s limit is for a
      // challenge that never answers, not for a human reading the box (it cut people off before).
      'before-interactive-callback': () => clearTimeout(timer),
    });
  };
  form.addEventListener('focusin', () => { prepare().catch(() => {}); }, { once: true });

  return {
    async token(): Promise<string> {
      try {
        await prepare();
      } catch {
        return '';
      }
      return new Promise((resolve) => {
        pending = resolve;
        w.turnstile!.execute(widget!);
        timer = window.setTimeout(() => { if (pending === resolve) settle(''); }, 30000);
      });
    },
    reset() {
      if (widget !== null) w.turnstile?.reset(widget);
    },
  };
}
