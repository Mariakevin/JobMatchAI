# Research: dark mode, offline service worker, and localStorage persistence

Scope: high-trust recommendations for JobMatchAI's prefers-color-scheme dark token block, theme-color, service-worker offline app shell with /api network-only, and localStorage workspace persistence. Saved summary of a read-only research pass; no code was modified.

## Primary sources
- W3C WCAG 2.2: contrast 1.4.3 (4.5:1/3:1; AAA 1.4.6 7:1/4.5:1), 1.4.1, 1.4.4/1.4.10/1.4.11/1.4.12/1.4.13, 2.2.2, 2.3.3 (C39), 2.4.7/2.4.11/2.4.12/2.4.13, 2.5.7/2.5.8. https://www.w3.org/TR/WCAG22/
- W3C CSS Color Adjustment Level 1: color-scheme, prefers-color-scheme, forced colors. https://www.w3.org/TR/css-color-adjust-1/
- W3C Media Queries Level 5: prefers-color-scheme, prefers-reduced-motion, forced-colors, prefers-contrast. https://www.w3.org/TR/mediaqueries-5/
- WHATWG HTML: meta name=theme-color, meta name=color-scheme. https://html.spec.whatwg.org/multipage/semantics.html
- WHATWG Web Storage + Storage Standard: Storage, localStorage, SecurityError, QuotaExceededError, no expiry, origin scoping, privacy, navigator.storage. https://html.spec.whatwg.org/multipage/webstorage.html https://storage.spec.whatwg.org/
- W3C Service Workers + Fetch: install/activate/fetch, respondWith, waitUntil, Cache, Cache.put/add/addAll, CacheStorage, secure context, CSP, privacy. https://www.w3.org/TR/service-workers/ https://fetch.spec.whatwg.org/
- RFC 9111 + RFC 9110: Cache-Control no-store/no-cache/private/must-revalidate, Vary, Authorization. https://www.rfc-editor.org/rfc/rfc9111.html
- W3C Clear Site Data. https://www.w3.org/TR/clear-site-data/
- MDN. https://developer.mozilla.org/

## Dark mode
- Same token names; set body background+color; style form controls; recheck contrast in BOTH schemes (4.5/3 text, 3 non-text; small text still 4.5 unless inactive/decorative); no color-only meaning.
- prefers-color-scheme honors OS preference; optional System/Light/Dark override.
- Add color-scheme: light dark on :root and/or meta name=color-scheme content=light dark. color-scheme does NOT recolor author content or guarantee WCAG.
- meta name=theme-color with media=prefers-color-scheme; multiple allowed; first matching wins; sync with --paper; not page contrast. JobMatchAI already has light/dark theme-color.
- :focus-visible, 2px outline, outline-offset, 3:1 vs adjacent + focused-vs-unfocused; not obscured; scroll-padding; >=24px target; no outline:none.
- prefers-reduced-motion: reduce; JobMatchAI reduces to ~0ms; still convey status non-motionally. AAA 2.3.3. Optional forced-colors, prefers-contrast, prefers-reduced-transparency. JobMatchAI does NOT add color-scheme/forced-colors/manual toggle.
- Token check passes on listed dark pairs; full WCAG needs rendered testing. --rule #3a4048 on #1c1f24 ~1.58 only fails 1.4.11 if it identifies a required boundary.
- No definite WCAG failure from source; rendered verification required.

## Service worker offline
- Secure context (HTTPS/localhost); register /sw.js; same-origin; CSP recommended.
- install: event.waitUntil, precache generated app shell incl. hashed Vite JS/CSS + index.html, addAll rejects if any fails. JobMatchAI precaches only /,/index.html and swallows precache failure.
- activate: event.waitUntil, delete old caches, clients.claim(). Versioned cache; skipWaiting deliberate. JobMatchAI jobmatch-offline-v1.
- fetch: non-GET passthrough; only http/https; skip cross-origin; /api + auth network-only; don't cache no-store, no-cache, private, must-revalidate, max-age=0, Vary:*, Set-Cookie, Authorization, authenticated/per-user, non-OK, 206, opaque; don't cache POST. Cache.put does NOT honor Cache-Control. res.clone(). cache.match specific cache.
- Keep cache writes alive with event.waitUntil. JobMatchAI doesn't. Check res.ok. JobMatchAI doesn't. Fallback /index.html only for request.mode==navigate. JobMatchAI falls back for any GET. /api network-only. JobMatchAI does.
- Cache-first + no revalidation/expiry OK for versioned app shell, not dynamic. /api not cached. Offline can't analyze. Cross-origin Google Fonts not cached; consider self-hosting.
- Clear caches on reset if deleting user data (caches.delete, unregister, Clear-Site-Data); not needed for app-shell reset.

## localStorage persistence
- DOMString + JSON.stringify/JSON.parse; explicit version + savedAt; runtime schema validation; safe empty fallback; known-version migration; reject corrupt/null/[]/wrong type. JobMatchAI jobmatch-workspace-v1, SNAPSHOT_VERSION=1, version check only + TS casts.
- Put window.localStorage access itself in try. SecurityError can be thrown; QuotaExceededError on setItem. JobMatchAI checks !window.localStorage outside try.
- setItem swallowed; surface not-saved; don't silently claim saved. navigator.storage.estimate(), optional persist(). persisted() doesn't mean backed up.
- No expiry in localStorage; savedAt unused. Sensitive resume/profile data: minimize; XSS can read; not HttpOnly, not encrypted, not a secret store; CSP; no third-party; HTTPS; React escaping; user can clear; shared devices. Consider not persisting, or user-unlocked store, or server storage with TLS/access controls.
- 'No data leaves the device' is inaccurate: persistence says so but app POSTs resume/profile/internships to /api. localStorage itself doesn't send, app processing can. Confirm backend privacy/retention.
- SW cannot access localStorage; don't cache /api.
- removeItem on reset; resetWorkspace confirm + clearWorkspaceSnapshot + clear in-flight; re-saves an empty snapshot; old PII removed; prefer suppress re-save or explicit empty schema. Clear-Site-Data.
- No storage event listener; multi-tab last-write-wins. sessionStorage/IndexedDB if appropriate.

## Recommendation for JobMatchAI
1. Add color-scheme; verify contrast/focus both schemes; optional toggle + forced-colors.
2. Harden sw.js: waitUntil cache writes, res.ok, no-store/no-cache/private, Vary, Set-Cookie, navigation-only fallback, precache generated shell, versioned caches; keep /api network-only.
3. Harden persistence.ts: try around window.localStorage, runtime validate, versioned key + payload, migration, not-saved, TTL/clear, privacy; fix theme-color/color-scheme interplay.
4. No definite WCAG non-conformance proven; rendered WCAG + contrast + keyboard + forced-colors testing required.

## Current-state assessment
Good: dark token block, body colors, form styling, theme-color, reduced motion, :focus-visible, scroll-padding, target sizes, prefers-color-scheme, network-only /api, GET-only, cross-origin skip, res.clone, cache cleanup, version, JSON try/catch, removeItem, confirm reset, local-first.
Gaps: no color-scheme, no manual toggle, no forced-colors, untested contrast; SW cache-write waitUntil, res.ok, no-store/no-cache/private, Vary, Set-Cookie, incomplete precache, hide precache failure, claim/skipWaiting packaging, fallback scope, cache.match specificity; localStorage access try, schema validation, migration, silent quota, no TTL, re-save empty, privacy wording, no SW clearing.

(Saved summary; full verbatim cited research produced separately.)
