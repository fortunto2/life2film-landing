/*
 * Inlined into <head> by Base.astro (`?raw`), because a bundled script would fail with the rest.
 *
 * Some visitors' browsers get the page and the counter but none of the /_astro/ scripts, so a tool never
 * starts: 53 tool page visits in 28 d to 27 Dec 2026, 3 of them reached a file. Reloading once (17 Dec)
 * did not help, the same people fail again: the way to our host is what breaks. So a script that did not
 * load is taken from the same deploy on another host. A module's imports are relative, so its whole graph
 * follows it there. The spare failing too means one reload, then a line that says what happened.
 * `asset_rescue` counts each outcome once a page: spare, reload, dead.
 */
(function (w, d) {
  var SPARE = 'https://life2film-site.pages.dev', KEY = 'sd-asset-reload', said = {};
  var me = d.currentScript, words = (me && me.dataset.dead) || '';
  function count(outcome) {
    if (said[outcome]) return;
    said[outcome] = 1;
    if (!w.sda) { var stub = function () { (stub.q = stub.q || []).push(arguments); }; w.sda = stub; }
    try { w.sda('asset_rescue', { placement: outcome }); } catch (_) { /* a counter never breaks a page */ }
  }
  /** One reload per path per minute, and none where the page cannot remember it did. */
  function mayReload() {
    try {
      var last = w.sessionStorage.getItem(KEY), at = last ? last.lastIndexOf('|') : 0, now = Date.now();
      if (last && last.slice(0, at) === w.location.pathname && now - last.slice(at + 1) < 6e4) return false;
      w.sessionStorage.setItem(KEY, w.location.pathname + '|' + now);
      return true;
    } catch (_) { return false; }
  }
  function dead() {
    if (said.reload || said.dead) return;
    if (mayReload()) {
      count('reload');
      w.setTimeout(function () { w.location.reload(); }, 300); // the counter's beacon leaves first
      return;
    }
    count('dead');
    var tool = d.querySelector('[data-film="subject"]');
    if (!tool || !words) return;
    var line = d.createElement('p');
    line.className = 'callout';
    line.dataset.tone = 'warn';
    line.setAttribute('role', 'alert');
    line.textContent = words;
    tool.insertBefore(line, tool.firstChild);
  }
  w.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'SCRIPT') return;
    var path = /^https?:\/\/[^/]+(\/_astro\/[^?#]+)/.exec(t.src || '');
    if (!path) return;
    if (t.src.indexOf(SPARE) === 0) return dead();
    var again = d.createElement('script');
    again.type = 'module';
    again.src = SPARE + path[1];
    again.onload = function () { count('spare'); };
    d.head.appendChild(again);
  }, true);
})(window, document);
