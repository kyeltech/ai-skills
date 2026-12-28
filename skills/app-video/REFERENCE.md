# App Video Reference

## Getting the app into a browser

| The app | Route |
| --- | --- |
| Web app, any framework | Build it and give `dir`, or run it and give `url` |
| React Native, Expo | Bundle it for the web with `react-native-web` (below) |
| Flutter | `flutter build web`. It draws to a canvas, so `tap('Save')` can't read the words. Turn its semantics on, or use `{css}` and `app` |
| Native Swift or Kotlin | Can't. Record a simulator or emulator (below) |

If `url` stays blank, the site probably refuses to sit inside a frame (`X-Frame-Options` or `frame-ancestors`). Film a local build. Don't weaken the real site's headers.

### React Native

Build in a scratch folder, not in the app. Point a bundler such as esbuild at the app's own `App`, resolve `.web.*` files first, and alias what has no browser version:

- `react-native` → a file that re-exports `react-native-web`, and fills any gap the app falls into.
- Storage → a `Map`, seeded with the story's history.
- Camera, OCR, sensors → a picture and a switch the script flips: `await app.evaluate(() => { window.__inFrame = true; })`.
- The native stack navigator → the JavaScript one, with the platform's own transitions, or screens won't slide.
- Safe area → the insets of the phone being drawn.

Traps met so far:

- **Fonts** need an `@font-face` for each family name the app uses, or it falls back without a word.
- **Text fields** have a default width in a browser. `input{field-sizing:content;min-width:0}` puts an amount back where the phone has it.
- **Focusing a field can shove the page sideways.** Reset `scrollLeft` on scroll.
- **No on-screen keyboard appears.** Typing still reads well, but say so. Don't draw a fake one.
- It is the app's own code, but **not the phone's drawing of it**. It proves nothing about the native build, so never call it a test.

### Recording a native app

Drive it with an end-to-end tool such as Maestro so every take is the same, and record the screen:

```bash
xcrun simctl io booted recordVideo --codec=h264 take.mp4        # iOS simulator; Ctrl-C ends it
adb shell screenrecord /sdcard/take.mp4 && adb pull /sdcard/take.mp4   # Android; three minutes at most
```

Turn on a clean status bar first (`xcrun simctl status_bar booted override`, or Android's demo mode). Then `ffmpeg` for the background and captions. Expect to retake: these run in real time, so a slow machine shows.

## The config

| Key | What it is | If left out |
| --- | --- | --- |
| `dir` or `url` | A folder with a built app, beside the config, or an address already running | one is required |
| `path` | Where in `dir` to open | `/` |
| `size` | The video, in pixels. Even numbers | `[1080, 1920]` |
| `view` | The app's own window | `[393, 852]` |
| `frame` | `phone` or `plain` | `phone` when `view` is under 600 wide |
| `statusBar`, `clock` | The time drawn at the top of a phone | on, `12:40` |
| `now`, `timezone`, `locale` | What the app thinks they are | 5 Jan 2026, London, British |
| `scheme` | `light` or `dark` | `light` |
| `colours` | `{background, text}` of the stage | dark green, white |
| `font` | A CSS font for captions, installed on this machine | the system's |
| `end` | `{logo, title, line}` | an empty card |
| `before` | Code run in the page first, such as a stand-in `fetch` | nothing |

## What a script can say

| Call | Does |
| --- | --- |
| `caption('...')` | Changes the words. `\n` chooses where they break |
| `await wait(1.5)` | Films for that long |
| `await tap('Save')` | Taps exact words. Or `{label}`, `{role, name}`, `{css}`. Takes the topmost match |
| `await type('45')` | Types into the field just tapped, replacing what's there |
| `await scroll(300)` | Scrolls the app by that many of its own pixels |
| `zoom(1.3, x, y)` | Closes in on a point, in the app's pixels. `zoom(1)` goes back. Doesn't wait |
| `await scheme('dark')` | Switches colour scheme |
| `sound('beep')` | A sound here |
| `mark('scan')` | Prints the time, for lining the script up |
| `await endCard()` | Fades to the last card |
| `app`, `page` | Playwright's own frame and page, for anything else |

Timing that reads well: 1 to 1.5 seconds after a tap so the change can land, 2 or more on a screen people should read, and at least 2 for any caption.

## When it goes wrong

- **It stops.** `failed.png` beside the output shows the screen at that moment.
- **Animations don't move.** They run off something other than the page's clock: a video, a CSS animation, a web worker. Swap it, or film that part apart.
- **The app never loads.** Something is waiting on the network. Give it a stand-in in `before`.
- **A blank or half-drawn screen.** Read the `page error` lines first.
- **A new sound, or a shorter end,** never needs another render: `ffmpeg -c:v copy`.
