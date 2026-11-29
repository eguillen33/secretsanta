# Cervantes Christmas Secret Santa

A Secret Santa organizer for the Cervantes family Christmas gift exchange. It runs entirely in the browser.

🎄 **Live:** [eguillen33.github.io/secretsanta](https://eguillen33.github.io/secretsanta/)

## Features

- **Groups:** people in the same group (like a family) never draw each other.
- **Rules:**
  - **Prevent** keeps two people apart. It works both ways.
  - **Force** makes one person give to another.
- **Text view:** edit everyone on one screen, one person per line.
- **Shareable result links:** each link shows only that person's match. The match is encrypted in the link.
- **CSV export:** lists each giver, their receiver and their result link, for mail merge. The file is a standard CSV with a UTF-8 BOM, so Excel shows accents correctly.
- **Additional Instructions:** text shown on every result page. `http`/`https` URLs in it become clickable.
- **Languages:** English and Latin American Spanish.
- **No backend, no accounts:** the app is a static site, and its data stays in your browser's local storage.

### Text view syntax

| Syntax | Meaning | Example |
|---|---|---|
| `Name` | A participant | `Ana` |
| `(hint)` | A gift hint shown to whoever draws this person | `Ana (likes tea)` |
| `#Group` | Puts the person in a group; the group is created if it doesn't exist | `Ana #García` |
| `!Name` | Prevent: these two never draw each other (both ways) | `Ana !Luis` |
| `=Name` | Force: this person gives to Name | `Ana =Carla` |

Example of a full line: `Ana (likes tea) #García !Luis =Carla`

## How it works

1. Add everyone taking part.
2. Optional: create groups (like families). People in the same group never draw each other.
3. Optional: set rules with the gear icon. **Prevent** keeps two people apart (both ways). **Force** makes one person give to another.
4. Click **Generate Pairings**, then send each person their own link.
5. Each link reveals only that person's match.

## What's different from upstream

Compared with [arcanis/secretsanta](https://github.com/arcanis/secretsanta):

| Area | Upstream | This fork |
|---|---|---|
| Groups | None | Predefined groups; members never draw each other |
| Prevent rules | One-way | Both ways |
| Validation | Basic rule errors | Also explains group and Prevent/Force conflicts before generating |
| Languages | English, French | English, Latin American Spanish |
| Result links on GitHub Pages | Opening a link directly gives a 404 | Work, thanks to a `404.html` fallback |
| Copy button | Can fail silently | Falls back to other copy methods, then shows the link to copy by hand |
| CSV export | Tab-separated, no links | Comma-separated with a BOM, includes result links |
| Additional Instructions | Plain text | URLs are clickable |
| Branding | Generic | Cervantes Christmas, plus a "How it works" section |
| Tests | Unit tests, not run in CI | More unit tests, Playwright e2e tests, and a Tests workflow with required checks |

## Development

**Requirements:** Node 22 and Yarn 4. Yarn comes through Corepack (`corepack enable`).

| Task | Command |
|---|---|
| Install | `yarn` |
| Dev server | `yarn vite` |
| Unit tests (Vitest) | `yarn test` |
| e2e tests (Playwright) | `yarn test:e2e` |
| Production build | `yarn vite build` |

- Before the first e2e run, install the browser with `yarn playwright install chromium`.
- The e2e tests build the app and serve it with `e2e/github-pages-server.mjs`, which behaves like GitHub Pages: no SPA rewrite, and unknown paths get `404.html`.

## Deployment

- **GitHub Pages via GitHub Actions:** `.github/workflows/deploy.yml` runs on every push to `main`. It builds and tests the site in one job, then deploys it in a second job.
- **Result links:** GitHub Pages has no SPA rewrite, so the build also writes `404.html` as a copy of `index.html`. A direct link like `/secretsanta/pairing?...` then still loads the app. The HTTP status is 404, but browsers show the page normally.
- **Tests workflow:** `.github/workflows/tests.yml` runs `unit` (type check and Vitest) and `e2e` (Playwright) on every branch push, and on pull requests from forks.
- **Branch protection:**
  - `main` only accepts pull requests, merged by squash.
  - The `unit` and `e2e` checks must pass, and the branch must be up to date with `main`.

## Credits

Based on [Secret Santa](https://github.com/arcanis/secretsanta) by Maël Nison. The original is live at [mael.dev/secretsanta](https://mael.dev/secretsanta/).

## License (MIT)

> **Copyright © 2015 Maël Nison**
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
