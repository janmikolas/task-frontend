# Task Frontend

[![Frontend CI](https://github.com/janmikolas/task-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/janmikolas/task-frontend/actions/workflows/ci.yml)

The React 19 interface for Task. It covers sign-in, workspace membership, task boards and series, task editing, and change history. The [integration repository](https://github.com/janmikolas/task) runs the full stack with the [Symfony backend](https://github.com/janmikolas/task-backend).

## Quick start

Use Node.js 24 and a running Task backend.

```sh
npm ci
npm start
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` to `http://127.0.0.1:8080`. Set `API_PROXY_TARGET` before starting Vite to use a different backend.

## Project layout

| Path                               | Purpose                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------- |
| `src/pages/`                       | Authentication, workspace, task list, and task detail screens             |
| `src/components/` and `src/theme/` | Shared controls and design tokens                                         |
| `src/data/`                        | HTTP client, session cookies, API error handling, and generated API types |
| `src/i18n/`                        | UI message catalogs                                                       |
| `test/` and `e2e/`                 | Jest unit tests and Playwright browser tests                              |

The task editor sends only changed fields with the version in `If-Match`. It can merge edits to different fields and keep drafts for review when edits overlap. Routes use browser history and redirect legacy `/#/…` links.

English is the default UI catalog in [`src/i18n/en.tsx`](src/i18n/en.tsx). Add another catalog with the `Messages` type and a locale tag for date and number formatting, then select it in [`src/i18n/index.ts`](src/i18n/index.ts).

Tailwind CSS and Preflight run through Vite. Components use utilities such as `bg-brand`, `text-muted`, and `rounded-button`, backed by the design tokens in [`src/theme/tokens.ts`](src/theme/tokens.ts). Add shared utility tokens and global defaults in [`src/theme/styles.css`](src/theme/styles.css).

## Generate the API client

Orval reads the checked-in [OpenAPI snapshot](openapi.json). To update it in this repository, copy the backend's [OpenAPI export](https://github.com/janmikolas/task-backend/blob/main/public/openapi.json) to `openapi.json`, then run:

```sh
npm run api:generate
```

Commit `openapi.json` and `src/data/generated/` together. From the integration repository, `make oas-be` followed by `make oas-fe` exports, copies, and regenerates these files.

## Checks

```sh
npm run lint
npm run format:check
npm run typecheck
npm test -- --ci --runInBand --coverage
npm run build
```

Jest measures 100% statement, branch, function, and line coverage for the handwritten code included in coverage. The HTML report is `coverage/lcov-report/index.html`. CI also verifies that regenerating the API client produces a clean Git diff.

For browser tests, start the backend, install Chromium with `npx playwright install chromium`, and run `npm run test:e2e`. Playwright builds the frontend, starts Vite preview on port 4173, and keeps failed traces under `tmp/playwright/`.
