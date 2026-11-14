# VoidHarvest

Next.js app for the NASA Space Apps Challenge.

## Stack

- Next.js 16 (App Router, Cache Components, Turbopack)
- React 19
- TypeScript
- Tailwind CSS 4

## Structure

```text
src/
  app/            Routes, layouts, and global styles
  components/     Shared UI
  lib/            Helpers and shared logic
  types/          Shared TypeScript types
public/           Static files
```

`src/app` is only for routing. Shared code lives next to it and is imported with the `@/` alias, for example `@/components` or `@/lib/utils`.

## Setup

Node.js 20.9 or newer. `.nvmrc` pins Node 22.

Copy `.env.example` to `.env.local`, then:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Working together

- Keep `main` runnable. One branch per task (`feat/mapa`) and a short pull request.
- One person at a time owns `src/app`, `src/lib`, `src/components`, or `src/types`.
- Put shared data shapes in `src/types` so UI and API work can proceed in parallel.
- Team conventions for Cursor live in `.cursor/rules/voidharvest.mdc`.

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```
