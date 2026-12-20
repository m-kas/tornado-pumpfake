# Tornado Pumpfake

Pixel-art 1v1 basketball pump-fake game for a local team. Built with Phaser 4, Vite and TypeScript.

## Play

- Local: `npm install && npm run dev` (opens `/tornado-pumpfake/` because of Vite `base`)
- Debug overlay: `?debug=1` (shows FPS, last input, RNG seed)
- Palette preview: `?debug=1&paleta=1`
- Repeatable run: `?seed=123`
- GitHub Pages: https://m-kas.github.io/tornado-pumpfake/
- Team colors and logo paths live in `src/data/team.ts`

## Scripts

- `npm run dev` — live preview
- `npm test` — Vitest
- `npm run build` — production build to `dist/`

## Docs

See `docs/PLAN.md` (full design) and `AGENTS.md` (agent brief). Stage-by-stage work; do not skip ahead.
