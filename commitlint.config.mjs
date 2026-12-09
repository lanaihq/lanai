/**
 * Commitlint config: conventional commits. Self-contained (no `extends`), so it loads with no
 * extra package. Scope is optional; when given it must be one of the scopes below (01-09 are the .sdlc intent
 * stages). The
 * `Verified-by:` trailer is enforced by the provedone station, not here.
 */
export default {
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "docs",
        "style",
        "refactor",
        "perf",
        "test",
        "build",
        "ci",
        "chore",
        "revert",
        "sdlc",
      ],
    ],
    "type-empty": [2, "never"],
    "scope-enum": [
      2,
      "always",
      [
        "site",
        "calculator",
        "engine",
        "legal",
        "sdlc",
        "ci",
        "deps",
        "docs",
        "workspace",
        "accounts",
        "01",
        "02",
        "03",
        "04",
        "05",
        "06",
        "07",
        "08",
        "09",
      ],
    ],
    "scope-empty": [0],
    "subject-empty": [2, "never"],
    "subject-full-stop": [2, "never", "."],
    "subject-case": [2, "never", ["upper-case", "pascal-case"]],
    "header-max-length": [2, "always", 100],
  },
};
