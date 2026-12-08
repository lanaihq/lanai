# @lanai/florida-rules

What a Florida home really costs, with the law behind every number. This package is the engine and the rule files of
the [Lanai calculator](https://lanai.homes), the same files the site runs, behind three calls. No runtime dependencies.

```js
const {
  estimate,
  rules,
  explain,
  inputSchema,
} = require("@lanai/florida-rules");

const inputs = {
  price: 650000,
  down: 20,
  downIsPercent: true,
  rate: 6.75,
  term: 30,
  county: "miami-dade",
  closingDate: "2026-12-15",
};
const e = await estimate(inputs); // { closingDate, asOf, note, lines: [{ key, label, amount, citation, url, verifiedOn }], sources }
const inForce = await rules({ date: "2027-01-01" }); // the Law versions in force that day
const why = await explain("deedDocStamps", inputs); // plain answers and the Citation for one Cost line
```

- Every Cost line carries its `citation` (statute, rule or ordinance), the official `url` and `verifiedOn`, the date the
  law text was last checked. Lines no law sets (your own inputs, the amortization, the sums) say so in `citation`.
- `inputSchema` is the JSON Schema the inputs are validated against; invalid inputs throw a `TypeError`.
- Estimates only: verify with your closing agent before you rely on any number.

## Versions

The minor version moves on any rule change, the patch on code-only fixes. `rules({ date })` and `estimate(inputs,
{ date })` answer for any closing date the rule files cover.

## License

Source-available under the repository's [LICENSE](https://github.com/lanaihq/lanai/blob/main/LICENSE): free for
individuals and for evaluation, business use under a signed agreement.

The license and its business-use clause are **Needs professional sign-off**
([register row 10](https://github.com/lanaihq/lanai/blob/main/docs/legal/sign-offs.md)).
