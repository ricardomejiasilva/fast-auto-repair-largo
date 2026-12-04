# Fast Auto Repair — Largo, FL

Static website for Fast Auto Repair, 9470 Ulmerton Rd Unit 3C, Largo, FL 33771 · (727) 386-5377.

- `src/data.mjs` — business info, Google reviews, services, article list
- `src/articles/*.html` — article bodies
- `src/site.css` — styles (inlined into every page at build)
- `node src/build.mjs` — builds the site into `docs/` (served by GitHub Pages)

If the shop gets a custom domain, update `SITE.base` and `SITE.path` in `src/data.mjs`, rebuild, and add a `CNAME` file in `docs/`.
