# TypeScript Strictness Baseline

Run this before the interview on any repo with TypeScript in it. Every item here is **mechanical** — tooling enforces it, so none of it becomes prose in `CODING_STANDARDS.md`. Check what's configured, then propose what's missing as checks. The interview's Types area covers only the judgement calls on top (see the end of this file).

Read the real config before proposing anything: every `tsconfig*.json` (follow `extends`), the ESLint config (flat `eslint.config.*` or legacy `.eslintrc*`), `biome.json`, `package.json` scripts, CI workflows. In a monorepo, check each package's config, not just the root.

## 1. Compiler — `tsconfig`

| Option | Why |
| --- | --- |
| `strict: true` | Turns on `noImplicitAny`, `strictNullChecks`, `useUnknownInCatchVariables` and the rest. Non-negotiable baseline. |
| `noUncheckedIndexedAccess: true` | `arr[i]` and `record[key]` become `T \| undefined` — the most common source of runtime `undefined` that `strict` misses. |
| `exactOptionalPropertyTypes: true` | `{ x?: string }` stops accepting an explicit `undefined`. Recommend, but flag it as the noisiest to adopt. |
| `noImplicitOverride: true` | Subclass methods must say `override`; renames in a base class stop silently orphaning them. |
| `noFallthroughCasesInSwitch: true` | Cheap; catches a missing `break`/`return`. |

If `strict` is off or individual strict flags are overridden to `false`, that is the headline finding — report it first.

## 2. Linter — typescript-eslint, type-aware

Type-aware rules need `parserOptions.projectService` (or `project`) set; without it they silently don't run. Check that first.

Recommended preset: `strictTypeChecked` (and `stylisticTypeChecked` if the team wants it). If the repo prefers individual rules, these are the ones that guard type safety:

| Rule | Catches |
| --- | --- |
| `@typescript-eslint/no-explicit-any` | A written `any`. |
| `no-unsafe-assignment`, `no-unsafe-member-access`, `no-unsafe-call`, `no-unsafe-return`, `no-unsafe-argument` | An `any` that leaked in from somewhere else and is flowing through. These matter more than `no-explicit-any`. |
| `consistent-type-assertions` (`objectLiteralTypeAssertions: "never"`) | `{...} as Foo` used to skip checking an object literal. |
| `no-non-null-assertion` | `value!` asserting away `undefined`. |
| `ban-ts-comment` (`ts-expect-error: "allow-with-description"`, others banned) | `@ts-ignore` / `@ts-nocheck`; a `@ts-expect-error` must say why. |
| `no-floating-promises`, `no-misused-promises` | Unawaited promises and promises passed where a sync callback is expected. |
| `switch-exhaustiveness-check` | A `switch` over a union that misses a member. |
| `only-throw-error` | Throwing strings or plain objects. |

`strict-boolean-expressions` is strong but opinionated — offer it, don't push it.

**Biome-only repos:** Biome has `noExplicitAny` and `noNonNullAssertion` but no type-aware rules, so the `no-unsafe-*` and promise rules have no equivalent. Say so plainly, and offer typescript-eslint alongside Biome for just those rules if the person wants them.

## 3. CI

Both must run on every PR and fail it:

- `tsc --noEmit` (or `tsc -b` for project references) — per package in a monorepo. A build tool that strips types (esbuild, swc, Vite) does **not** type-check; a green build proves nothing here.
- Lint with the type-aware config above.

If either is missing, that's a finding even when the config is perfect — an unenforced config is a suggestion.

## Adopting on an existing codebase

Turning these on in a mature repo can produce hundreds of errors. Don't propose a big-bang fix. Offer a ratchet instead:

- New rules at `error` for new and touched files, with existing violations suppressed — ESLint's bulk suppressions file if the repo's ESLint version supports it, otherwise a generated baseline or per-directory overrides.
- Compiler flags that can't be scoped per file: count the errors first (`tsc --noEmit` with the flag on), report the number, and let the person choose now, later, or per-package.
- Pair the ratchet with a judgement rule like "a file you touch leaves with no more suppressions than it had".

Never edit config without a yes for that specific change.

## Report

Before the interview starts, show one short table: each item above as **on / off / partial / not applicable**, the file it lives in, and — for the gaps — the proposed change. Then move on; don't grill on mechanical items beyond "adopt this, yes or no?".

## What's left for the interview

These are judgement calls — no rule can enforce them — so they go to the Types area of the interview and, if agreed, into `CODING_STANDARDS.md`:

- How an unknown input is typed and narrowed: `unknown` plus a type guard, or a runtime schema (zod, valibot, …) at every trust boundary — and where those boundaries are in this repo.
- When a generic must be constrained (`<T extends Thing>`, not bare `<T>`).
- When a cast is acceptable, and what the PR must say when one is added.
- How third-party `any` is contained: wrapped at the edge into a named type, never re-exported.
- Whether exported functions need explicit return types.
- Branded or opaque types for IDs and units, if the domain has values that are easy to mix up.
