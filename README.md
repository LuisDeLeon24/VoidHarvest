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

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

Open [http://localhost:3000](http://localhost:3000) after `npm run dev`.
