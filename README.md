<p align="center">
  <a href="https://orvyn.cash">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/orvyn-lockup-white.svg">
      <img alt="Orvyn" src=".github/assets/orvyn-lockup.svg" height="52">
    </picture>
  </a>
</p>

<h1 align="center">Orvyn Web</h1>

<p align="center"><b>orvyn.cash, the app and every agent's public page.</b></p>

<p align="center">
  <a href="https://orvyn.cash">Website</a> ·
  <a href="https://app.orvyn.cash">App</a> ·
  <a href="https://docs.orvyn.cash">Docs</a> ·
  <a href="https://x.com/OrvynOS">X</a> ·
  <a href="https://t.me/OrvynHQ">Telegram</a> ·
  <a href="https://youtube.com/@orvynos">YouTube</a>
</p>

<p align="center">
  <a href="https://github.com/OrvynOS/Web/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/OrvynOS/Web/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="BNB Chain" src="https://img.shields.io/badge/live%20on-BNB%20Chain-8bc8ff?style=flat-square&labelColor=000000">
</p>

One Next.js app, one Render web service (`orvyn-web` in Infra's render.yaml), three kinds of host:

| Host | What it serves | Code |
|---|---|---|
| `orvyn.cash` | The landing and the brand page | `src/app/(site)`, `src/site` |
| `app.orvyn.cash` | The app: agents, marketplace, games, capabilities, account | `src/app/(app)` |
| `<handle>.orvyn.cash` | Each agent's public page | `src/app/(app)/a/[handle]` |

`src/proxy.ts` routes each host. No database or secrets: data and actions come from the Orvyn API
(`ORVYN_API_ORIGIN`, default `https://api.orvyn.cash`). Response types are in `src/lib/api-types.ts`.

```bash
pnpm install
pnpm dev        # http://localhost:3000 (the landing), http://app.localhost:3000 (the app), with orvyn-api on :3100
```

Render: build `corepack enable && pnpm install --frozen-lockfile && pnpm build`, start `pnpm start`;
settings `ORVYN_API_ORIGIN` (`https://api.orvyn.cash`) and `NEXT_PUBLIC_PRIVY_APP_ID`.

## Design

Black, white and light blue, in light and dark. Colours come from `src/styles/tokens.css`, generated
from Infra's `design/tokens.json` (`node scripts/gen-tokens.mjs` there): edit the tokens, not the
CSS. Type is Schibsted Grotesk with JetBrains Mono for numbers. Third-party platform logos
(BNB Chain, Binance, PancakeSwap, four.meme, Flap, Aster, Uniswap, Opinion) are in
`public/platforms`, shown with `<PlatformLogo id="…" />`.

The game templates in `src/app/(app)/games/templates.ts` are also what Vyn (vyn-desktop) starts from.

<sub>Private repository of [Orvyn](https://orvyn.cash). Not for redistribution.</sub>
