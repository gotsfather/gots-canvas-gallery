<!--
Title: "Add <Name> v1.0.0" for a new canvas, "Update <Name> to v1.1.0" for a change.
One canvas per pull request. Leave index.json alone: a job writes it after the merge.
-->

## What it is

<!-- One or two sentences: who it's for and what they do with it. For an update, what changed and why. -->

- **Slug, version, category:**
- **Main screens:**
- **Widgets:** <!-- sizes, or none -->

## Data

<!-- Where its readings or entries come from (typed in, a file, the bot), what it reads from the host, and what stays on the device. -->

## Updating

<!-- Updates only; delete for a new canvas. An update keeps people's data: how does the old data open in this version, and what does Undo bring back? -->

## Screenshots

<!-- With made-up data only. The ones in screens/ are what the Marketplace shows; add wide ones here. -->

|       | Light | Dark |
| ----- | ----- | ---- |
| Phone |       |      |
| Wide  |       |      |

## Checks

- [ ] `node scripts/check.mjs --base origin/main` passes
- [ ] Imported into Gots, and it opens empty with a clear first step
- [ ] Looked at in light and dark, at 390, 768 and 1280px
- [ ] Every widget size looked at in light and dark, or it has no widget
- [ ] `screens/` holds one to four phone screenshots, light and dark
- [ ] No personal data, keys or private notes in the page, its memory or its tests
- [ ] Artwork, icons and names are original or properly licensed

## Not tested

<!-- Say it plainly: a real phone, a real host, a real account. "Nothing left out" is fine if it's true. -->
