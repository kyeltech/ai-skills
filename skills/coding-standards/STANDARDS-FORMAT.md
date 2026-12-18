# CODING_STANDARDS.md Format

One file at the repo root. Its reader is a reviewer — usually an agent — holding a diff and nothing else, so every rule must be decidable from a diff.

## File skeleton

```md
# Coding standards

Rules for reviewing changes to this repo. `/code-review` applies them on its Standards axis; cite a rule by its heading.
Vocabulary lives in `CONTEXT.md`. Decisions live in `docs/adr/`. Anything below is a judgement call — mechanical rules are enforced by tooling instead.

## Enforced by tooling

Reviewers don't repeat these; the build fails on them.

- No `any` in exported signatures — `@typescript-eslint/no-explicit-any` (eslint.config.js)
- Imports from `server/` blocked in `client/` — dependency-cruiser rule `no-server-in-client`

## <Section, e.g. Types>

### <Rule heading — the rule as a claim>

<The rule: 1–5 sentences. What to do, stated positively, with the concrete alternative.>

**Cost:** <the real incident from this repo that earned the rule — or "none recorded yet">

**Exception:** <when breaking it is acceptable, and what the PR must say when it does — or "none">
```

## Writing a rule

- **The heading is the rule.** "Untyped input is narrowed at the edge", "Every invoice write goes through `BillingService`". A reviewer cites it verbatim, so keep it short and stable — renaming a heading breaks old review citations.
- **Say what to do instead.** "A known shape gets a named type; an unknown one gets `unknown` and is narrowed before use" beats "avoid `any`".
- **Name real things.** Real modules, functions, paths, types from this repo. A rule naming `src/billing/billing-service.ts` gets applied; a rule about "the data layer" gets argued.
- **The cost is a story, not a warning.** What actually happened: the function, the symptom, how far it spread — one or two sentences of the shape "`<thing>` did `<shortcut>`, so `<failure>` reached `<how far>`". Never invented — `none recorded yet` is a fine value.
- **The exception keeps the rule honest.** Say when it's allowed and what the PR must carry ("a reason in the PR description", "a linked ADR"). Add a ratchet where it fits: "a file you touch should leave with no more of them than it had".
- **One rule, one idea.** If a rule has an "also", it's two rules.

## Sections

Group rules under `##` sections that match how the team thinks about the code — usually some of: Types, Errors, Boundaries, Data access, Async, Security, Observability, Dependencies, APIs, Tests, PRs. Don't create empty sections.

## Size

Aim for rules a reviewer can hold in mind — tens, not hundreds. Past ~1,000 lines, split sections into `docs/standards/<section>.md` and keep `CODING_STANDARDS.md` as the index with one line per linked file.
