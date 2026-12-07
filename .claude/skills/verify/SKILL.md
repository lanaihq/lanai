---
name: verify
description: Boot this repo's app or CLI, drive the change the way a user would, and check what it shows. Use before every commit that changes behaviour, and as the smoke test after a fix.
---

# Verify a change by running it

Tests say the parts work; this skill says the feature works. Run it before committing a change that
a user could notice, and paste what you saw (the command and its output, or the screenshot) into
the commit's `Verified-by:` receipt or the PR's "How this was checked".

## Boot

Both sites are static files with no build step. Serve the one you changed:

```bash
npx --yes serve apps/florida-calculator -l 4173   # the calculator
npx --yes serve apps/site -l 4174                 # the lanai.homes landing page
```

The committed `apps/florida-calculator/config.js` is an empty stub, so the calculator shows only the
free teaser. To drive sign-in and the full report, run `node scripts/write-config.mjs` with
`SUPABASE_URL` and `SUPABASE_ANON_KEY` set; without them it writes an empty config and the
calculator stays on the teaser.

## Drive and inspect

Open the URL in the built-in browser (`preview_start` with the URL), fill the form as a buyer
would, and read the page back with `get_page_text`. Check the console with
`read_console_messages`: no errors. For the static checks, run the npm script in the map and read
its exit code.

## Feature map

The features a user sees, each with where to reach it and what "working" looks like. A change
re-runs the rows it touches; a release runs them all.

| Feature       | Reach it by                                 | Working means                                                 |
| ------------- | ------------------------------------------- | ------------------------------------------------------------- |
| Cost estimate | calculator `/`: price, ZIP, down payment    | each line shows a figure and a cited, dated source            |
| Explanations  | calculator: open a line's explanation       | the text names the statute or rule and links it               |
| Report gate   | calculator: "Full report"                   | sign-in and Terms acceptance come before the report           |
| Legal pages   | `/terms/`, `/privacy/` on both sites        | current version and date shown; `npm run check:legal` exits 0 |
| Landing page  | site `/`                                    | links to the calculator; `npm run check:site` exits 0         |
| Law sync      | `npm run check:law-sync`                    | exits 0; no rule past its review date                         |
| Live domains  | `npm run check:live` (after DNS is pointed) | lanai.homes and calculator.florida.lanai.homes answer 200     |

## When it fails

Fix the code, not this skill. If the skill itself is wrong (a step that no longer boots), fix the
skill in its own commit and say so. After three failed rounds, stop and show the person the output.
