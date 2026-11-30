## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Uploading Drawings

New GIFs are dropped into `assets/images/` (git-ignored except `.gitkeep`). When asked to upload drawings from `assets/images/`:

1. List the `.gif` files in `assets/images/`.
2. For any file that does not already follow `FirstName - Title.gif`, ask the user for each child's **first name only** (never surnames) and optional title/alt text before uploading.
3. Rename or run `pnpm upload --yes` (with `--author` if needed) to scrub metadata, upload to R2 (`drawings-pravylo`), update `src/data/drawings.json`, and delete the processed source GIFs from `assets/images/`.
4. Offer to commit and push `src/data/drawings.json` to trigger Cloudflare auto-deploy.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
