# Gots canvas gallery

The canvases the Gots app's **Gallery** offers. A bot's host reads `index.json` from this
repository and installs a canvas by fetching its package at the commit the index pins and checking
its SHA-256, then imports it as a foreign canvas: no web images, and its reads of the bot's own
chats ask first.

## Publishing a canvas

1. In Gots, open the canvas, then **Options → Export** with *Include data* off.
2. Add a folder `canvases/<slug>/` with:
   - `package.gots-canvas.json`: the exported file, renamed.
   - `store.json`: `{ "version": "1.0.0", "summary": "…", "category": "Journal" }`.
   - `screens/`: one to four phone screenshots the Marketplace shows on the canvas's page, named
     `1-light.webp`, `1-dark.webp`, `2-light.webp` and so on. Take them at 390 × 844 at twice the
     pixels, with made-up data only, and keep each under 300 KB. A dark one is optional; where it is
     missing a dark phone shows the light one.
3. Open a pull request, one per canvas, titled `Add <Name> v1.0.0` or `Update <Name> to v1.1.0`, and
   fill in [the template](.github/pull_request_template.md). The **Check** job must pass.

A store canvas carries no data and declares no tools. When you change a package, raise its
`store.json` version. Screenshots and `store.json` can change without one.

Categories, in the order the Marketplace shelves them: Journal, Health, Food, Travel, Reading,
Learning, Play, Work, Money, Tools.

Only the owner merges. After a merge, the **Index** job writes `index.json`.

## Checking locally

```sh
node scripts/check.mjs                     # every canvas
node scripts/check.mjs --base origin/main  # and the version bumps
```
