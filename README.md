# example-wasm-component-plugin

[![version](https://raw.githubusercontent.com/flowscripter/example-wasm-component-plugin/badges/version.svg)](https://github.com/flowscripter/example-wasm-component-plugin/releases)
[![build](https://github.com/flowscripter/example-wasm-component-plugin/actions/workflows/release-bun-wasm-rust-library.yml/badge.svg?branch=main)](https://github.com/flowscripter/example-wasm-component-plugin/actions/workflows/release-bun-wasm-rust-library.yml?query=branch%3Amain+is%3Asuccess)
[![coverage](https://raw.githubusercontent.com/flowscripter/example-wasm-component-plugin/badges/coverage.svg)](https://github.com/flowscripter/example-wasm-component-plugin/blob/badges/coverage.md)
[![docs](https://raw.githubusercontent.com/flowscripter/example-wasm-component-plugin/badges/docs.svg)](https://flowscripter.github.io/example-wasm-component-plugin/index.html)
[![license](https://raw.githubusercontent.com/flowscripter/example-wasm-component-plugin/badges/license.svg)](https://github.com/flowscripter/example-wasm-component-plugin/blob/main/LICENSE)

> Example Flowscripter component plugin whose datastore state lives in Rust compiled to WASM

## Bun Module Usage

Add the module and the plugin API it shares with its host:

`bun add @flowscripter/example-wasm-component-plugin @flowscripter/plugin-api`

The default export is a plugin with one [`FLOWSCRIPTER_DATASTORE`](https://flowscripter.github.io/plugin-api/variables/FLOWSCRIPTER_DATASTORE.html) extension. Its factory creates a checksum datastore, which a host registers with the runtime:

```typescript
import { createRuntime } from "@flowscripter/runtime";
import type { DatastoreExtensionDescriptor } from "@flowscripter/plugin-api";
import plugin, {
  CHECKSUM_MODEL_HANDLE,
  checksumModel,
} from "@flowscripter/example-wasm-component-plugin";

const runtime = createRuntime({
  config: { components: { checksums: { seed: { check: "123456789" } } } },
});
const descriptor = plugin.extensionDescriptors[0] as DatastoreExtensionDescriptor;
const factory = await descriptor.factory.create();
const datastore = await factory.create(
  runtime.context,
  runtime.getComponentConfig("checksums") ?? factory.defaultConfig,
);
runtime.registerComponent("checksums", datastore, "datastore");
runtime.registerComponent(CHECKSUM_MODEL_HANDLE, checksumModel, "dataModel");

for await (const entry of datastore.getAllDataEntries()) {
  console.info(entry); // { modelHandle: CHECKSUM_MODEL_HANDLE, name: "check", crc32: 3421780262 }
  await runtime.context.registry.getDataModel(entry.modelHandle); // checksumModel
}

await runtime.dispose(); // frees the WASM state
```

Entries are plain, structured-cloneable values. Each carries `modelHandle`, the handle of its data model, rather than the model itself, so a host that wants to resolve it registers [`checksumModel`](https://flowscripter.github.io/example-wasm-component-plugin/variables/checksumModel.html) under [`CHECKSUM_MODEL_HANDLE`](https://flowscripter.github.io/example-wasm-component-plugin/variables/CHECKSUM_MODEL_HANDLE.html) as above.

A host that loads plugins with dynamic-plugin-framework finds the same plugin through the `flowscripter-plugin` key in `package.json`.

## Development

Install [wasm-pack](https://rustwasm.github.io/wasm-pack/):

`cargo install wasm-pack`

Install dependencies:

`bun install`

Build WASM, JS, types and the browser bundle (`dist/` for Node.js, TypeScript and browser consumers; Bun uses raw source directly):

`bun run build`

Test (the Bun tests need `pkg/` from the build):

`cargo test && bun test`

Test with coverage (CI merges the Rust and Bun line coverage and requires at least 80% in total and on the lines a PR adds; `bunfig.toml` leaves the wasm-bindgen glue in `pkg/` and the built `dist/` out of the Bun report):

`bun test --coverage`

Format:

`bunx oxfmt`

Lint:

`cargo fmt && bunx oxlint index.ts src/ tests/`

Generate HTML API documentation:

`bunx typedoc index.ts`

## Documentation

### Overview

The plugin is the example of a component plugin with native state for browser and Bun hosts:

- `src/lib.rs` holds `ChecksumStore`, a list of names and their CRC-32 checksums in WASM linear memory, exported with wasm-bindgen.
- `src/lib.ts` wraps it in a [`Datastore`](https://flowscripter.github.io/plugin-api/interfaces/Datastore.html) component. The component's config is `{ seed: { <name>: <text> } }`, and each entry is the CRC-32 of the text's UTF-8 bytes. A config of any other shape is rejected with a [`ComponentConfigError`](https://flowscripter.github.io/plugin-api/classes/ComponentConfigError.html) naming the `seed` field. `add(name, bytes)` stores and returns the checksum of more bytes. Entries carry `modelHandle: CHECKSUM_MODEL_HANDLE` ([ADR 0002](design/adr/0002-entry-model-handle.md)).
- `index.ts` default-exports the plugin, built with [`createComponentPlugin`](https://flowscripter.github.io/plugin-api/functions/createComponentPlugin.html). It declares `sharedModules: { "@flowscripter/plugin-api": "^3.0.0" }`, the same range as its `peerDependencies` and its `pluginData.pluginApiVersion`, so a host checks its plugin-api version before using it.

### Browser Bundle

`bun run build` writes `dist/browser/`, which the npm package includes:

- `index.js`, the plugin bundled for browsers with `@flowscripter/plugin-api` left as a bare import.
- `flowscripter_example_wasm_component_plugin_bg-<hash>.wasm`, the compiled Rust, beside the bundle.

A browser host serves both files from the same directory and loads `index.js` by URL, for example through dynamic-plugin-framework's `HttpManifestPluginRepository`. The host must:

- Map `@flowscripter/plugin-api` in its import map to the same module its own code imports, and declare that module's version with `describeSharedModules`.
- Serve the `.wasm` with `Content-Type: application/wasm`, and with CORS headers when it is on a different origin from the page.
- Allow `'wasm-unsafe-eval'` in its Content Security Policy's `script-src`, or the browser refuses to compile the module and the factory's `create()` rejects.

### WASM Loading

`src/lib.ts` imports the `.wasm` file, which Bun's file loader turns into a path, then passes `new URL(wasmPath, import.meta.url)` to wasm-bindgen's `init({ module_or_path })` on the first `create()`. `init()` fetches the URL and hands the response to `WebAssembly.instantiateStreaming`, which compiles the module while the bytes download. Under Bun the URL is a `file:` URL. In the browser bundle it points beside the bundle. The module is instantiated once and shared by every datastore the factory creates.

### Freeing WASM Memory

wasm-bindgen structs are not freed by garbage collection. The datastore's async `dispose()` calls `ChecksumStore.free()` once, so `runtime.dispose()` frees the WASM state, and any later call on the datastore throws.

### API

Link to auto-generated API docs:

[API Documentation](https://flowscripter.github.io/example-wasm-component-plugin/index.html)

## Design Records

- [Architecture decision records](design/adr/) for decisions specific to this repo
- [Change specs and plans](design/changes/) from the agentic development workflow

## License

MIT © Flowscripter
