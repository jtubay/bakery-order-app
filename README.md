# Jonny's Bakery Orders

Next.js application for managing bakery orders. The current implementation is a prototype using browser-local storage; do not enter real customer information.

## Development

Use Node.js 22 (latest patch) and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000.

## Quality checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Unit tests use the Node.js test runner and TypeScript type stripping. Tests currently cover existing order utility functions, not the browser UI. No additional test dependencies are required.

GitHub Actions runs these checks on pull requests targeting main and pushes to main. Repository administrators should require the **Quality checks** status check and pull requests before merging to main. The workflow alone does not enforce branch protection.

Create a feature branch for changes and open a pull request. Do not merge until checks and human review are complete.
