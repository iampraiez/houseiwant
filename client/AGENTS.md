# HOUSEIWANT

Next.js (App Router) + TypeScript + Tailwind CSS v4 landing page running inside Figma Make, using a shadcn/ui project structure.

## Development Server

A Next.js dev server is **already running** (started by `.figma/make/dev` with `next dev`). You don't need to start it manually. Changes hot reload in the preview panel.

## Project Structure

- `app/layout.tsx` - Root layout, metadata, and `next/font/google` wiring (Geist + Instrument Serif)
- `app/page.tsx` - The landing page; composes all sections in order
- `app/globals.css` - Tailwind v4 import, shadcn-style theme tokens, and global keyframes
- `components/ui/` - Reusable UI (`feature-carousel.tsx`, `how-it-works.tsx`, `doodle-crew-footer.tsx`, `cursor-effects.tsx`, `liquid-metal-button.tsx`, `reveal.tsx`, `logo.tsx`)
- `components/landing/` - Page sections (navbar, hero, statement, pricing, testimonials, final CTA, footer)
- `lib/utils.ts` - `cn()` helper (clsx + tailwind-merge)
- `lib/fonts.ts` - Shared `next/font` instances (used by the layout and the footer wordmark measurement)
- `components.json` - shadcn/ui configuration; `@/*` maps to the repo root
- `next.config.ts` - Static export (`output: 'export'`, `distDir: 'dist'`), Unsplash image host, Figma preview dev origins
- `public/images/` - Local imagery (hero photo)

## Dependencies

- Runtime: Next.js 16, React 19, motion (`motion/react`), @hugeicons/react + @hugeicons/core-free-icons (FeatureCarousel only), clsx, tailwind-merge
- Styling: Tailwind CSS v4 via `@tailwindcss/postcss` (`postcss.config.mjs`)
- Formatting: oxfmt

## Styling

Put global element styles inside `@layer base { ... }` in `app/globals.css` so utilities still apply. The site is light-first (`#fafaf8`) with the brand sky blue `#62B2FE` and `brand-ink` (`#1f74d1`) for accent text.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
