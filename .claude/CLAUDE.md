# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

`@flowscripter/example-wasm-component-plugin` - Example Flowscripter component plugin whose datastore state lives in Rust compiled to WASM. Made from `template-bun-wasm-rust-library` for work package wp3 of flowscripter/dynamic-plugin-framework#160 (spec and plan in that repo's `design/changes/0001-browser-plugin-management/`). Moved to plugin-api 3 and runtime 2 by wp3 of flowscripter/plugin-api#59 (`design/changes/0001-boundary-ready-interfaces/` in plugin-api). `example-host-webapp` serves its `dist/browser/` output (wp4).

## Commands

```bash
# Install dependencies
bun install

# Build WASM, dist/ types and JS, and dist/browser (requires wasm-pack: cargo install wasm-pack)
bun run build

# Rebuild only the browser bundle
bun run build:browser

# Test (Bun tests need pkg/ from the build)
cargo test && bun test

# Test with coverage
bun test --coverage

# Format
bunx oxfmt

# Lint
cargo fmt && cargo clippy && bunx oxlint index.ts src/ tests/

# Typecheck
bunx tsc --noEmit -p tsconfig.json

# Generate API documentation
bunx typedoc index.ts
```

## Architecture

- `src/lib.rs` -- `crc32()` and the wasm-bindgen struct `ChecksumStore` (names and CRC-32 values in WASM memory)
- `src/lib.ts` -- `checksumDatastoreFactory`, a plugin-api `ComponentFactory` for a `ChecksumDatastore`. Config `{ seed: Record<string, string> }`, else `ComponentConfigError` with `field: "seed"`. `create()` calls `init({ module_or_path: new URL(wasmPath, import.meta.url) })` (the template's single loading path, streaming, no `typeof Bun` branch, Windows drive paths turned into `file:///`). Entries carry `modelHandle: CHECKSUM_MODEL_HANDLE` (plugin-api 3 handles, ADR 0002); `checksumModel` is exported for hosts to register under that handle. Async `dispose()` calls `free()` once
- `index.ts` -- default-exports the plugin from `createComponentPlugin` with `datastoreFactory`, `pluginData.pluginApiVersion` and `sharedModules` for `@flowscripter/plugin-api`, all set from `PLUGIN_API_RANGE`; re-exports `src/lib.ts`
- `package.json` -- `peerDependencies` and `flowscripter-plugin.pluginData.pluginApiVersion` hold the same plugin-api range as `PLUGIN_API_RANGE`; `tests/package_json_test.ts` fails if they differ. `plugin-api` and `runtime` are devDependencies for the tests
- `dist/browser/` -- `bun build index.ts --target browser --external @flowscripter/plugin-api`: `index.js` and the hashed `.wasm` side by side, published in `files` via `dist`
- `tests/plugin_test.ts` -- plugin shape, streaming instantiation (must stay before any other `create()`, the module is instantiated once per process), runtime registration and lookup through runtime 2's handle API (`datastoreManager.getAll()`/`get()`, `registry.getDataModel(entry.modelHandle)`), CRC-32 values, `runtime.dispose()` freeing the store, config validation
- `tests/browser_bundle_test.ts` -- runs `bun run build:browser`, checks `dist/browser` has `index.js` and one `.wasm`, the bare plugin-api import and no `Bun.`, then loads the bundle's plugin and checks the `.wasm` is streamed from beside it
- `tests/integration_test.rs` -- Rust tests for `ChecksumStore`
- `bunfig.toml` -- coverage ignores `pkg/` (ADR 0001) and `dist/`

## Coverage

CI (shared `check-bun-wasm-rust-source` action in `flowscripter/.github`) merges grcov's Rust lcov and Bun's `coverage/lcov.info` with the org default thresholds: 80% total and 80% patch.

## Browser Use

A host serves `dist/browser/index.js` and the `.wasm` from one directory (`application/wasm`, CORS when cross-origin), maps `@flowscripter/plugin-api` in its import map, and allows `'wasm-unsafe-eval'` in its CSP. See the README's "Browser Bundle".
