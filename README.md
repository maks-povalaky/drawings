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

## Uploading New Drawings

1. Drop one or more `.gif` files into `assets/images/` *(the folder is git-ignored so raw GIFs are never committed)*.
   - **Tip:** Naming a file `Emma - Space Cat.gif` pre-fills both the first name and title automatically.
2. Run:
   ```bash
   pnpm upload
   ```
   The script prompts for each drawing's first name (remembering the last entered name for fast batches), suggested title, and optional alt text, then:
   - Scrubs all GIF metadata locally (`exiftool` or `ffmpeg`)
   - Sanitizes the filename to lowercase hyphens (`emma-space-cat.gif`)
   - Uploads to Cloudflare R2 (`drawings-pravylo`)
   - Updates `src/data/drawings.json`
   - Deletes the processed `.gif` from `assets/images/`
   - Offers to commit and push `src/data/drawings.json` so Cloudflare Workers auto-deploys

Useful flags:
- `pnpm upload --local` — upload to your local simulated R2 bucket for local preview
- `pnpm upload --author "Emma" --yes` — batch-upload without interactive prompts
- `pnpm upload --yes --push` — upload `FirstName - Title.gif` files and auto-push to deploy
