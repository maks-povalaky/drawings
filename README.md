# Little Artists Gallery (`drawings.pravylo.com`)

A friendly, privacy-first gallery of kids' drawings brought to life as animated GIFs for families to enjoy and download.

## Privacy & Transparency

- **Zero tracking:** No cookies, no analytics (Cloudflare Web Analytics / RUM disabled), and no third-party fonts or scripts for gallery visitors.
- **First names only:** Only the child's first name and optional drawing title are stored.
- **Zero metadata:** Every uploaded GIF is losslessly scrubbed of Comment, Plain Text, and non-looping Application Extensions (XMP, Photoshop, etc.) before saving to R2, and Cloudflare Images strips metadata again (`metadata: "none"`) when generating static first-frame posters.
- **Unindexed:** Served with `robots.txt` (`Disallow: /`), `<meta name="robots" content="noindex, nofollow">`, and `X-Robots-Tag: noindex, nofollow`.

## Architecture

- **Frontend & Server:** [Astro 7](https://astro.build) on Cloudflare Workers (`@astrojs/cloudflare`), plain modern CSS + GSAP animations.
- **Catalog:** **Cloudflare D1** (`drawings-pravylo`) — live drawing catalog with instant updates on upload, edit, or delete.
- **Storage:** Private **Cloudflare R2** bucket (`drawings-pravylo`) — keeps binary GIFs out of Git.
- **Static Posters & Downloads:** `src/pages/media/[key].ts` streams allowlisted drawings from R2, generates edge-cached static WebP posters using the native **Cloudflare Images** binding (`anim: false, metadata: "none"`), and sets `Content-Disposition: attachment` for clean one-tap downloads.
- **Private Upload Manager (`/upload` & `/api/drawings`):** Protected by **Cloudflare Zero Trust Access** (Email OTP for approved editors only) plus in-Worker JWT verification (`jose`).

## Local Development

```bash
pnpm install
pnpm dev
```

To apply D1 migrations locally or remotely:

```bash
wrangler d1 migrations apply drawings-pravylo --local
wrangler d1 migrations apply drawings-pravylo --remote
```

To regenerate Cloudflare Workers types after editing `wrangler.jsonc`:

```bash
pnpm cf-typegen
```

## Uploading & Managing Drawings

Open `https://drawings.pravylo.com/upload` (sign in with an approved editor email via Cloudflare Access one-time PIN):

1. Drag and drop or tap to select one or more animated `.gif` files (works on desktop and mobile Safari).
   - **Tip:** Naming a file `Emma - Space Cat.gif` or `Space Cat by Emma.gif` auto-fills the child's first name and title.
2. Confirm the **first name only** (never surnames) and optional title / alt text, then click **Upload all**.
3. Each GIF is scrubbed of metadata, uploaded to R2, saved to D1, and appears live on the gallery right away.
4. Use **Edit** or **Delete** in the Live Gallery list on `/upload` to fix typos or remove drawings immediately.
