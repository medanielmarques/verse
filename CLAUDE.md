# Verse

- **Package manager**: bun (use `bun add`, `bun run`, etc.)
- **Stack**: TanStack Start, React 19, Vite, Tailwind CSS. Front end only: no database or backend
- **Lint/format**: Biome (tabs, double quotes)
- **Imports**: use `#/` alias for `./src/*`
- **Copy**: UI text is always in English

## Commits

- Keep commits small and specific: one fix, feature or chore per commit
- Never bundle unrelated changes into a single commit
- Each commit should pass types, lint and tests on its own

## Local servers

- Always use the 3400 port family: 3400 first, then 3401, 3402 and so on
- Never use the 3000 family, it belongs to other projects
