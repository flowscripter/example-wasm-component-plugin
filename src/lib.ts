// oxlint-disable-next-line typescript/triple-slash-reference -- ambient .wasm module type must ship alongside this file for consumers
/// <reference path="./wasm-module.d.ts" />
import { ComponentConfigError } from "@flowscripter/plugin-api";
import type { ComponentFactory, DataEntry, DataModel, Datastore } from "@flowscripter/plugin-api";
import init, { ChecksumStore } from "../pkg/flowscripter_example_wasm_component_plugin.js";
import wasmPath from "../pkg/flowscripter_example_wasm_component_plugin_bg.wasm";

// Bun's file loader turns the import into an absolute path under the Bun runtime and into a path
// relative to the bundle under `bun build --target browser`, so resolving it against
// import.meta.url gives a file: URL or an http(s): URL beside the bundle, both of which fetch reads.
// init() fetches the URL on first use and hands the Response to WebAssembly.instantiateStreaming.
// On Windows Bun gives a drive path such as D:\x.wasm, which URL would parse as a "d:" scheme.
const wasmUrl = /^[A-Za-z]:[\\/]/.test(wasmPath)
  ? `file:///${wasmPath.replaceAll("\\", "/")}`
  : new URL(wasmPath, import.meta.url);

export interface ChecksumConfig {
  /** Entries added when the datastore is created: entry name to UTF-8 text. */
  readonly seed: Readonly<Record<string, string>>;
}

export interface ChecksumEntry extends DataEntry {
  readonly name: string;
  /** Unsigned CRC-32 of the entry's bytes. */
  readonly crc32: number;
}

/**
 * A `Datastore` whose entries are kept in a WASM `ChecksumStore`. After `dispose()` the
 * WASM state is freed and every further call throws.
 */
export interface ChecksumDatastore extends Datastore {
  readonly config: ChecksumConfig;
  /** Stores the CRC-32 of `bytes` under `name` and returns it. */
  add(name: string, bytes: Uint8Array): number;
  getAllDataEntries(): AsyncIterable<ChecksumEntry>;
}

/**
 * Handle every {@link ChecksumEntry} carries as its `modelHandle`. A host that resolves entry
 * models registers {@link checksumModel} under it: `runtime.registerComponent(CHECKSUM_MODEL_HANDLE,
 * checksumModel, "dataModel")`.
 */
export const CHECKSUM_MODEL_HANDLE = "@flowscripter/example-wasm-component-plugin#checksumModel";

/** The data model of every {@link ChecksumEntry}. */
export const checksumModel: DataModel = { config: undefined };

function isConfig(value: unknown): value is ChecksumConfig {
  if (typeof value !== "object" || value === null) return false;
  const seed = (value as { seed?: unknown }).seed;
  return (
    typeof seed === "object" &&
    seed !== null &&
    Object.values(seed).every((text) => typeof text === "string")
  );
}

export const checksumDatastoreFactory: ComponentFactory<ChecksumConfig, ChecksumDatastore> = {
  defaultConfig: { seed: {} },
  async create(_context, config) {
    if (!isConfig(config)) {
      throw new ComponentConfigError("seed must map entry names to strings", { field: "seed" });
    }
    await init({ module_or_path: wasmUrl });
    const store = new ChecksumStore();
    const encoder = new TextEncoder();
    for (const [name, text] of Object.entries(config.seed)) {
      store.add(name, encoder.encode(text));
    }
    let freed = false;
    return {
      config,
      add: (name, bytes) => store.add(name, bytes),
      async *getAllDataEntries() {
        const count = store.len();
        for (let i = 0; i < count; i++) {
          yield {
            modelHandle: CHECKSUM_MODEL_HANDLE,
            name: store.name(i),
            crc32: store.checksum(i) >>> 0,
          };
        }
      },
      async dispose() {
        if (!freed) store.free();
        freed = true;
      },
    };
  },
};
