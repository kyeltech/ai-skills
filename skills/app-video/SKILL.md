---
name: app-video
description: Make or update a demo, launch or how-it-works video of an app by filming its real screens from a script. Use when someone wants a product video, app tour, feature clip or store preview, or when an existing one no longer matches the app. Works on any codebase that can run in a browser, and has a route for native apps that can't.
---

# App Video

Film the **real app**, from a **script**, one frame at a time. Not mock-ups, and not a screen recording somebody has to perform.

That buys three things: nothing on screen is invented, no frame is ever dropped, and next month's update is a few changed lines and another render.

## Before anything

1. **Look for the last one.** Search the repo and earlier outputs for a video, a config or a script. If one exists, this is an **update**: go to [Updating](#updating-a-video).
2. **Settle four things.** Ask only for what the request and the repo don't answer:
   - **Who watches it,** and what they should do next.
   - **Where it plays.** That fixes the shape: 1080×1920 for phones and stories, 1920×1080 for a site or a talk. Stores have their own rules, so check them that day.
   - **How long.** 60 to 90 seconds for a tour, 15 to 30 for one feature.
   - **Light, dark or both.**
3. **Find out how the app can run in a browser.** [REFERENCE.md](REFERENCE.md#getting-the-app-into-a-browser) has the routes, native apps included.
4. **Check the tools:** Node 20+, `playwright` with its Chromium, `ffmpeg`. If one is missing, **ask before installing it**, and never add it to the app's own dependencies without a yes.

## 1. Write the script first

A table, agreed before any filming:

| Seconds | On screen | Caption |
| --- | --- | --- |
| 0–4 | Opening screen | Meet Billo. Invoices in seconds. |
| 4–12 | New invoice, type an amount, save | Type it. Send it. |

- **One idea per caption.** Up to about eight words, in words the user would say. Say what they get, not what the feature is called.
- **Show it, then move on.** Every caption is proved by what happens under it.
- **Tell it as one person's day,** not as a menu. Each step should leave something the next one uses.
- **The first three seconds** say what it is. The last three say what to do.

## 2. Set the stage

Copy nothing into the app. Work in a scratch folder, or wherever the repo already keeps such things.

- **Sample data, never a real person's.** Look for real names, emails, weights, addresses and keys in fixtures as well as in databases, and swap them at build time.
- **Seed what the story needs:** a week of history, yesterday's order. Fake only what comes from outside (the network, a camera), and put believable data in it.
- **Fix the date** with `now`, so greetings, charts and "yesterday" come out the same every time.
- **Say what is staged.** Keep a short list of it for the user.

## 3. Walk it

`scripts/film.mjs` films a config file. `size`, `view` (the app's own width and height), `colours`, `end` and the script are all in there; the full list is in [REFERENCE.md](REFERENCE.md#the-config).

```js
export default {
  dir: 'dist',                       // a built app, or url: 'http://localhost:3000'
  size: [1080, 1920], view: [393, 852],
  now: '2026-03-02T12:40:00Z',
  colours: {background: '#172820', text: '#fff'},
  end: {logo: 'logo.png', title: 'Billo', line: 'Free to try.'},
  async script({caption, tap, type, wait, zoom, scroll, scheme, endCard, mark}) {
    caption('Meet Billo. Invoices in seconds.');
    await wait(3);
    caption('Type it. Send it.');
    await tap('New invoice');
    await tap({label: 'Amount'});
    await type('120');
    await tap('Send');
    await wait(2);
    await endCard();
  },
};
```

```bash
node <this skill>/scripts/film.mjs video.config.mjs --stills 24 out/stills
```

That saves about one picture a second and takes a fraction of a render. **Look at them**, side by side and then a few at full size: the busiest screen, every caption that wraps, every zoom, both colour schemes.

`tap` refuses anything covered or off screen, because nobody could tap it. If it stops, scroll there first. **Don't force it: it may have found a real bug.** A video walk goes places tests don't, so list every oddity you see in the app and tell the user. Don't film round one quietly.

## 4. Render once

```bash
node <this skill>/scripts/film.mjs video.config.mjs --out out/raw.mp4
node <this skill>/scripts/sound.mjs out/raw.mp4 out/final.mp4
```

The render is the slow part, often a few times the length of the film. Do it once, when the stills are right. Sound goes on afterwards without touching the picture. It is worked out from scratch, so there is no music to license; `--no-music` leaves only the taps.

## 5. Check the finished file

Not the stills: the file you're about to hand over.

- Pull about twelve frames from it, look at each, and **read every caption**.
- Compare its length with the script, and check it has both picture and sound.
- **Is every claim true of the build people can get today?** "Free", "no ads", "on Android". Cut what isn't.
- No personal data, no other company's logo you'd need permission for, no debug banner.
- Nothing that isn't in the app. A feature still being built is left out, not mocked up.

If you can't hear it, say so and ask the user to listen once.

## Updating a video

1. **List what changed** in the app since it was made. Read the diff, not memory: the date or commit of the last one, against now.
2. **Watch the old one** as a sheet of stills and mark each scene **keep**, **out of date** or **missing**. A renamed button or a new opening counts as out of date.
3. Rebuild the app, run the old script with `--stills`, and mend where it stops. Those stops are the changes you missed.
4. Add the new scenes where they belong in the story, not at the end. Trim an old one for each, so it doesn't grow every time.
5. Render under a **new name** and keep the old file until the user is happy.

## Hand over

The video, its length and what's new in it, in a line or two. Then: what was sample data, what you couldn't check, and any faults you saw in the app. **Keep the config and the script**, and say where they are, because they are how the next one gets made.
