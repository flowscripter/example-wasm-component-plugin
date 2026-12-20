# 0001: Exclude the wasm-bindgen Glue From Coverage

- **Status:** Proposed
- **Date:** 2026-11-29

## Context

The in-house coverage gate ([flowscripter/.github#81](https://github.com/flowscripter/.github/issues/81)) requires 80% total line coverage by default, and this template must meet it without lowering the threshold, because every repo made from it inherits its settings. On `main` the merged figure was 66% (66 of 100 lines). Most of the uncovered lines are in `pkg/flowscripter_template_bun_wasm_rust_library.js`, the JavaScript glue that wasm-pack generates: fallbacks for `fetch` responses, streaming instantiation, `initSync` and deprecated argument forms. That code belongs to wasm-bindgen, changes with each wasm-bindgen release, and keeps module-level state, so the other paths can only be reached by reloading the module once per path. Tests for it would test wasm-bindgen, not this repo.

## Decision

`bunfig.toml` sets `coveragePathIgnorePatterns = ["pkg/**"]`, so Bun's coverage report covers only the TypeScript in `src/` and the Rust report covers the Rust in `src/` and `tests/`. The Bun tests check what `world()` logs, including a second call after the WASM module is initialised.

## Consequences

The total measures code the repo owns: 94.4% (17 of 18 lines) at the time of writing, with the org default thresholds kept. Repos made from the template inherit the exclusion, so their generated glue never counts against them. A bug in the glue is not caught by coverage, but it would still show up as a failing test of the wrapper.
