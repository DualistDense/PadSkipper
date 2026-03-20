# PadSkipper — Podcast Advertisement Skipper (PWA)

## Problem

Podcasts like Armstrong & Getty On Demand (four daily episodes) and “One More Thing” (five a day) repeat the same ad blocks. Listeners all do the same AirPods double-tap (skip forward) and triple-tap (rewind) dance. Many players force you through ads, use unreliable ML, or paywall “clean” feeds. Raw listener behavior at the same timestamps is a strong signal almost no product turns into a shared, improving ad map.

## Solution

Audio is linear. Listeners agree on start/end of ad segments by how they skip. Crowdsource those windows anonymously; after enough matching marks, treat them as consensus and auto-skip for everyone. Start with two hardcoded A&G RSS feeds for speed, then add any show via [Podcast Index](https://podcastindex.org/). Ship as a **PWA** on Cloudflare Pages—no App Store gatekeeping.

## Name and tagline

- **Product name:** PadSkipper  
- **Optional hostname:** e.g. `adskip.pages.dev` (deploy-only; branding stays PadSkipper)  
- **Tagline:** *AirPods skips become everyone’s clean listen.*

## Core MVP scope

- **Hardcoded feeds (A&G)**  
  - On Demand: `https://www.omnycontent.com/d/playlist/e73c998e-6e60-432f-8610-ae210140c5b1/0516ff28-c0d6-492a-b264-ae3900375fc8/4db37684-c7ed-4964-843c-ae3900375fd7/podcast.rss`  
  - One More Thing: `https://www.omnycontent.com/d/playlist/e73c998e-6e60-432f-8610-ae210140c5b1/8317c406-21df-47d1-8683-ae280172b35e/537548d1-1ab8-48db-9a44-ae280172b371/podcast.rss`
- **Search:** Podcast Index API (free key; proxy from Worker; secrets never in the client).
- **Episodes + playlist buckets:** Full list from RSS; per-feed “last N episodes, oldest → newest” queue persisted in **IndexedDB**.

## Features

1. **Skip-based ad markers**  
   HTML5 `<audio>`: track `currentTime` on `timeupdate`; on `seeked`, if `|Δt| > 30s`, **prompt** (“Mark this as an ad segment?”)—do **not** auto-submit (reduces false positives from scrubbing). Optional start/end flow for segment bounds.  
   **Programmatic seeks** (auto-skip) must set a flag so they do **not** open the mark UI.

2. **Back navigation**  
   History API (or `history.back()`) so search → show → episode stacks correctly.

3. **Playlist bucket**  
   Choose N ∈ {5, 10, 20}; sort oldest → newest; “Play bucket” queues playback. Stored in IndexedDB; optional future KV sync.

4. **Confidence per episode**  
   UI shows consensus segments, vote counts, and whether auto-skip applies (green / yellow / red by signal strength).

5. **First-marker / pioneer (lightweight)**  
   Anonymous `deviceId` (random UUID in IDB, not a fingerprint). First submitter for a segment can be recorded for a simple “pioneer” note in KV (optional UI).

## Frontend stack (CDN-first)

| Area | Choice |
|------|--------|
| UI | **Alpine.js** (cdnjs) + vanilla JS for audio |
| CSS | **Tailwind Play CDN** (swap to Tailwind CLI + purge before a serious public launch if you want smaller CSS) |
| PWA | `manifest.webmanifest` + hand-written **service worker** (app shell + basic caching) |
| IDB | `idb` from **esm.sh** (import map) or minimal raw IDB wrapper |
| Media | `<audio>` + **Media Session API** (lock screen / headset controls; test early on **iOS Safari**) |

## Skip detection (production notes)

- Maintain `lastTime` from `timeupdate`; on `seeked`, compare to `currentTime` for jumps > threshold (e.g. 30s).  
- **Confirm** before POST to `/api/mark`.  
- Ignore seeks triggered by your own **auto-skip** logic.

## Backend (Cloudflare Pages + Functions)

- **`/api/search`** — Proxies Podcast Index search; auth headers computed in the Worker from env vars.  
- **`/api/mark`** — POST crowd marks; rate-limit / cap per IP + `deviceId` (MVP).  
- **`/api/consensus`** — GET consensus segments for `episodeGuid` from **KV**.  

**KV key:** `episode:${guid}`  
**Value:** JSON with `segments[]` (`start`, `end`, `votes`, `updatedAt`, optional `firstMarkerId`), plus `updatedAt` at document level.

### RSS parsing

**Do not assume `DOMParser` inside a Worker** for RSS. Options: parse RSS **in the browser** with `DOMParser` (fine for MVP), or use a small XML/RSS parser **bundled** with the Pages Function (`fast-xml-parser`, `rss-parser`, etc.) if you need edge caching or to hide feed URLs.

## Security / privacy / abuse

- No accounts or email in MVP.  
- No tracking pixels.  
- Podcast Index **key/secret** only in Worker env.  
- **Rate limiting:** e.g. per-IP and per-`deviceId` caps on `/api/mark`; add CAPTCHA only if spam appears.  
- Document that `deviceId` is a random client id, not a cross-site fingerprint.

## Deployment

- Cloudflare **Pages**: static assets from repo root (`/`).  
- **Pages Functions** under `functions/` for `/api/*`.  
- Bind one **KV namespace** to the project for markers.  
- Custom domain optional; updates via git push.

## MVP milestones (order, not fixed calendar)

1. Player + two hardcoded feeds (client RSS parse).  
2. Seek instrumentation + confirm modal (local-only until API ready).  
3. KV read/write + consensus UI + raw mode + auto-skip (with programmatic-seek guard).  
4. Playlist buckets (IDB).  
5. Search (Podcast Index) + back stack.  
6. PWA polish, deploy, smoke-test on device + AirPods.

## Out of scope (first ship)

- Spotify/YouTube ingestion, accounts, paywalls.  
- ML-based ad detection.

## Why it’s differentiated

Crowd timestamps beat opaque “AI skip” for repeat ads; you own the stack on the edge; PWA iteration is faster than store review cycles.
