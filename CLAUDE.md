# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Forte: a full-stack React app built on React Router v8 in **framework mode** (SSR on by default), served by a custom Express server. Scaffolded from the official `remix-run/react-router-templates/node-custom-server` template. Styling is Tailwind CSS v4 via `@tailwindcss/vite`.

Requires Node 22+ (`.nvmrc`); run `nvm use` first — older Node versions break Vite 8 and the tooling.

## Commands

- `npm run dev` — Express + Vite dev server with HMR at http://localhost:3000 (override with `PORT`)
- `npm run build` — production build into `build/client` and `build/server`
- `npm start` — serve the production build (run `build` first)
- `npm run typecheck` — `react-router typegen` then `tsc -b`; run this after adding/renaming routes so `+types` imports resolve

There is no linter or test runner configured yet.

## Architecture

**Two server entry points.** `server.js` (plain JS, runs directly under Node) is the process entry. `server/app.ts` is the Express sub-app that wraps React Router's `createRequestHandler`, and it is the SSR bundle's input (set in `vite.config.ts` under `environments.ssr.build.rollupOptions.input`). So:
- In dev, `server.js` creates a Vite server in middleware mode and calls `ssrLoadModule("./server/app.ts")` on every request — edits to `server/app.ts` and `app/` hot-reload, edits to `server.js` need a restart.
- In production, `server.js` imports the built `build/server/index.js` (which *is* the compiled `server/app.ts`) and serves `build/client` statically, with long-lived caching on `/assets`.

Put Express middleware that needs TypeScript or app imports in `server/app.ts`; put process-level concerns (static files, compression, logging, port) in `server.js`.

**Server → loader context.** `server/app.ts`'s `getLoadContext` builds a `RouterContextProvider` and sets typed values defined with `createContext()` in `app/context.ts`. Loaders/actions read them via `context.get(...)`. The template's example value `valueFromExpressContext` is still set but no loader reads it now. Add new request-scoped values (db clients, auth/session, etc.) the same way.

**Routing.** Routes are declared explicitly in `app/routes.ts` (not file-based). `app/root.tsx` holds the HTML `Layout` and the root `ErrorBoundary`; it loads no web fonts, as each route loads its own via a `links` export. Route modules import generated types from `./+types/<route>`, produced into `.react-router/types/` by typegen (gitignored).

**TypeScript.** Project references: `tsconfig.node.json` covers `server.js` + `vite.config.ts` (with `checkJs`); `tsconfig.vite.json` covers `app/`, `server/`, and generated types. `~/*` aliases `app/*`.

## Homepage and design system

**Routes.** `/` (`app/routes/home.tsx`) is the live homepage. `/v1` and `/v2` are `noindex` design experiments kept for comparison; `/test` is the template's routing demo. All three landing routes render one shared component, `LandingPage` in `app/components/landing-page.tsx`, so content edits there change every version.

**`LandingPage` options.** `heroTheme`: `"light"` (pale hero) or `"dark"` (hero on the brand colour). `typeface`: `"classic"` (Source Serif 4 + Inter, solid buttons) or `"editorial"` (Instrument Serif headlines with italic accents, Instrument Sans body, Geist Mono small labels, glass buttons). `/` uses dark + editorial. Sizes, weights, button shapes and field shapes per typeface live in the `typefaces` object; hero colours per theme in `heroText`. A route using a typeface must load its fonts with `links` (`editorialFontLinks` or `classicFontLinks`).

**Colours.** Tokens are in `@theme` in `app/app.css`. `--color-brand` (#173d39) colours buttons, the dark hero and the closing banner; change it there to restyle them all. The other greens (`forest`, `pine`, `mint`, `sage`, …) are fixed values.

**Design rules.**
- Buttons and text fields have 12px corners (`rounded-xl`); pills (`rounded-full`) are only for tags, badges and avatars, so actions and labels never share a shape.
- Glass buttons are `.glass-on-dark` (dark backgrounds) and `.glass-brand` (light backgrounds) in `app/app.css`, with one shared 37%-black edge.
- Buttons and button-styled links get their classes from `buttonClass(t, size, surface)`; don't hand-write button styles.
- All sign-up buttons read "Claim your profile".
- Below `md` (768px) the header shows a menu button that opens a native `<dialog>` slide-in menu (`SiteHeader`).
- Check text contrast against WCAG AA (4.5:1) when changing colours.

**Animations** (CSS keyframes in `app/app.css`, all off under `prefers-reduced-motion`):
- The headline word rotates through `headlineTracks` (`wordSlot`, built for exactly 3 words).
- The username field cycles `exampleNames` (`nameSlot`, exactly 12 names).
- If you change either list's length, change the keyframe percentages too; a type check in `landing-page.tsx` fails if the count is wrong.

**Avatars.** The five faces under the hero CTA are `public/avatars/face-1.jpg`…`face-5.jpg` (144×144 square crops), shown as background images over illustrated SVG stand-ins (`avatars` in `landing-page.tsx`), so a missing photo falls back to its illustration. Confirm the photos are licensed for commercial use before launch.

## Agent skill

`.agents/skills/react-router/` ships with the template. Its `references/framework-mode.md` is the relevant guide for this app — read it before non-trivial routing, loader/action, middleware, or rendering-mode changes.

## Deployment

`Dockerfile` builds a multi-stage `node:24-alpine` image and runs `npm run start` on port 3000.
