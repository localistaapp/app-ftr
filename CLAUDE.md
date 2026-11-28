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

**Server → loader context.** `server/app.ts`'s `getLoadContext` builds a `RouterContextProvider` and sets typed values defined with `createContext()` in `app/context.ts`. Loaders/actions read them via `context.get(...)` (see `app/routes/home.tsx`). Add new request-scoped values (db clients, auth/session, etc.) the same way.

**Routing.** Routes are declared explicitly in `app/routes.ts` (not file-based). `app/root.tsx` holds the HTML `Layout`, the root `ErrorBoundary`, and global `links`. Route modules import generated types from `./+types/<route>`, produced into `.react-router/types/` by typegen (gitignored).

**TypeScript.** Project references: `tsconfig.node.json` covers `server.js` + `vite.config.ts` (with `checkJs`); `tsconfig.vite.json` covers `app/`, `server/`, and generated types. `~/*` aliases `app/*`.

## Agent skill

`.agents/skills/react-router/` ships with the template. Its `references/framework-mode.md` is the relevant guide for this app — read it before non-trivial routing, loader/action, middleware, or rendering-mode changes.

## Deployment

`Dockerfile` builds a multi-stage `node:24-alpine` image and runs `npm run start` on port 3000.
