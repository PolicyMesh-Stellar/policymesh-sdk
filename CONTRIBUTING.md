# Contributing to `policymesh-sdk`

Thank you for contributing to **PolicyMesh**!

## Development Workflow

```bash
npm install
npm run typecheck
npm run build
npm test
```

## Standards
- Strict TypeScript (`tsc --noEmit` must exit 0).
- Node.js ESM imports with `.js` extensions for local modules.
- Zero secrets committed; use `.env.example` for configuration templates.
- Follow Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `test(scope): ...`, `ci(scope): ...`, `docs(scope): ...`).
