# Deploy PadSkipper on Cloudflare (free tier) — beginner guide

This walkthrough assumes you have the PadSkipper project on your computer (this repo) and a **free Cloudflare account**. You do **not** need a paid plan for a personal or small-audience deployment.

**What you’re deploying**

- **Cloudflare Pages** serves the static site (`index.html`, JavaScript, icons, manifest).
- **Pages Functions** (the `functions/` folder) run small bits of backend code at the edge (RSS proxy, podcast search, saving “skip” votes).
- **Workers KV** is a simple key/value store Cloudflare hosts for you. This app uses it to remember crowd-sourced ad segments per episode.

If any step uses different menu names, Cloudflare changes their dashboard sometimes — look for the same ideas under **Workers & Pages**.

---

## 1. Put your code on GitHub (recommended)

Pages works best when it pulls from Git.

1. Create a repository on [GitHub](https://github.com) (empty is fine).
2. In your project folder on your machine, initialize git if needed, commit everything, add the remote, and push:

   ```bash
   cd /path/to/PadSkipper
   git init
   git add .
   git commit -m "Initial PadSkipper"
   git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
   git branch -M main
   git push -u origin main
   ```

**No Git?** You can use **Direct Upload** in Pages (upload a zip of the project). Functions and KV still work; you’ll re-upload when you change code. Git is easier long-term.

---

## 2. Log into Cloudflare

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) and sign in (or sign up).
2. You do **not** need to move your domain to Cloudflare to use Pages, but you can add a custom domain later if you want.

---

## 3. Create a KV namespace (storage for skip data)

The app expects a KV binding named **`MARKERS`** (exact spelling).

1. In the sidebar, open **Workers & Pages** (or **Storage & databases** → **KV**, depending on the dashboard layout).
2. Open **KV** and click **Create a namespace**.
3. Name it something clear, e.g. `padskipper-markers`.
4. After it’s created, click the namespace and copy its **ID** (a long string). You’ll use this in step 5.

**Free tier:** KV includes free read/write allowances each day; for a hobby app you’re unlikely to hit them.

---

## 4. Create a Pages project and connect the repo

1. In **Workers & Pages**, click **Create** → **Pages** → **Connect to Git**.
2. Authorize Cloudflare to read your GitHub account and pick the **PadSkipper** repository.
3. Configure the build:

   | Setting | Value |
   |--------|--------|
   | **Production branch** | Usually `main` (or whatever you use). |
   | **Framework preset** | **None** (or “No build framework”). |
   | **Build command** | Leave **empty**. This site has no npm build step for deploy. |
   | **Build output directory** | `/` (a single slash) — the folder that contains `index.html`, i.e. the **root** of the repo. |

4. Save / **Save and Deploy**. The first build may take a minute.

If the build fails, double-check that **output directory** is `/` and **not** `dist` or `public` (unless you moved `index.html` there).

---

## 5. Bind KV to your Pages project (required)

Without this, saving or loading crowd skip data will fail.

1. Open your **Pages** project → **Settings**.
2. Go to **Functions** (or **Bindings** → **KV**).
3. Under **KV namespace bindings**, add:
   - **Variable name:** `MARKERS` (must match exactly — the code uses this name).
   - **KV namespace:** select the namespace you created in step 3.
4. Save. **Trigger a new deploy** (see step 7) so the binding applies to production.

---

## 6. Add environment variables (secrets)

### Podcast search (optional but recommended)

Search uses the **Podcast Index** API. Without keys, search may return errors; the rest of the app (RSS proxy, player, hardcoded feeds) can still work.

1. Get a free API key: [podcastindex.org](https://podcastindex.org/) → sign up / API credentials.
2. In the Pages project: **Settings** → **Environment variables**.
3. Add for **Production** (and **Preview** if you use preview deployments):

   | Name | Value | Secret? |
   |------|--------|---------|
   | `PODCASTINDEX_KEY` | Your API key | Treat as secret (use “Encrypt” if offered). |
   | `PODCASTINDEX_SECRET` | Your API secret | Same. |

### Optional tuning (defaults work if omitted)

| Name | Purpose |
|------|--------|
| `CONSENSUS_MIN_VOTES` | Votes needed before a segment is treated as “consensus” for auto-skip (default `3`). |
| `MARK_RATE_LIMIT_PER_HOUR` | Max mark submissions per device id per hour (default `30`). |

Save after adding variables.

---

## 7. Redeploy after settings change

Bindings and env vars apply to **new** deployments.

- **Git-connected project:** push a small commit, or in the Pages dashboard use **Deployments** → **⋯** on the latest deployment → **Retry deployment** / **Create deployment** (wording varies).
- **Direct upload:** upload a new zip again.

---

## 8. Open your live site

1. On the project overview, Cloudflare shows a URL like `https://padskipper-xxxxx.pages.dev`.
2. Open it in the browser. Try playing a podcast and, after deploying KV, submitting a test “mark” (large skip forward → confirm in the UI).

**PWA:** On iPhone, use **Share → Add to Home Screen** (only works over **HTTPS**, which Pages gives you for free).

---

## 9. Custom domain (optional, still free)

1. In the Pages project: **Custom domains** → **Set up a custom domain**.
2. Follow the wizard (DNS records Cloudflare shows). If the domain is already on Cloudflare, this is usually a few clicks.

You still pay only your normal domain registrar; **Pages on the free plan** does not charge for hosting the site itself.

---

## 10. Local `wrangler.toml` (optional)

The file [`wrangler.toml`](./wrangler.toml) in this repo is mainly for **local development** (`npm run dev`) and for teams that deploy with the Wrangler CLI. **You do not have to edit it** for a dashboard-only deploy if you configured KV and env vars in the Pages UI.

If you *do* use Wrangler’s `pages deploy`, replace `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` with your real namespace ID so local dev matches production.

---

## Quick checklist

- [ ] Code on GitHub (or ready to zip for Direct Upload).
- [ ] Pages project: **build command** empty, **output directory** `/`.
- [ ] KV namespace created.
- [ ] Pages **Functions** binding: `MARKERS` → that namespace.
- [ ] Env vars: `PODCASTINDEX_KEY` and `PODCASTINDEX_SECRET` (if you want search).
- [ ] New deploy after changing bindings or variables.

---

## If something breaks

| Symptom | Things to check |
|--------|-------------------|
| Site loads but API errors on search | Podcast Index env vars missing or wrong; redeploy after fixing. |
| Marks / consensus always fail | KV binding name must be **`MARKERS`**; redeploy after binding. |
| 404 on main URL | Build output directory must be repo **root** (where `index.html` is). |
| Old behavior after a fix | Trigger a fresh deployment. |

For more detail on running the app on your machine, see [`README.md`](./README.md).
