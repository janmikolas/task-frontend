# Task frontend guidelines

This repository contains the React 19, TypeScript, and Vite frontend. Use Node.js 24. Vite proxies `/api` to `API_PROXY_TARGET`, which defaults to `http://127.0.0.1:8080`. See [README.md](README.md) for setup.

## Source and style

- Put route screens in `src/pages/` and shared UI in `src/components/`. Reuse the theme tokens and existing controls.
- Keep API communication in `src/data/` and UI messages in the `src/i18n/` catalogs.
- Use two spaces, single quotes, PascalCase component filenames, and `use`-prefixed hooks. Run `npm run prettify` to apply the repository's formatting.

## Tests and checks

- Put Jest tests in `test/` as `*.test.ts` or `*.test.tsx`. Run `npm test -- --ci --runInBand --coverage`. CI requires 100% coverage for the handwritten code it measures.
- Put browser tests in `e2e/` as `*.spec.ts`. Start the backend, install Chromium with `npx playwright install chromium`, and run `npm run test:e2e`.
- Run `npm run lint`, `npm run format:check`, and `npm run build` for the other CI checks. Use `npm run typecheck` for a type check without a build.

## API changes

Copy the backend's `public/openapi.json` export to this repository's `openapi.json`, run `npm run api:generate`, and commit the snapshot and `src/data/generated/` together. Make contract changes at the source in the [backend](https://github.com/janmikolas/task-backend). In the [integration checkout](https://github.com/janmikolas/task), the root `make oas-fe` target copies the snapshot and runs Orval.

## Collaborate

Use the interactive dialog for necessary user questions when available. Use short, descriptive commit subjects. In pull requests, describe the user-facing changes and checks run, link related issues, and include screenshots for visible changes.
