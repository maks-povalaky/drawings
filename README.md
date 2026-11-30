# Little Artists Gallery (`drawings.pravylo.com`)

A friendly, privacy-first gallery of kids' drawings brought to life as animated GIFs for families to enjoy and download.

## Privacy & Transparency

- **Zero tracking:** No cookies, no analytics (Cloudflare Web Analytics / RUM disabled), and no third-party fonts or scripts.
- **First names only:** Only the child's first name and optional drawing title are stored.
- **Zero metadata:** Every GIF is scrubbed locally (`exiftool` or `ffmpeg`) before upload, and Cloudflare Images strips metadata again (`metadata: "none"`) when generating static first-frame posters.
- **Unindexed:** Served with `robots.txt` (`Disallow: /`), `<meta name="robots" content="noindex, nofollow">`, and `X-Robots-Tag: noindex, nofollow`.

## Architecture

- **Frontend:** [Astro 7](https://astro.build) (static prerendered gallery, plain modern CSS, Astro Content Collections for `src/data/drawings.json`).
- **Storage:** Private **Cloudflare R2** bucket (`drawings-pravylo`) — keeps binary GIFs out of Git.
- **Static Posters & Downloads:** A single Cloudflare Worker route (`src/pages/media/[key].ts`) streams allowlisted drawings from R2, generates edge-cached static WebP posters using the native **Cloudflare Images** binding (`anim: false, metadata: "none"`), and sets `Content-Disposition: attachment` for clean one-tap downloads across desktop and mobile.

## Local Development

```bash
pnpm install
pnpm dev
```

To regenerate Cloudflare Workers types after editing `wrangler.jsonc`:

```bash
pnpm cf-typegen
```

## Adding a New Drawing

Make sure `exiftool` or `ffmpeg` is installed (`brew install exiftool` or `brew install ffmpeg`), then run:

```bash
# Test locally first (uploads to local simulated R2):
pnpm add-drawing --file ~/Downloads/sunny-cat.gif --author "Maya" --title "Sunny Cat" --local

# Upload to production R2:
pnpm add-drawing --file ~/Downloads/sunny-cat.gif --author "Maya" --title "Sunny Cat" --remote
```

Then commit and push the updated `src/data/drawings.json` so Cloudflare deploys the updated gallery.

> **Before your first production deploy:** Replace the three `demo-*` placeholder entries in `src/data/drawings.json` with your real drawings (and optionally set `REPO_URL` in `src/pages/index.astro` once your public GitHub repository is created).

## First-Time Cloudflare Setup

1. Authenticate Wrangler with your Cloudflare account:
   ```bash
   pnpm exec wrangler login
   ```
2. Create the private R2 bucket (one-time):
   ```bash
   pnpm exec wrangler r2 bucket create drawings-pravylo
   ```
3. Build and deploy to `drawings.pravylo.com`:
   ```bash
   pnpm deploy
   ```
   *(Wrangler automatically binds the `drawings.pravylo.com` custom domain on your `pravylo.com` zone.)*
