# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Wikific (formerly Forte): a full-stack React app built on React Router v8 in **framework mode** (SSR on by default), served by a custom Express server. Scaffolded from the official `remix-run/react-router-templates/node-custom-server` template. Styling is Tailwind CSS v4 via `@tailwindcss/vite`.

Internal identifiers still say Forte on purpose: the `FORTE_TOKEN_KEY` and `FORTE_AI_MONTHLY_CAP_USD` env vars, the `forte:` key-derivation label in `app/lib/crypto.server.ts` (changing it makes stored tokens undecryptable), the `ft_` database prefix and the migration file names. Leave them unless you migrate them deliberately.

Requires Node 22+ (`.nvmrc`); run `nvm use` first — older Node versions break Vite 8 and the tooling.

## Commands

- `npm run dev` — Express + Vite dev server with HMR at http://localhost:3000 (override with `PORT`)
- `npm run build` — production build into `build/client` and `build/server`
- `npm start` — serve the production build (run `build` first)
- `npm run typecheck` — `react-router typegen` then `tsc -b`; run this after adding/renaming routes so `+types` imports resolve
- `npm run db:reset-test-data` — deletes all Wikific user data (users, sessions, profiles, claimed names, stories) so sign-up can be tested from scratch; keeps themes, prices, settings and reserved names. Shows counts and asks you to type DELETE; refuses when `APP_ORIGIN` is https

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

**Routes.** `/` (`app/routes/home.tsx`) is the live homepage and the only top-level route: every other route lives under `/app` (via `prefix` in `app/routes.ts`), because `wikific.com/<profile name>` will serve profiles and must never collide with a page. Keep new routes under `/app`. `/app/v1` and `/app/v2` are `noindex` design experiments kept for comparison; `/app/test` is the template's routing demo. `/app/create-profile?name=<url-encoded name>&step=<1–3>` (`noindex`) is the sign-up wizard (`ProfileWizard` in `app/components/profile-wizard.tsx`), reached from the homepage's claim confirmation dialog; its loader redirects home without a name, and the step lives in the URL so each step is server-rendered. All three landing routes render one shared component, `LandingPage` in `app/components/landing-page.tsx`, so content edits there change every version.

**`LandingPage` options.** `heroTheme`: `"light"` (pale hero) or `"dark"` (hero on the brand colour). `typeface`: `"classic"` (Source Serif 4 + Inter, solid buttons) or `"editorial"` (Instrument Serif headlines with italic accents, Instrument Sans body, Geist Mono small labels, glass buttons). `/` uses dark + editorial. Sizes, weights, button shapes and field shapes per typeface live in the `typefaces` object (`app/components/ui/typeface.tsx`); hero colours per theme in `heroText`. A route using a typeface must load its fonts with `links` (`editorialFontLinks` or `classicFontLinks`).

**Colours.** Tokens are in `@theme` in `app/app.css`. `--color-brand` (#173d39) colours buttons, the dark hero and the closing banner; change it there to restyle them all. The other greens (`forest`, `pine`, `mint`, `sage`, …) are fixed values.

**Design rules.**
- Buttons and text fields have 12px corners (`rounded-xl`); pills (`rounded-full`) are only for tags, badges and avatars, so actions and labels never share a shape.
- Glass buttons are `.glass-on-dark` (dark backgrounds) and `.glass-brand` (light backgrounds) in `app/app.css`, with one shared 37%-black edge.
- Buttons and button-styled links get their classes from `buttonClass(t, size, surface)`; don't hand-write button styles.
- All sign-up buttons read "Claim your profile".
- Below `md` (768px) the header shows a menu button that opens a native `<dialog>` slide-in menu (`SiteHeader`).
- Check text contrast against WCAG AA (4.5:1) when changing colours.

**Animations** (all off under `prefers-reduced-motion`):
- The headline word rotates through `headlineTracks` (CSS keyframes `wordSlot` in `app/app.css`, built for exactly 3 words). If you change the count, change the keyframe percentages too; a type check in `landing-page.tsx` fails if it's wrong.
- The username field types out `exampleNames` letter by letter, then erases each one (JavaScript in `NameRotator`, timings in `typing`; any number of names). It's hidden as soon as the field is focused or has text.

**Icons.** The browser-tab and home-screen icon is the Wikific "W" mark (`public/favicon-32.png`, `public/wikific-icon-192.png`), cropped from the logo `public/wikific-logo.png`, linked in `app/root.tsx`.

**Avatars.** The five faces under the hero CTA are `public/avatars/face-1.jpg`…`face-5.jpg` (144×144 square crops), shown as background images over illustrated SVG stand-ins (`avatars` in `landing-page.tsx`), so a missing photo falls back to its illustration. Confirm the photos are licensed for commercial use before launch.

## Style guide for new pages

New pages should look like the homepage (`/`, editorial typeface on a dark brand hero). Exact values below; the source of truth is `app/app.css` and the `typefaces` / `heroText` objects in `app/components/landing-page.tsx`.

**Setup for any new page.**
- Add `export const links = () => editorialFontLinks;` to the route.
- Wrap the page in `bg-white font-sans text-base leading-[1.6] text-ink sm:text-[17px] type-editorial`. The `.type-editorial` class swaps the font families.
- Wrap the page in `<TypeContext.Provider value={typefaces.editorial}>` and import `buttonClass`, `Eyebrow`, `container` and `useType` from `app/components/ui/typeface.tsx`; don't copy class strings. `SiteHeader` and the other landing helpers are still private to `landing-page.tsx`: move them into `app/components/ui/` when another page needs them.

**Fonts** (Google Fonts, loaded by `editorialFontLinks`):

| Role | Font | Use |
|---|---|---|
| Headlines, card titles, big numbers (`font-serif`) | Instrument Serif | Weight 400 only, never bold. Italic marks the emphasised phrase (e.g. "*real builders.*"). |
| Body, UI and buttons (`font-sans`) | Instrument Sans | 400 for text, 600 for buttons and small titles. Sentence case. |
| Small uppercase labels above headings (`font-cta`) | Geist Mono | `text-xs font-medium uppercase tracking-[0.16em]`. Not for buttons. |

**Type scale** (phone → `sm` and up; headlines use tight leading and slight negative tracking):
- Page h1: 40px → 64px, `leading-[1.04]`, `tracking-[-0.01em]`.
- Section h2: 34px → 56px.
- Closing banner h2: 36px → 64px.
- Card title: 26px → 30px. Story/list title: 24px → 28px.
- Body and intro paragraphs: 16px → 17px, `leading-[1.6]`. Lead paragraphs stay body size, not larger.
- Small text: 15px. Meta/captions: 13px. Card labels: 12px uppercase.
- Section h2s may split into a muted lead-in plus an italic emphasised end, as the hero does.

**Colour roles** (Tailwind names from `@theme`):
- **Brand** `brand` #173d39: dark hero/banner backgrounds and primary buttons. One full-width dark band at the top and/or bottom of a page; content sections are white or `mist`.
- **Text on white/mist:**
  - `ink` #16211b: titles and strong text.
  - `body` #3b4a41: paragraphs.
  - `muted` #55615a: meta text and placeholders.
  - `forest` #002716: headings and links.
  - `pine` #0e4a30: labels and link hover.
- **Text on brand:**
  - white: headings, links (underlined) and button text.
  - `white/70`: muted headline lead-ins.
  - `sage` #dce8df: paragraphs.
  - `leaf` #9fd3ae: small labels and the focus ring.
- **Surfaces:**
  - `white`: page background.
  - `mist` #f4f7f4: alternate sections and card footers.
  - `paper` #f7f7f5: muted cards.
  - `mint` #e6f0e8: tag/badge fill.
  - `sage`: avatar fill.
- **Lines:**
  - `line` #e3eae5: dividers and outer borders.
  - `edge` #dce5df: card borders.
  - `field` #c5d3c9: input borders.
- Keep text at WCAG AA contrast (4.5:1; 3:1 for 24px+). Don't add new hues; pick from the palette.

**Buttons** (always via `buttonClass(t, size, surface)`):
- **Shape:** 12px corners (`rounded-xl`). Instrument Sans 600, sentence case, `tracking-[-0.01em]`.
- **Sizes:**
  - form/page: 52px tall, 28px side padding, 16px text.
  - nav: 44px tall, 24px side padding, 15px text.
  - On phones, form buttons go full width (`w-full sm:w-auto`).
- **Glass, on light surfaces (`.glass-brand`):** a brand-green pill with a lighter top (brand mixed 78% with white) fading to brand, and white text.
- **Glass, on dark surfaces (`.glass-on-dark`):** translucent white (24% → 8%) with white text.
- **Shared by both glass styles:**
  - a 1px 37%-black edge (`--glass-rim`)
  - an inset top highlight
  - a soft drop shadow
  - a 14px backdrop blur
  - hover brightens the top
  - press nudges down 1px
  - focus shows a 2px `leaf` outline offset 3px
- Secondary or inline actions are text links (`font-semibold`, underlined on dark). Don't add new button colours.

**Shapes.**
- 12px (`rounded-xl`): buttons, text fields, icon buttons.
- 16px (`rounded-2xl`): content cards.
- 20px (`rounded-[20px]`): feature cards such as the hero story card.
- Full pills (`rounded-full`): only tags, badges and avatars.
- Text fields: white, 52px tall, 16px side padding, `border-field` on light backgrounds (no border on dark), 16px text (prevents iOS zoom).

**Cards.**
- White, a 1px `edge` border, no shadow, padding 22–28px (`p-5 sm:p-6` on phones).
- Tags inside are 12–13px pills in `mint` with `forest` text, or outlined with `edge`.
- A muted card footer uses `mist` with a top `edge` border.

**Layout and spacing.**
- Container: `mx-auto max-w-[1200px] px-6`.
- Sections: `py-16 sm:py-24`, alternating `white` and `mist` backgrounds.
- Section header: a small label, an h2, then an optional intro paragraph. Stack them with `gap-3`, limit width to `max-w-[680px]`, then `gap-10`–`gap-12` before the content.
- Grids: `grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-6`.
- Dark hero: `pt-8 pb-14 sm:pt-[88px] sm:pb-24`.
- Layouts must work at 375px with no horizontal scroll. Hide non-essential labels on phones rather than shrinking everything.

**Motion.**
- Keep it quiet: slide-up text rotations (~0.3–0.45s ease-out) and the faint animated branch lines in the hero.
- Every animation needs a `prefers-reduced-motion` fallback.
- No bouncy or attention-seeking effects.

**Icons and imagery.**
- Icons: inline stroke SVG, 2–2.5px stroke, `currentColor`, `aria-hidden`. No emoji.
- People are shown as round photo avatars with a 3px ring in the background colour.

## Agent skill

`.agents/skills/react-router/` ships with the template. Its `references/framework-mode.md` is the relevant guide for this app — read it before non-trivial routing, loader/action, middleware, or rendering-mode changes.

## Deployment

`Dockerfile` builds a multi-stage `node:24-alpine` image and runs `npm run start` on port 3000.
