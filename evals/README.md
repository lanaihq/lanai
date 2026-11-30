# Evals

Checks on whether an agent follows this repo's rules, as opposed to tests of the code. Each eval is
a case file (`*.eval.json`) with a prompt and the assertions a good answer meets. `evals/run.mjs`
validates the case files; scoring a model's answers against them is added with the engine (intent 02).
