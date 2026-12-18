---
name: test-pyramid
description: Keep a test suite pyramid-shaped — mostly unit, some integration, few E2E (target 70/20/10). Use when deciding which layer a new test belongs in, when auditing an existing suite's balance, when E2E tests are slow or flaky, or when reviewing a diff's tests (code-review calls it). Carries per-layer patterns and pitfalls.
---

# Test Pyramid

The pyramid is about **where** a test lives, not whether it's a good test. Push every check down to the **lowest layer that can catch the bug** — lower layers are faster, steadier and point straight at the cause. Climb a layer only when the lower one genuinely can't see the failure.

Default target, by test count:

| Layer | Target | What it buys |
| --- | --- | --- |
| Unit | ~70% | Logic and edge cases, in milliseconds |
| Integration | ~20% | Proof the pieces and the real infrastructure fit |
| E2E | ~10% | Proof the critical user journeys work end to end |

**The repo overrides.** If the repo documents its own testing strategy (`TESTING.md`, `CONTRIBUTING.md`, `docs/agents/`, an ADR), that wins over these numbers and this skill's thresholds. Say which source you used.

## The three layers

Classify by **what's real**, not by file size or folder name.

- **Unit** — runs in-process and crosses **no** process boundary: no network, no real database, no real filesystem, no real clock. Exercises one module **through its public interface**. The module's own collaborators stay real; only true system boundaries are faked.
- **Integration** — crosses **at least one real boundary** (a test database, an in-process HTTP server, the filesystem, a queue in a container, a real third-party sandbox), or wires several modules together through real infrastructure. Stops short of the deployed system and its UI.
- **E2E** — drives the **whole system as a user or client sees it**: a browser or device driver, or API calls against a started stack with its real dependencies.

Unclear cases: contract tests → integration. Component tests in jsdom with no network → unit. A "unit" test that opens a DB connection → integration, whatever its folder says.

### Unit is not "mock everything"

A unit test that mocks its own collaborators is the most common way to get a pyramid that *looks* right and catches nothing. The rule at **every** layer:

- Test behaviour through the public interface, never internals or private methods.
- Fake only **system boundaries** — external APIs, the database, time, randomness, sometimes the filesystem. Never fake your own modules.
- Expected values come from an independent source (a literal, a worked example, the spec), never recomputed the way the code computes them.
- Name the test for **what** the caller gets, not **how** the code does it.

So a unit test can exercise five real classes at once — it's still unit if nothing crosses a process boundary.

## Modes

Pick the mode from the situation. Patterns and pitfalls for each layer are in [LAYERS.md](LAYERS.md) — read the section for the layer you're writing in or auditing.

### 1. Place — deciding a new test's layer

Use while writing tests, alone or alongside a test-first loop. For each behaviour you're about to test, walk down this ladder and **stop at the first yes**:

1. Can the bug live entirely in logic inside one module's public interface? → **Unit.**
2. Does it only show up when real infrastructure is involved — a query, a serialiser, a migration, a real HTTP request, config wiring between modules? → **Integration**, at the narrowest boundary that exposes it.
3. Does it only show up across the whole deployed system — routing, auth across services, UI to backend round-trip — **and** is it a critical user journey? → **E2E.**
4. Not critical, and only visible end to end? Don't write an E2E. Find the narrower seam that would expose it, or say why there isn't one.

State the chosen layer and the one-line reason before writing the test. If one behaviour needs tests at two layers, the lower one carries the edge cases; the higher one carries a single happy path.

### 2. Audit — assessing an existing suite

1. **Find the suites.** Read the test runner config (`package.json` scripts, `jest`/`vitest`/`pytest`/`playwright`/`cypress` configs, CI workflows). Note how each suite is run and roughly how long it takes, if CI logs or a quick run show it.
2. **Classify every test file** by what's real, using the definitions above. Folder names and suffixes (`*.e2e.ts`, `tests/integration/`) are a first guess — confirm with imports: a DB client, `supertest`/HTTP server, testcontainers or the filesystem means integration; Playwright, Cypress, Selenium, Appium or Detox means E2E. Count **test cases** (`it`/`test`/`def test_`), not files. If the suite is large, sample per directory and say so.
3. **Compute the shape** — counts and percentages per layer — and name it:
   - **Pyramid** — within ~10 points of target on each layer. Healthy.
   - **Ice-cream cone** — E2E above ~20%, or E2E outnumbers integration. Slow, flaky, hard to diagnose.
   - **Hourglass** — strong unit and E2E, thin integration (under ~10%). Infrastructure bugs slip between the layers.
   - **Cupcake / diamond** — integration outnumbers unit. Slow feedback on logic.
   - **Flat** — almost all one layer. Name which one and what that leaves unchecked.
4. **Find the movers**, in this order:
   - E2E tests that check logic a unit test could check → **push down**.
   - Unit tests that mock the module's own collaborators or assert on internals → **rewrite** at the same layer (that's a quality fix, not a layering one).
   - Critical journeys (sign-up, checkout, auth, the core loop) with **no** E2E → **add one**.
   - Infrastructure seams (queries, migrations, serialisation, external clients) with no integration test → **add one**.
   - Flaky or skipped tests — group them by layer; flake clustered in E2E is a sign of an inverted pyramid.
5. **Report** in the format below. Don't move, delete or rewrite tests during an audit unless the user asks — the audit's job is the map, not the move.

```markdown
## Test shape: <Pyramid | Ice-cream cone | Hourglass | Cupcake | Flat>

| Layer | Tests | % | Target |
| --- | --- | --- | --- |
| Unit | 412 | 58% | 70% |
| Integration | 61 | 9% | 20% |
| E2E | 98 | 33% | 10% |

Source of target: <this skill's default | path to repo doc>
Sampled: <no | yes — how>

### Push down
- `e2e/cart.spec.ts` › "applies 10% discount" — pure pricing logic; unit test on `applyDiscount`.

### Add
- Integration: no test exercises `OrderRepository` against a real DB.
- E2E: no test covers password reset.

### Rewrite in place
- `src/billing/invoice.test.ts` — mocks `TaxCalculator` (own module).

### Flaky / skipped
- 7 skipped, 6 of them E2E.
```

Keep the lists to the highest-leverage items — ten at most per heading — and say how many more you left out.

### 3. Diff — reviewing a change's tests

Used by `code-review`, or any time you're asked whether a change is tested at the right level. Scope is **the diff only**, not the whole suite.

For every behaviour the diff adds or changes:

- **Untested** — new or changed behaviour with no test at any layer. Name the layer the Place ladder would pick.
- **Too high** — an E2E or integration test added for something a lower layer could catch. Name the lower seam.
- **Too low to see it** — a unit test standing in for infrastructure it fakes away (a mocked query proving a query works). Say which integration test is missing.
- **Mis-labelled** — a test in a unit folder that crosses a boundary, or the reverse.
- **Quality at layer** — a new test that mocks its own collaborators, asserts on internals, or recomputes its expected value.

Also report the diff's own mix — how many tests it adds per layer — in one line. A single PR doesn't need to hit 70/20/10; flag it only when it **adds** to an existing imbalance (for example, adding E2E to a suite already shaped like an ice-cream cone).

Every finding is a judgement call, labelled as such ("possibly too high"). Under 300 words.
