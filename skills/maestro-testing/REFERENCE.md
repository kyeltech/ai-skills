# Maestro Reference

The parts used most, and the traps in them. Maestro changes often: when something here disagrees with the installed version, trust [the docs](https://docs.maestro.dev) and `maestro test --help`.

## Selectors

Prefer them in this order:

1. **Visible text** — `tapOn: "Save"`. What the user reads, so a changed label shows up.
2. **Accessibility label** — for icon buttons. A missing label is worth fixing in the app; screen readers need it too.
3. **Id** — `tapOn: {id: "save-button"}`. For repeated or translated text. React Native's `testID` maps to it.
4. **Relation** — `below`, `above`, `leftOf`, `rightOf`, `childOf`. For one of several identical buttons.
5. **Index** — `index: 1`, counted from 0. Say in a comment why there are two.
6. **Point** — last resort. It breaks on the next screen size.

Traps:

- **Text and ids are regular expressions, matched against the whole string.** `"Save"` doesn't match `"Save changes"`. Escape `.`, `?`, `(`, `)`, `+` and `$` when you mean the character.
- **A label and its field can share a name.** Tapping the first match may hit the label.
- **Keyboard keys can be elements too.** With a number pad open, `tapOn: "0"` may press the key.
- **`${...}` is script.** Braces inside a pattern, such as `[0-9]{2}`, can end it early. Avoid them in the same string.
- **Text that moves with the date or locale** ("29 March", "1,587 left") fails on another day. Assert the part that doesn't move, or work the value out in the flow.

## Waiting

Assertions already retry for several seconds, so most waits aren't needed.

```yaml
- extendedWaitUntil:        # slow, but must happen
    visible: "Results"
    timeout: 20000
- waitForAnimationToEnd:    # never fails: it carries on when time runs out
    timeout: 5000
```

`waitForAnimationToEnd` is not a check. Follow it with an assertion.

## Typing

```yaml
- tapOn: "Email"
- inputText: "sam@example.com"
- tapOn: "Password"         # keyboard still open, as it would be for anybody
- inputText: ${PASSWORD}
- tapOn: "Sign in"
- assertVisible: "Your orders"
```

- `eraseText` first when the field already has something in it.
- Assert the typed text where you can. System pop-ups can swallow it, and the failure then appears two steps later.
- `hideKeyboard` can be unreliable on iOS, which is one more reason not to depend on it.
- Never put a real password in a flow. Pass it with `-e`, from the CI's secrets.

## Scrolling

```yaml
- scrollUntilVisible:
    element: {text: "Delete account"}
    direction: DOWN
    centerElement: true     # clear of bars pinned to the top or bottom
```

## Surviving a restart

```yaml
- stopApp
- launchApp                 # no clearState: that is the point
- assertVisible: "Milk"
```

One of the most useful flows an app can have, and one unit tests can't replace.

## Shared steps

```yaml
# flows/checkout.yaml
- runFlow: ../steps/sign-in.yaml
```

- Pointing Maestro at a folder runs only the flows at its top level, so shared steps in a subfolder aren't run on their own. A `flows:` pattern in `config.yaml` changes that.
- `runFlow` with `when: {platform: iOS}` is a fair use of a condition. `when: {visible: ...}` usually isn't.
- `onFlowStart` and `onFlowComplete` run steps before and after a flow.

## Parameters

```sh
maestro test -e APP_ID=com.example.app .maestro
```

- Use as `${APP_ID}`. Names are case-sensitive and every value is a string.
- Read the id from where the build sets it: `applicationId` in `build.gradle`, `PRODUCT_BUNDLE_IDENTIFIER` in Xcode, or `app.json`.

## Commands

```sh
maestro test .maestro/checkout.yaml          # one flow
maestro test --include-tags smoke .maestro   # by tag
maestro test --debug-output out .maestro     # keep the evidence somewhere findable
maestro test --format junit .maestro         # a report for CI
```

To try selectors by clicking on the app, use the Maestro Studio desktop app.

## Reading a failure

Without `--debug-output`, results go under `~/.maestro/tests/`. Look in this order:

1. **Screenshot of the failed step.** Often enough by itself.
2. **Screen hierarchy.** Every text, label and position Maestro could see. If the element is in there, the selector is wrong or something covers it.
3. **`maestro.log`.** Which element each tap chose, and where. Check it tapped the one you meant.
4. **Device log.** Crashes, and the system closing processes when memory runs low.

| What you see | Look at |
| --- | --- |
| Screen didn't change after a tap | Something covering the button, a disabled button, or a lost tap |
| The right screen, but the text isn't found | Whole-string matching, a special character, or a curly quote (’ not ') |
| Typed text ended up in another field | The next field was behind the keyboard, so the tap hit a key |
| The first flow fails and the rest pass | Cold start. Warm the app up once before the suite |
| Passes alone, fails in the suite | State left by another flow |
| Fails only in CI | Screen size, animations, or a build that isn't the one you tested |
