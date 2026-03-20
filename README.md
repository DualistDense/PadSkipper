# PadSkipper

PWA for crowdsourced podcast ad skip windows. See [PadSkipper.md](./PadSkipper.md) for the product plan.

## Local dev

1. Copy [`.env.example`](./.env.example) to `.dev.vars` in this directory (Wrangler loads it for Pages dev):

   ```bash
   cp .env.example .dev.vars
   ```

   Fill `PODCASTINDEX_KEY` and `PODCASTINDEX_SECRET` from [Podcast Index](https://podcastindex.org/) if you want search. RSS proxy and the static UI work without them.

2. Create a KV namespace in the Cloudflare dashboard (**Workers & Pages → KV → Create**). Put the namespace ID in [`wrangler.toml`](./wrangler.toml) under `[[kv_namespaces]]` → `id`, or pass a preview binding when starting dev.

3. Install deps and run Pages + Functions locally:

   ```bash
   npm install
   npm run dev
   ```

   If `MARKERS` is not in `wrangler.toml` yet, bind a preview namespace:

   ```bash
   npx wrangler kv namespace create MARKERS
   ```

   Copy the id into `wrangler.toml`, then:

   ```bash
   npm run dev
   ```

   Open the URL Wrangler prints (usually `http://localhost:8788`).

## Deploy (Cloudflare Pages)

Step-by-step for beginners (free tier): **[cloudflareSteps.md](./cloudflareSteps.md)**.

1. Connect the repo (or upload) in **Workers & Pages → Create → Pages**.
2. **Build command:** leave empty (or `exit 0`). **Build output directory:** `/` (repository root, where `index.html` lives).
3. **Functions:** detected from `/functions`.
4. **Settings → Functions → KV bindings:** add binding name `MARKERS` to your namespace.
5. **Settings → Environment variables** (production + preview): `PODCASTINDEX_KEY`, `PODCASTINDEX_SECRET`, optional `CONSENSUS_MIN_VOTES`, `MARK_RATE_LIMIT_PER_HOUR`.
6. Optional: custom domain under the project’s **Custom domains**.

## Smoke test (iOS)

- Add to Home Screen after deploy (HTTPS required).
- Play an episode; use lock screen or AirPods skip forward **>30s**; confirm the mark modal and submit once KV is bound.
- Toggle **Raw** to disable auto-skip; reload and verify playlist bucket restore from IndexedDB after **Play bucket**.

## Icons

Placeholder PNGs live under [`icons/`](./icons/). Replace with branded artwork anytime; update paths in [`manifest.webmanifest`](./manifest.webmanifest) if filenames change.
