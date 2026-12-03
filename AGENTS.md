## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Drawings Catalog & Uploads

Drawings are stored in **Cloudflare D1** (`drawings-pravylo`, migrations in `migrations/`) and **Cloudflare R2** (`drawings-pravylo`).

- Editors upload, edit, and delete drawings directly in the browser at `/upload` (protected by Cloudflare Zero Trust Access + JWT verification in `src/lib/access.ts`).
- Always enforce **first names only** (never surnames) and strip all GIF metadata via `src/lib/gif-scrub.ts` before storing in R2.
- After changing `wrangler.jsonc`, run `pnpm cf-typegen` (`wrangler types`).
- Before pushing to `main`, verify `pnpm install --frozen-lockfile` and `pnpm build`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
