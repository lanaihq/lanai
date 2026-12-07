#!/bin/sh
# oxmutate's per-mutant test command (oxmutate.config.json). It runs in a sandbox copy that has no
# .git, and check-practices lists the tracked files through git, so the sandbox gets its own index.
set -eu
# pre-push exports GIT_DIR; a git command here must find the sandbox's repository, not the real one.
for name in $(env | sed -n 's/^\(GIT_[A-Z_]*\)=.*/\1/p'); do unset "$name"; done
[ -d .git ] || { git init -q && git add -A; }
exec npx tsx --test 'scripts/*.test.ts' 'test/*.test.ts'
