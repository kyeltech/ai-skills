---
name: maestro-testing
description: Write, run, debug and review Maestro end-to-end flows for any mobile app (React Native, Flutter, native iOS or Android). Use when adding a Maestro flow, when a flow fails or flakes, when setting Maestro up locally or in CI, or when checking whether a passing flow can actually catch a bug.
---

# Maestro Testing

A flow is worth having only if it **goes red when the app is broken**. Most bad flows aren't broken, they're blind: they pass while a user would be stuck. Every rule here serves that.

Maestro drives the app from outside, through the accessibility tree and real taps. So it can't read your code, and it doesn't see quite what a person sees. Both facts cause most of the trouble below.

**The repo overrides.** Read its existing flows, run script and docs first, and match their naming, selectors and commands.

## Before writing

1. **Is this an E2E?** Flows are slow. Keep them for journeys that matter and for what only a real device shows: navigation, the keyboard, permissions, storage surviving a restart. Rules and edge cases belong in unit tests. If the `test-pyramid` skill is available, use its Place ladder.
2. **Walk the journey in the code.** Read the screens it crosses and note the exact visible text, labels and ids. Never guess a selector.
3. **Know where it runs.** Android emulators and phones, and iOS simulators. Check [the platform page](https://docs.maestro.dev/get-started/supported-platform) before promising a physical iPhone.
4. **Name what the flow can't cover** (a real barcode, a push from a server, a payment) and say so in its header comment, with where that is tested instead.

## The shape of a flow

```yaml
# Checkout: a returning customer pays with a saved card.
#
# Cannot cover: the bank's own confirmation page. See payments.test.ts.
appId: ${APP_ID}
---
- launchApp:
    clearState: true
- assertVisible: "Welcome back"     # prove where you are before acting
- tapOn: "Basket"
- assertVisible: "1 item"
- tapOn: "Pay £12.00"
- assertVisible: "Order confirmed"  # the outcome, not just the next screen
```

- **One journey per file,** named for what the user is doing.
- **Start clean.** Flows run in no fixed order, so none may lean on another's leftovers. `clearState: true`, then build what you need.
- **Assert the outcome.** Finish on what the user came for: the order exists, the total changed, the item is still there after a restart.
- **Take the app id from outside.** Pass `-e APP_ID=...` from one source, such as the build file, so the id lives in one place.

Commands, selectors and their traps are in [REFERENCE.md](REFERENCE.md). Read it before writing your first flow in a session.

## Never let a flow step round a bug

These turn a real fault into a pass. Don't write them; flag them in review.

| Blind spot | Why it hides bugs | Instead |
| --- | --- | --- |
| `hideKeyboard` before the next tap | Users don't close it first. A field or button stuck behind the keyboard is never noticed | Leave it open and tap. Close it only when closing is what you're testing, with an `# On purpose:` comment saying why |
| `optional: true`, or `runFlow` with `when: visible` | A missing screen skips the check instead of failing it | Tap it plainly. Use `when` for platform or a computed value, not for "if it turned up" |
| Only asserting a button is visible | Something can cover it and Maestro may still call it visible | **Tap it** and assert what happened |
| Asserting what the app shows today | If that's a bug, the test now protects it | Take the expected value from the spec or the design. If they disagree with the app, stop and say so |
| `assertNotVisible` on its own | It also passes on the wrong screen or a blank one | First assert something that proves you're on the right screen |
| Retrying until it passes | Hides a button that really needs two taps | Find out why first. See Flake |
| `"A|B"` or `".*"` patterns | Match states that should be told apart | Match the one text you expect |

`scripts/check-flows.sh <folder>` finds the mechanical ones. Run it before calling a flow done, and offer to add it to CI. It can't see the others, so read for them.

## See it go red

A new flow that has never failed proves nothing.

1. Run it and see it pass.
2. Break the thing it protects (remove the handler, cover the button, skip the save) and rebuild.
3. Watch it fail **at the step you expected**, for the reason you expected.
4. Undo the break and run it again.

If you can't run a device from where you are, say so plainly: the flow is **written, not verified**. Give the user the exact command, and never report it as passing.

## When a flow fails

Assume the app may be wrong. Read the evidence before touching the flow.

1. **Open the artifacts** for the failed step: screenshot, screen hierarchy, `maestro.log`, device log. See [REFERENCE.md](REFERENCE.md#reading-a-failure).
2. **Say what was on screen** and what was expected.
3. **Sort it:**
   - **App bug** — a user would hit it too. Fix the app. The flow stays as it is.
   - **Flow bug** — wrong selector, text that depends on the date, wrong assumption. Fix the flow and make it no weaker.
   - **Environment** — device out of memory, stale build, a system dialog. Fix the setup, and give the evidence.
4. **Report which one it is and why.** "Likely" is fine; a guess dressed as a fact isn't.

Never make a flow pass by loosening it. If the only change is a weaker assertion, you've deleted a test.

### Flake

- **Same step each time?** Treat it as an app bug until proven otherwise.
- **A different step each time?** Suspect the device: memory, animations, a cold start. Compare against runs that passed.
- `retryTapIfNoChange` can cover a lost tap, and can also hide a button that ignores the first one. Get the user's agreement, use it on the one step, and comment why.
- Never add a fixed wait. Wait for something to appear, with `extendedWaitUntil` when it's slow.

## Running the suite

- **Test the release build.** A debug build may load its code from a dev server, so you'd be testing whatever that happens to be serving.
- **One command** that boots a named device, builds, installs and runs. Reuse the repo's script if it has one.
- **Same flows locally and in CI.** Keep the artifacts when CI fails. A different screen size there is useful: it finds what only fits on yours.
- **Tie a pass to a commit.** Flows that passed three commits ago say nothing about this one.

## Reviewing flows

Report only what matters, worst first:

- **Blind** — would pass while the user is stuck (the table above).
- **Fragile** — depends on the date, the order, another flow, a pixel position or live data.
- **Misplaced** — logic a unit test would check in milliseconds.
- **Missing** — a critical journey with no flow, or one that never restarts the app to check data was kept.

For each: the file and line, what a user could hit without the flow noticing, and the fix.
