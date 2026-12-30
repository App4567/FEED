# Feed — offline backup

Current version of the Feed media player PWA (2026-12-29).

## Files
- `index.html` — the whole app (single file)
- `sw.js` — service worker (offline app shell, cache-first)
- `manifest.json` — PWA manifest
- `icon-192.png`, `icon-512.png` — home-screen icons

## Restore / host it yourself
Upload all files to any static host root (GitHub Pages, Netlify Drop,
Cloudflare Pages), open the URL in Safari, Share → Add to Home Screen.
Bookmarks/settings/downloads live on the phone per-origin, so a new
host means fresh local data (use in-app backup export first if needed).

Live version: https://thajp911.github.io/FEED/
