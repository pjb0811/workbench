## Development

Use the Node version in `.nvmrc` and pnpm.

| Command                    | Use                                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                 | Run the demo in `demo/` with Vite                                                                                         |
| `pnpm build`               | Build the library bundle and types into `dist/`                                                                           |
| `pnpm check-types`         | Type-check every project (`tsc -b`)                                                                                       |
| `pnpm check-declarations`  | Check built declarations without demo globals                                                                             |
| `pnpm lint`                | ESLint with no warnings allowed                                                                                           |
| `pnpm test`                | Run the Vitest suite                                                                                                      |
| `pnpm --dir website start` | Build the library and serve the docs site in `website/` (a separate pnpm project; run `pnpm --dir website install` first) |

The pre-commit hook runs `lint-staged`.

## Structure

`src/` follows Feature-Sliced Design layers: `widgets` → `features` → `entities` → `shared`. A layer imports only itself and the layers below it, and only through the target slice's `index.ts` barrel. `eslint-plugin-boundaries` enforces this in `eslint.config.ts`.

## Dependencies

Where a runtime package goes (`peerDependencies`, `dependencies`, or not a dependency at all) and how the bundle keeps it out is fixed in `docs/dependency-policy.md`. Read it before adding a package.

## Comments

Write comments for someone reading the code now: say what the code does first, give a reason only when the code alone would invite the wrong change (as a present-tense constraint), and replace history with an issue number such as `(#N)`. The full rules and examples are in section "C. 주석 작성" of the shared `coding-style` skill.

## Shared skills

The decisions and procedures shared by every pjb0811 repository are in the public repository [`pjb0811/skills`](https://github.com/pjb0811/skills). Decisions (language and format of commit messages, issues and PRs, commit author, no trailers or AI tool notices, code style defaults) are in the global instructions [`global/CLAUDE.md`](https://github.com/pjb0811/skills/blob/main/global/CLAUDE.md) (linked as `~/.claude/CLAUDE.md`), and procedures are the global Claude Code skills below. This file does not repeat them.

| Skill                                 | Use                                                                                                                                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `commit`, `pr`, `issue`               | Commit messages, PR and issue bodies                                                                                                                                                                                                                               |
| `coding-style`                        | Conventions, renames, comments (C), boolean names (D), braces (E), subcomponent file layout (F), blank lines (G), order of code inside a component (H), feature subfolders (I), long class lists (J), functions, exports and types (K), what to clean up first (L) |
| `changesets-release`, `publish-check` | Release flow and pre-release checks                                                                                                                                                                                                                                |
| `shared-library-first`                | Reusable UI goes to ui-kit and hooks to use-hooks first                                                                                                                                                                                                            |
| `ref-verification`                    | Read repository state from git refs, not the worktree                                                                                                                                                                                                              |
| `repo-settings`                       | Align the repository's GitHub settings (merge methods, auto-merge, default-branch ruleset) with the standard                                                                                                                                                       |
