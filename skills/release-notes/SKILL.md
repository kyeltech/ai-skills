---
name: release-notes
description: Write release notes that users understand, checked against the diff and put everywhere this project shows them. Use when shipping a build or version, when asked for a changelog, "what's new", store or TestFlight text, or when checking whether existing notes match what is really going out. Works on any codebase, app, site or library.
---

# Release Notes

A note is right when **everything in it is true of the build going out**, and nothing a user would trip over is missing. Commit messages won't tell you that. The diff will.

**The repo overrides.** Find how it does this already and match its shape, tone and length.

## 1. Find where notes live

There is often more than one place, and forgetting one is the usual mistake. Look for:

- **Inside the product:** a what's-new sheet, a list of releases in the code, a banner.
- **In the repo:** `CHANGELOG.md`, release files, a changesets folder.
- **Outside it:** store text, TestFlight, GitHub releases, an email. You can write these; the user usually posts them.

Say which you found. If there are none, ask where users would look before inventing one.

**Two readers, two notes.** Users read what they can do now. Testers also need what to try, and what to watch for. Don't give either the other's.

## 2. Find what really changed

1. **Fix the starting point:** the last build **people actually have**. Not the last commit, the last merge or the last version number typed in. If a tag doesn't settle it, ask.
2. Run `sh <this skill>/scripts/since.sh <that commit>`. It lists the commits, the files a user could notice, and work **not** in this release.
3. **Read those diffs.** A tidy message can hide a change people will feel, and a big one can change nothing.
4. **Look for work you didn't do.** Other people and other sessions commit too. Go through every commit in the range, not the ones you remember, and ask about anything on another branch that sounds like it should be in.

## 3. Decide what's worth saying

| Change | In the notes? |
| --- | --- |
| Something new they can do | Yes, first |
| Something that moved, was renamed or now works differently | Yes, even if small. They will look for it |
| A fault they could have met | Yes, as what happens now |
| **A fault that was never in a released build** | **No.** It was made and mended since the last one, and nobody saw it |
| Something removed, or that needs action from them | Yes, near the top, with what to do |
| Tests, refactoring, CI, dependencies | No, unless it's a library whose users care |
| A security fix | Say it's fixed and to update. Ask before giving details |
| Behind a flag, half built, or not on this platform | No, or say where it does work |

For each fault, check it was in the last release: look at the code **at the starting point**, not just at the fix.

Nothing left? Then say there's nothing for users and let the user choose. Don't fill the space with "bug fixes and improvements".

## 4. Write it

- **Say what they can do, in their words.** "Copy yesterday's meals in one tap", not "Added CopyDay flow".
- **For a fix, name what they saw.** "The Save button no longer hides behind the keyboard", not "Fixed layout issue".
- **Most useful first,** because many people read one line. Join small related things.
- **Use the exact names on screen.** Open the code and check each one.
- **No** ticket numbers, branch names, file names, or names of people who reported things, unless they've agreed.
- **No promises** about what's next.
- Fit the place. Check the limit before you write to it, as these move:

| Place | Limit |
| --- | --- |
| App Store, What's New | 4,000 characters |
| Google Play, release notes | 500 characters for each language. Write this one first and the rest are easy |
| TestFlight, What to Test | Under about 1,000. Longer ones have been reported not to show |
| In the app | Whatever fits its own sheet. Look at the longest line on the smallest screen, in large text |

## 5. Prove every line

Go back through the draft and point at the code for each claim. Then:

- Does it work **on every platform this goes to?** If not, say which.
- Is it reachable, or behind a flag, a paywall or a sign-in?
- Would somebody who follows the line find it, word for word?

**Cut or reword any line you can't prove,** and tell the user which.

## 6. Put it in, and make sure it shows

- **Version, build number and date match** the thing being shipped, everywhere they're written. Look for a second copy, such as native project files.
- **If the product shows its own notes, test who sees them.** Someone updating from the last release, someone who skipped a few, someone who **joined on a build with no notes**, and someone brand new, who usually shouldn't see any. Follow the code for each and add tests at the lowest level that covers them.
- Run the project's checks.
- Don't commit, tag, publish or submit unless asked.

## Hand over

1. The notes for each place, ready to paste, with a character count where there's a limit.
2. **What you left out and why,** in a line each, so a wrong call is easy to spot.
3. What the user has to do: paste, set a build number, change the date if it doesn't ship today.

## Checking notes somebody else wrote

Same steps, backwards. For each line, find the code. For each change a user could notice, find the line. Report **untrue** first, then **missing**, then **unclear**, each with better words.
