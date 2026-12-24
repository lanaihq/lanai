#!/bin/sh
# oxmutate's per-mutant test command (oxmutate.config.json). It runs in a sandbox copy that has no
# .git, and check-practices lists the tracked files through git, so the sandbox gets its own index.
set -eu
# pre-push exports GIT_DIR; a git command here must find the sandbox's repository, not the real one.
for name in $(env | sed -n 's/^\(GIT_[A-Z_]*\)=.*/\1/p'); do unset "$name"; done
[ -d .git ] || { git init -q && git add -A; }
# Each mutant runs only the test files that name its module or a module importing it; the whole
# suite (15 s) per mutant does not fit the pre-push timeout. A test left out can only turn a kill
# into a survivor, never the reverse, so a wrong pick fails the run instead of passing it.
id="${__OXMUTATE_ACTIVE_MUTANT__:-}"
src=""
# The armed header names the active id in every mutated file; only the mutant's own file names it twice.
[ -z "$id" ] || for f in scripts/*.ts; do [ "$(grep -o "\"$id\"" "$f" | wc -l)" -gt 1 ] && src="$f" && break; done
[ -n "$src" ] || exec npx tsx --test 'scripts/*.test.ts' 'test/*.test.ts'
b=$(basename "$src" .ts)
names="$b $(grep -l -E "[./]$b(\.ts)?['\"]" scripts/*.ts | grep -v '\.test\.ts$' | xargs -n1 basename | sed 's/\.ts$//' | tr '\n' ' ')"
tests=$(for n in $names; do grep -l -w -- "$n" scripts/*.test.ts test/*.test.ts; done | sort -u)
[ -n "$tests" ] || exec npx tsx --test 'scripts/*.test.ts' 'test/*.test.ts'
# shellcheck disable=SC2086
exec npx tsx --test $tests
