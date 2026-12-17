# AGENTS.md — airfryer-cookbook

Any coding assistant working in this repo MUST read this first. Plain, portable markdown.

**Repo:** `maerck/airfryer-cookbook` · https://github.com/maerck/airfryer-cookbook

<!-- Scaffolded from agent-framework/templates/AGENTS.md.plugin — plugin mode (mode 3):
     playbooks and personas come from the installed `agent-framework` plugin;
     project-local files below override them (resolution order in framework §0.1). -->

## 2. What this is

**200 Receitas · Air Fryer & Vapor** — a single-page Next.js recipe explorer (all UI copy in
European Portuguese) with 200 recipes for the Xiaomi Mijia Smart Steam Air Fryer 7 L.
The dataset lives in `data/recipes.json` and is immutable content. Personal project of Tiago.
Production: https://airfryer-cookbook.vercel.app

## 3. Source of truth & plan

`PLAN.md` is the authoritative spec and the living plan. On conflict: **PLAN.md wins** —
fix this file and report the conflict.

## 4. Stack

Fixed stack — do not substitute:

- Node 22+ (`engines.node: ">=22"`), TypeScript `^5.9.3` strict, ESM
- Next.js `^16.4.3` (App Router) + React `^19.3.1`, Tailwind CSS `^4.3.3`, `lucide-react`,
  `next-themes` `^0.4.6` (dark mode, M3)
- pnpm `10.34.9` exact (`packageManager`), one committed `pnpm-lock.yaml`
- Vitest `^5.0.5` (only test runner), Biome `^2.6.4` (lint/format), zod `^4.6.7` at trust boundaries
- Test-only devDependencies for the a11y suite (M11): `axe-core` + `jsdom` — Vitest remains the only test runner
- No backend, no database, no auth; persistence via `localStorage` only
- Note: the handoff's acceptance criteria additionally require `npm install && npm run dev`
  to run clean — verified with npm, but pnpm remains the committed package manager
  (`package-lock.json` is gitignored)

## 5. Workspace layout

| Path                     | Purpose                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data/recipes/`          | Immutable dataset, one file per recipe (`<id>.json`, filename = id, sequential ids) — the editable form after an owner re-upload (`pnpm data:split`)                                                                                                                                                                                                                              |
| `data/recipes.json`      | Generated combined dataset (`pnpm data:build`, checked in; CI fails via `pnpm data:build --check` if out of sync with `data/recipes/`) — the app and tests import this; never edit content or hand-edit the file                                                                                                                                                                  |
| `data/modelos.json`      | Immutable dataset — airfryer models (never edit content); the active model id lives in `localStorage`                                                                                                                                                                                                                                                                             |
| `data/fontes.json`       | Registry of open-licensed recipe sources (M13) — only licenses that allow adaptation (`LICENCAS_PERMITIDAS` in `lib/schemas.ts`); the owner registers a source only after manually checking its license and `robots.txt`. May be empty `[]`                                                                                                                                       |
| `lib/constants.ts`       | Fonte única das enumerações (`METODOS`, `CATEGORIAS`, `DIFICULDADES`, `ORDENS`) + tipos derivados e constantes de apresentação; não importa os datasets — componentes cliente que não precisam das receitas importam daqui                                                                                                                                                        |
| `lib/types.ts`           | `Receita`, `Metodo`, `Categoria`, `Dificuldade`, `ModeloAirfryer`, `AjusteModelo` types                                                                                                                                                                                                                                                                                           |
| `lib/site.ts`            | `SITE_URL` (`NEXT_PUBLIC_SITE_URL` → domínio de produção da Vercel → localhost) para sitemap/robots/Open Graph                                                                                                                                                                                                                                                                    |
| `lib/schemas.ts`         | zod schemas + `validarReceitas`/`validarModelos` (reutilizados por `lib/data.ts`, `lib/models.ts` e `scripts/check-data.ts`)                                                                                                                                                                                                                                                      |
| `lib/data.ts`            | zod-validated import of `recipes.json` + derived constants (METODOS, DIFICULDADES, CORES_CAT, counts)                                                                                                                                                                                                                                                                             |
| `lib/models.ts`          | zod-validated import of `modelos.json` + `MODELOS`/`MODELO_PADRAO`/`encontrarModelo` + per-model recipe adjustment (`ajustarTemperatura`, `aplicarAjusteModelo`)                                                                                                                                                                                                                  |
| `lib/filters.ts`         | Pure filter/search/sort logic + URL param (de)serialization (unit-tested)                                                                                                                                                                                                                                                                                                         |
| `lib/webmcp.ts`          | WebMCP: ferramentas só de leitura (`search_recipes`, `get_recipe`, `suggest_recipes`, `list_filters`) registadas em `document.modelContext` (spec atual) ou `navigator.modelContext` (legado) — só cliente, sem backend                                                                                                                                                           |
| `lib/suggest.ts`         | "Tenho em casa": unique-ingredient list, coverage scoring, suggestion sort (unit-tested)                                                                                                                                                                                                                                                                                          |
| `lib/shopping.ts`        | Shopping-list aggregation of checked ingredients (unit-tested)                                                                                                                                                                                                                                                                                                                    |
| `lib/cook.ts`            | Cook-mode helpers: per-step timer extraction from step text + duration formatting (unit-tested)                                                                                                                                                                                                                                                                                   |
| `lib/doses.ts`           | Dose scaler: multiplica o número inicial dos ingredientes pelo fator de doses (unit-tested)                                                                                                                                                                                                                                                                                       |
| `lib/storage.ts`         | `localStorage`: favorites, checked ingredients, active model id                                                                                                                                                                                                                                                                                                                   |
| `lib/backup.ts`          | M14: export/import of user data as versioned JSON (zod at the trust boundary; future versions rejected) + `?favs=` share-link (de)serialization (unit-tested)                                                                                                                                                                                                                     |
| `app/`                   | App Router: `layout.tsx`, `page.tsx` (client explorer at `/`), `modelos/page.tsx`, `lista-compras/page.tsx`, `receita/[id]/page.tsx` (SSG, printable), `not-found.tsx`, `globals.css`, `error.tsx`, `loading.tsx`, `icon.svg`, `sitemap.ts`, `robots.ts`, `opengraph-image.tsx` (metadata files, not routes)                                                                      |
| `components/`            | `Header.tsx`, `HeaderNav.tsx`, `DadosDialog.tsx` (M14 "Os meus dados": export/import + share favorites link), `FilterBar.tsx`, `RecipeCard.tsx`, `EmptyState.tsx`, `ErrorBoundary.tsx`, `ModelosClient.tsx`, `ModelCard.tsx`, `ListaComprasClient.tsx`, `ReceitaDetalhe.tsx`, `ThemeProvider.tsx`, `ThemeToggle.tsx`, `WebMCPTools.tsx`, `ReceitasSkeleton.tsx`, `RegisterSW.tsx` |
| `public/sw.js`           | Service worker (PWA offline): app-shell cache, network-first navigations with offline fallback; `app/manifest.ts` gera o web manifest                                                                                                                                                                                                                                             |
| `scripts/`               | `check-data.ts` — valida `data/*.json` + `data/recipes/` (`pnpm check:data`); `build-data.ts` (`pnpm data:build` / `data:split` / `--check`); `atualizar-receitas.ts` (M13 content pipeline, CI only — `pnpm atualizar:receitas`); `ia/` — provider boundary (`provedor.ts`) + Mistral via fetch (`mistral.ts`)                                                                   |
| `__tests__/`             | Vitest suite: data/logic/SSR tests + per-route smoke (`smoke.test.ts`) + axe a11y over SSR HTML (`a11y.test.ts`, jsdom env; `pnpm test:a11y`); shared route renderer in `__tests__/helpers/rotas.ts`                                                                                                                                                                              |
| `.github/workflows/`     | `ci.yml` — CI canónica (lint → typecheck → test → build → check:data → data:build --check); `atualizar-receitas.yml` — M13 weekly content pipeline (schedule + workflow_dispatch; owner-reviewed PR; needs `MISTRAL_API_KEY` secret)                                                                                                                                              |
| `.github/dependabot.yml` | Dependabot semanal (`npm` + `github-actions`; minor/patch agrupados; sem majors do stack fixado)                                                                                                                                                                                                                                                                                  |
| root                     | `README.md` (runbook incl. dados e releases), `CHANGELOG.md` (Keep a Changelog; versão = `package.json`), `LICENSE` (MIT), `PLAN.md`                                                                                                                                                                                                                                              |

## 6. Commands

| Task             | Command                                                                 |
| ---------------- | ----------------------------------------------------------------------- |
| Install          | `pnpm install` (npm also works — acceptance criterion)                  |
| Dev              | `pnpm dev` (`npm run dev` also verified)                                |
| Production build | `pnpm build`                                                            |
| Typecheck        | `pnpm exec tsc --noEmit`                                                |
| Tests            | `pnpm test` (Vitest, run mode)                                          |
| A11y tests only  | `pnpm test:a11y` (axe over SSR HTML, jsdom env)                         |
| Check data       | `pnpm check:data` (valida `data/*.json` + `data/recipes/` + resumo)     |
| Build/split data | `pnpm data:build` (`--check` na CI) · `pnpm data:split`                 |
| Content pipeline | `pnpm atualizar:receitas` — só em CI (M13); falha sem `MISTRAL_API_KEY` |
| Lint/format      | `pnpm exec biome check --write .`                                       |

## 7. Hard invariants (never violate)

1. `data/recipes/<id>.json`, the generated `data/recipes.json`, `data/modelos.json` and
   `data/fontes.json` are immutable for agents: never rewrite, translate, reword or re-categorize a recipe, and never edit model
   entries — add a new model entry instead. The owner may replace the files wholesale (periodic
   re-upload, M5 in `PLAN.md`: replace `recipes.json`, then `pnpm data:split`); agents only
   relax/validate the schemas in `lib/schemas.ts`, never the content, and only ever regenerate
   `data/recipes.json` via `pnpm data:build`. Datasets may grow beyond 200 recipes (unique positive
   sequential ids); run `pnpm check:data` after any re-upload. Exception (M13, decided
   2026-11-09): the CI-only content pipeline `scripts/atualizar-receitas.ts` may ADD new recipes
   (sequential ids, with `fonte` attribution) as a PR for the owner to review and merge — it never
   alters existing recipes, and every addition is approved by the owner at PR merge.
2. All UI copy stays in European Portuguese, verbatim per the strings in `PLAN.md` M1.
3. No `any` in TypeScript — typed filter state everywhere.
4. No backend, no database, no auth, no LLM/API calls in the app; persistence via `localStorage`
   only. Exception (M13, decided 2026-11-09): LLM calls are allowed ONLY in the GitHub Actions
   content pipeline (`.github/workflows/atualizar-receitas.yml` + `scripts/atualizar-receitas.ts`,
   Mistral key in GitHub Secrets) — the app runtime makes no network calls and no key enters the bundle.
   Routes: `/` (explorer), `/modelos`, `/lista-compras`, `/receita/[id]` (SSG) — M1/M2/M3 per
   `PLAN.md`. (`sitemap.ts`/`robots.ts`/`opengraph-image.tsx` are metadata files, not routes.)
   WebMCP (M7) is client-side read-only tool registration on `document.modelContext` (spec atual; `navigator.modelContext` legado) — not a
   backend; tools must stay read-only over the local dataset.
5. Recipe emojis come from the data as-is; `lucide-react` only for UI chrome icons.
6. Conventional commits; branch off `main`; commit only when asked.

## 8. Framework conformance

> This repo follows the Agent Framework via the `agent-framework` plugin
> (canonical copy: `https://github.com/maerck/agent-framework/blob/main/skills/agent-framework.md`).
> Tighten, never loosen — shadow an artifact locally, never edit the plugin.

## 9. Skills

Resolution: local `skills/<name>/SKILL.md` → installed plugin → canonical URL.
Names below are bare; the plugin prefix depends on the tool: Claude Code
`agent-framework:<name>`, Vibe `agentFramework:<name>`, Copilot `.github/skills/<name>`.

| Skill                   | Load when                              |
| ----------------------- | -------------------------------------- |
| `testing`               | Running or adding tests (Vitest)       |
| `toolchain-standards`   | Touching dependencies or lockfiles     |
| `dependency-management` | Bumping dependencies                   |
| `documentation`         | Writing or restructuring docs          |
| `cicd-framework`        | Creating/editing `.github/workflows/*` |
| `parallel-agents`       | Delegating work to a sub-agent         |

## 10. Agents (personas)

Resolution: `agents/<name>.md` (repo override) → plugin subagent (same prefixes as §9)
→ canonical URL. Thin wrappers for all 13 live in `.github/agents/<name>.agent.md`.

| Persona              | Role                                                |
| -------------------- | --------------------------------------------------- |
| `implementer`        | Feature implementation in this repo                 |
| `test-author`        | Writing Vitest suites                               |
| `code-reviewer`      | Read-only review of changes                         |
| `architect`          | Plans cross-cutting changes before code (read-only) |
| `planner`            | Proposes PLAN.md milestones (read-only)             |
| `security-auditor`   | Read-only security review (external input, storage) |
| `ci-doctor`          | Diagnoses failing CI / Vercel deploys               |
| `dependency-aligner` | Aligns the toolchain to the family standard         |
| `housekeeper`        | Sync, worktree/branch cleanup, lockfile hygiene     |
| `framework-auditor`  | Read-only framework conformance audit               |
| `onboarder`          | Framework adoption (already done here)              |
| `release-manager`    | Tagged releases (no published packages here)        |
| `db-migrator`        | Not applicable — no database (invariant 4)          |

## 11. Task routing

- Implementing a PLAN.md milestone → `implementer` persona + this AGENTS.md + PLAN.md
- Adding/running tests → load `testing`
- Dependency or lockfile changes → load `toolchain-standards` + `dependency-management`
- New `.github/workflows` files → load `cicd-framework`
- Delegating work to a sub-agent → `parallel-agents` playbook

## 12. Cross-repo

Standalone single repo (plugin mode) — no sibling-repo dependencies, no shared packages.
The framework itself resolves from the installed plugin; never vendor its files here.

## Commits

- Author every commit as the owner: `Tiago Paixão <tiago@vieirapaixao.com>` (the global git user on the dev machine). Never override with a bot identity or `--author`; git-linked Vercel deploys reject commits whose author is not a Vercel team member.
- Credit who actually made the change: end the commit message with a trailer like `Co-authored-by: Forge (OpenBot) <335604065+openbotgit[bot]@users.noreply.github.com>`.
- Never rewrite published history to change authorship.
