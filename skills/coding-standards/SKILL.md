---
name: coding-standards
description: Create and maintain a repo's CODING_STANDARDS.md — the judgement-call rules the code-review Standards axis enforces — by interviewing whoever runs it. Bootstrap a first set, add a rule after a review missed something, or prune stale rules.
disable-model-invocation: true
argument-hint: "[bootstrap | add <what slipped through> | prune]"
---

# Coding Standards

`CODING_STANDARDS.md` is the rulebook for the **reviewer**, not the implementer. `/code-review` hands it to its Standards sub-agent on every review, and every finding cites a rule from it. A review can only be as sharp as this file: no file, and the reviewer has nothing but generic smells to go on.

This skill writes that file by **interviewing the person running it**. The rules are their decisions about how this codebase should be written — including rules the code doesn't follow yet. Look facts up in the repo; put decisions to the person.

## What belongs in the file

Only **judgement calls**: rules a reviewer has to think about, that no tool can enforce. Before writing any rule, classify it:

- **Mechanical** — a fixed syntactic pattern, a banned API or import, a file-location or naming-shape rule, formatting. → **Don't write prose.** Propose the check instead: a lint rule in the repo's existing linter, a type-level constraint, a pre-commit hook or a CI job — whichever the repo's tooling makes cheapest. A check fails the build; a sentence in a standards file doesn't. List the check under **Enforced by tooling** (see the format) so reviewers know not to repeat it.
- **Judgement call** — needs context or taste: how to model an unknown shape, where a boundary sits, when an exception is justified, cross-file consistency. → **A rule in the file.**
- **Domain vocabulary** — what a term means. → Not a standard. It belongs in `CONTEXT.md` (see `/domain-modeling`); the standards file may say "use the terms in `CONTEXT.md`" once, and nothing more.
- **A one-off decision** — "we chose Postgres". → An ADR, not a rule.

Every rule follows [STANDARDS-FORMAT.md](STANDARDS-FORMAT.md). Read it before writing.

## Modes

Pick from the argument, or ask if none was given and the file's state doesn't settle it: no file → **Bootstrap**; file exists → ask which of **Add** or **Prune**.

### Bootstrap — the first set of rules

1. **Look before asking.** Read what exists so the questions are grounded: `CONTRIBUTING.md`, any existing standards or style docs, `CLAUDE.md` / `AGENTS.md`, lint and type-checker config (`eslint`, `biome`, `tsconfig` strictness, `ruff`, `golangci`…), pre-commit hooks, CI workflows, `CONTEXT.md`, `docs/adr/`. Note what tooling already enforces — those rules never become prose. Glance at the code's main shape (languages, frameworks, top-level layout) so you can name real modules in your questions.
2. **TypeScript baseline.** If the repo has any TypeScript, run [TS-STRICTNESS.md](TS-STRICTNESS.md) now: check compiler options, type-aware lint rules and CI against it, show the on/off table, and collect the gaps as proposed checks. This runs even if the person later skips the Types area — type safety never depends on the interview alone.
3. **Interview.** Run a `/grilling` session over the areas below, in this order, skipping any that don't apply to this repo. For each area ask what the person wants reviewers to catch, offer your recommended rule (grounded in what you read), one question at a time.
   - **Types and data shapes** — the judgement calls left after the baseline: how unknown input is narrowed and where the trust boundaries are, generic constraints, when a cast is acceptable, containing third-party `any` (TS-STRICTNESS.md lists them). In other languages: untyped escape hatches, casts, nullability.
   - **Errors** — what's thrown vs returned, swallowing, what an error must carry, user-facing vs internal.
   - **Boundaries and invariants** — which module owns which data, what must go through a guard or service, what may import what.
   - **Data access** — queries, transactions, migrations, where writes are allowed.
   - **Async and concurrency** — awaiting, cancellation, retries, races, idempotency.
   - **Security and privacy** — secrets, auth checks, input validation, what may be logged.
   - **Observability** — logging, metrics, tracing expectations.
   - **Dependencies** — when a new package is allowed, wrapping third parties.
   - **APIs and compatibility** — breaking changes, versioning, public surface.
   - **Tests** — what a change must ship with (if the `test-pyramid` skill is installed, point at it rather than restating it).
   - **PR hygiene** — size, what the description must explain, when an exception needs justifying in the PR.

   Then ask one open question: *"What mistake would you be most annoyed to see merged in this repo?"* Its answer is often the most valuable rule.
4. **Classify every candidate** as above. Collect mechanical ones as proposed checks, not rules.
5. **Draft** the file in the format, and show it — rules, the **Enforced by tooling** list, and each proposed check with where it would live. Let the person edit before anything is written.
6. **Write** `CODING_STANDARDS.md` at the repo root (or where `docs/agents/` says the repo keeps such docs). Build a proposed check only if the person says yes to that specific one; otherwise leave it listed under **Proposed checks** in your summary.

### Add — something slipped through

Use when a review missed a mistake, a bug reached main, or the person just noticed a pattern they want caught. The argument or the conversation names what happened.

1. Find the concrete instance — the diff, PR, commit or file. Ask for it if you can't find it; a rule needs a real case.
2. Check the existing file: is there already a rule that should have caught it? If so, the fix is to **sharpen that rule** (clearer wording, the new case added to its cost), not to add a second one.
3. Classify. Mechanical → propose the check. Judgement call → grill the person on the rule's wording and its exception, one question at a time.
4. Draft the rule in the format, with **the cost** taken from this real instance. Show it, then insert it under the right section heading.

### Prune — keep the file honest

1. On a TypeScript repo, re-run the [TS-STRICTNESS.md](TS-STRICTNESS.md) table first — a strictness flag switched off since the last run is the top finding.
2. For each rule, check whether tooling now enforces it (lint config, CI), whether the code it names still exists, and whether it duplicates another rule or `CONTEXT.md`.
3. Present the candidates for removal or merge, with the reason for each. Remove or edit only the ones the person confirms.
4. If the file is past ~1,000 lines, propose splitting sections into linked files under `docs/standards/`, keeping `CODING_STANDARDS.md` as the index the reviewer starts from.

## Rules for this skill

- **Never invent a cost.** The "cost" line is a real incident from this repo, told by the person or found in its history. If there isn't one yet, write `Cost: none recorded yet` — a made-up incident teaches the reviewer to distrust the file.
- **Decisions belong to the person.** You recommend; they decide. Don't write a rule they haven't agreed to.
- **Don't edit `CLAUDE.md` / `AGENTS.md` to restate rules.** Standards live in one place, read at review time. At most, add one pointer line to `CODING_STANDARDS.md` if neither file mentions it.
- **Keep rules checkable.** If a reviewer reading only a diff couldn't decide whether a rule was broken, the rule is too vague — tighten it or drop it.

## Done

Say what was written or changed, list any proposed checks still waiting for a yes, and note that `/code-review` will now apply these rules on its Standards axis.
