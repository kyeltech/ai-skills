# Layer Patterns and Pitfalls

One section per layer: what belongs there, the shapes that work, and the ways it goes wrong. Examples are TypeScript; the ideas carry to any stack.

## Unit (~70%)

**Belongs here:** calculations, validation, parsing, state transitions, branching business rules, formatting, error mapping — anything decided by logic alone.

**Patterns**

- **One behaviour per test, named for the outcome.** `"rejects an expired coupon"`, not `"validateCoupon returns false"`.
- **Arrange–act–assert, visibly.** Three short blocks; if arrange dominates, the module's interface is asking for too much.
- **Table-driven edge cases.** Boundaries, empty, null, max, off-by-one — one table, one assertion shape.
- **Fakes at boundaries, passed in.** Inject the clock, the random source and external clients so the test can hand in a fixed one.

```typescript
test.each([
  [{ total: 100, coupon: "TEN" }, 90],
  [{ total: 5, coupon: "TEN" }, 4.5],
  [{ total: 100, coupon: null }, 100],
])("prices %o at %d", (order, expected) => {
  expect(priceOrder(order, { now: fixedDate("2026-01-01") })).toBe(expected);
});
```

**Pitfalls**

- **Mocking your own modules.** The test proves the wiring you wrote, not the behaviour; it breaks on every refactor and catches nothing.
- **Asserting on calls instead of results.** `toHaveBeenCalledWith` on an internal collaborator is an implementation detail. Assert on what the caller gets back.
- **Tautological expectations.** Recomputing the expected value with the same formula as the code — it can never disagree.
- **Testing private functions directly.** Reach them through the public interface, or they're a module waiting to be extracted.
- **Hidden I/O.** A "unit" test that touches the real clock, filesystem or network is slow and flaky — and is really an integration test.

## Integration (~20%)

**Belongs here:** database queries and migrations, ORM mappings, serialisation across a wire, HTTP handlers with their real middleware, message producers and consumers, external-client adapters against a sandbox or recorded contract, configuration wiring between modules.

**Patterns**

- **Narrowest real boundary.** Test the repository against a real database — not the whole app through HTTP — when the question is "does this query work?".
- **Real infrastructure, disposable.** A test database or container per run (testcontainers, an in-memory server where it's faithful), migrated from scratch. Never a shared dev database.
- **Each test owns its data.** Create what it needs, in a transaction or unique namespace; no test relies on another's leftovers or on run order.
- **Verify through the interface.** Write via the repository, read back via the repository — not by querying the table directly.
- **Contract tests for third parties.** Pin the request and response shapes you depend on, so a provider change fails here and not in production.

```typescript
test("finds orders placed after a date", async () => {
  const repo = new OrderRepository(testDb);
  await repo.save(order({ placedAt: "2026-01-02" }));
  await repo.save(order({ placedAt: "2025-12-30" }));
  const found = await repo.placedAfter(new Date("2026-01-01"));
  expect(found.map((o) => o.placedAt)).toEqual(["2026-01-02"]);
});
```

**Pitfalls**

- **Re-testing logic.** Every pricing edge case pushed through a real database — slow and redundant. Logic edge cases go to unit; integration proves the seam holds.
- **Shared mutable state.** Tests that pass alone and fail together, or only in one order.
- **Mocking the boundary you meant to test.** A repository test with a mocked DB client is a unit test with extra steps.
- **Fake infrastructure that lies.** An in-memory substitute that accepts SQL, constraints or types the real engine rejects. Prefer the real engine in a container.
- **Hitting live third parties.** Rate limits, cost and their outages become your flakes. Use a sandbox or a contract.

## E2E (~10%)

**Belongs here:** the few journeys where failure costs real money or trust — sign-up, sign-in, checkout or payment, the product's core loop — plus wiring that only exists in the deployed shape (routing, auth across services, feature flags, CDN or proxy rules).

**Patterns**

- **One journey per test, written as the user's goal.** `"a new user can sign up and reach the dashboard"`.
- **Select by role or label, not CSS path.** `getByRole("button", { name: "Pay" })` survives a redesign; `div > div:nth-child(3)` doesn't.
- **Wait on conditions, never on time.** Wait for the element, the network response or the URL — never `sleep(2000)`.
- **Seed through the API, not the UI.** Create the logged-in user and the cart via the backend so the test only drives the part it's proving.
- **Stable environment.** A dedicated, freshly seeded environment, and test accounts that nothing else uses.

```typescript
test("a returning customer can check out", async ({ page, api }) => {
  const user = await api.createUserWithCart(["sku-123"]);
  await loginAs(page, user);
  await page.getByRole("link", { name: "Cart" }).click();
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
});
```

**Pitfalls**

- **Ice-cream cone.** Testing business rules end to end because "that's how the user sees it" — every edge case costs seconds and flakes for unrelated reasons.
- **Retries as a fix.** Auto-retry hides flake instead of curing it. Find the race, the shared data or the timing wait.
- **Long chained journeys.** One test that signs up, buys, refunds and deletes the account — a failure at step two hides steps three to five.
- **UI for setup.** Clicking through sign-up to get a logged-in user in every test.
- **No ownership of flake.** Skipped E2E tests nobody revisits. A skipped test is a missing test; track it.

## Moving a test down

When an audit or review says "push down":

1. Name the behaviour the high-level test actually checks.
2. Find the lowest seam that exposes it (Place ladder in [SKILL.md](SKILL.md)).
3. Write the lower test and watch it fail against a deliberately broken implementation, so you know it can see the bug.
4. Only then trim the high-level test — keep one happy path if the journey itself is critical; delete it if not.
