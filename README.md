# template-bun-wasm-rust-library

[![version](https://raw.githubusercontent.com/flowscripter/template-bun-wasm-rust-library/badges/version.svg)](https://github.com/flowscripter/template-bun-wasm-rust-library/releases)
[![build](https://github.com/flowscripter/template-bun-wasm-rust-library/actions/workflows/release-bun-wasm-rust-library.yml/badge.svg?branch=main)](https://github.com/flowscripter/template-bun-wasm-rust-library/actions/workflows/release-bun-wasm-rust-library.yml?query=branch%3Amain+is%3Asuccess)
[![coverage](https://raw.githubusercontent.com/flowscripter/template-bun-wasm-rust-library/badges/coverage.svg)](https://github.com/flowscripter/template-bun-wasm-rust-library/blob/badges/coverage.md)
[![docs](https://raw.githubusercontent.com/flowscripter/template-bun-wasm-rust-library/badges/docs.svg)](https://flowscripter.github.io/template-bun-wasm-rust-library/index.html)
[![license](https://raw.githubusercontent.com/flowscripter/template-bun-wasm-rust-library/badges/license.svg)](https://github.com/flowscripter/template-bun-wasm-rust-library/blob/main/LICENSE)

> Project template for a Rust library compiled to WASM exposed as a Bun module

## Template Usage

Create a new Bun project using this as a template:

`bun create @flowscripter/template-bun-wasm-rust-library`

## Bun Module Usage

Add the module:

`bun add @flowscripter/template-bun-wasm-rust-library`

Use the module:

```typescript
import { world } from "@flowscripter/template-bun-wasm-rust-library";

world();
```

## Development

Install [wasm-pack](https://rustwasm.github.io/wasm-pack/):

`cargo install wasm-pack`

Install dependencies:

`bun install`

Build WASM/JS/types (produces `dist/` for Node.js and TypeScript consumers; Bun uses raw source directly):

`bun run build`

Build JS/types (produces `dist/` for Node.js and TypeScript consumers; Bun uses raw source directly):

`bun run build`

Test:

`cargo test && bun test`

Test with coverage (CI merges the Rust and Bun line coverage and requires at least 80% in total and on the lines a PR adds; `bunfig.toml` leaves the wasm-bindgen glue in `pkg/` out of the Bun report because it is generated code):

`bun test --coverage`

Format:

`bunx oxfmt`

Lint:

`cargo fmt && bunx oxlint index.ts src/ tests/`

Generate HTML API documentation:

`bunx typedoc index.ts`

## Documentation

### Overview

Sample mermaid diagram to test rendering in markdown:

```mermaid
classDiagram
    Foo <|-- Bar
```

### WASM Loading

`src/lib.ts` imports the `.wasm` file, which Bun's file loader turns into a path, then passes `new URL(wasmPath, import.meta.url)` to wasm-bindgen's `init({ module_or_path })`. On the first `world()` call, `init()` fetches the URL and hands the response to `WebAssembly.instantiateStreaming`, which compiles the module while the bytes download instead of buffering them first. The same code runs under Bun, where the URL is a `file:` URL, and in a browser bundle built with `bun build --target browser`, where the bundler copies the `.wasm` beside the bundle and the URL points next to it. Calling `init()` with no argument does not work in a Bun bundle, because the bundler does not rewrite wasm-bindgen's default `new URL("x_bg.wasm", import.meta.url)` or copy the file.

Serve the `.wasm` beside the bundle with `Content-Type: application/wasm`, and with CORS headers when it is on a different origin from the page. With any other content type `instantiateStreaming` rejects the response, and wasm-bindgen logs a warning and falls back to downloading the whole file before compiling it. A host page with a Content Security Policy must allow `'wasm-unsafe-eval'` in `script-src`, otherwise the browser refuses to compile the module.

### Freeing WASM Memory

wasm-bindgen structs are not freed by garbage collection. A library built from this template that wraps a struct in a component must call the struct's `free()` in the component's `dispose()`, once. The template exports only functions, so it has no struct to free.

### API

Link to auto-generated API docs:

[API Documentation](https://flowscripter.github.io/template-bun-wasm-rust-library/index.html)

## Design Records

- [Architecture decision records](design/adr/) for decisions specific to this repo
- [Change specs and plans](design/changes/) from the agentic development workflow

## License

MIT © Flowscripter
