# 0002: Entries Carry a Fixed Data Model Handle

- **Status:** Proposed
- **Date:** 2026-12-24

## Context

plugin-api 3.0.0 replaced `DataEntry.model` with `modelHandle: string`, resolved with `Registry.getDataModel(handle)`, so entries stay structured-cloneable across a Worker or process boundary (flowscripter/plugin-api#59). This plugin has one `FLOWSCRIPTER_DATASTORE` extension and no data model extension, so the runtime never registers its data model and assigns it no handle.

## Decision

`src/lib.ts` exports `CHECKSUM_MODEL_HANDLE`, the fixed string `@flowscripter/example-wasm-component-plugin#checksumModel`, and every entry carries it as `modelHandle`. `checksumModel` stays exported, and a host that resolves entry models registers it under that handle with `runtime.registerComponent(CHECKSUM_MODEL_HANDLE, checksumModel, "dataModel")`. The plugin doesn't add a data model extension: that would change the datastore's runtime handle from the plugin ID to `<pluginId>#datastore`, and `DataModel` has no members yet (flowscripter/runtime#10).

## Consequences

Entries are plain values and their model is resolvable once the host registers it. A host that doesn't register the model gets `undefined` from `getDataModel`. If the plugin later declares a data model extension, the handle the runtime assigns replaces this constant.
