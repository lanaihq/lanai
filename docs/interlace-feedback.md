# Interlace feedback

What Lanai needed from Interlace UI and did not find, found while building the Florida calculator on it (intent 07).
Lanai has no build step, so it links plain CSS and cannot use the React components.

| #   | Gap                                                                                                                                                                                                                                               | Upstream                                                                                                      | State                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | Font stacks (`--font-sans`, `--font-mono`) are declared only inside Tailwind `@theme` (`page/fonts.css`), so `--font-body` is invalid on a plain page and the body fell back to Times.                                                            | `plain.css`, [interlace#342](https://github.com/ofri-peretz/interlace/pull/342)                               | PR open, auto-merge on. Lanai vendors it from the branch (`AHEAD` in `interlace-vendored`). |
| 2   | The type scale, radii, control size and easing (`--text-*`, `--radius-md`, `--spacing-control`, `--ease-move`, `--tracking-*`) sit in `@theme` blocks too, so they do not exist as custom properties without Tailwind.                            | same PR: copied into `.interlace-plain`, held equal to `structure/` by `plain-tokens-lock.test.ts`            | same                                                                                        |
| 3   | No styles for plain HTML elements: Tailwind-free pages get the browser's default fields, buttons, fieldsets and tables, and no `box-sizing` reset. Interlace ships these only as React components.                                                | same PR: opt-in `class="interlace-plain"` covers fields, buttons, fieldsets, tables, headings, `data-callout` | same                                                                                        |
| 4   | Dark mode follows the `.dark` class or `data-scheme`, never `prefers-color-scheme`, so a static page stays light for a dark-mode visitor. Lanai sets `data-scheme` from `matchMedia` in `scheme.js`.                                              | none yet                                                                                                      | Open. A CSS-only fix would duplicate the whole dark brand block; needs an Interlace intent. |
| 5   | `plain.css` had to be added to the registry `leaves` list, and the registry rebuilds generated output in CI only; a consumer outside the registry has no documented path to take one page file. Lanai copies files and checks them byte for byte. | none                                                                                                          | Note only. A published `@interlace/ui` would remove it (out of scope for Lanai).            |

## Lanai-only styles

`apps/florida-calculator/app.css` holds what is specific to the calculator (two-column grid, the stacked cost bar, report
lines). It declares no colour: every value is an Interlace token. The cost and equity bar segments use `--warning` and
`--success`, which replace the old ad-hoc amber and teal, so no new hue enters the brand.

## Serving

The pages link `../../vendor/interlace/...`, so the deployed site must serve the repository root (or copy `vendor/`
next to the app).
