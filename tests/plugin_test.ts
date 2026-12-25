import { describe, expect, spyOn, test } from "bun:test";
import {
  ComponentConfigError,
  FLOWSCRIPTER_DATASTORE,
  PLUGIN_API_VERSION_KEY,
} from "@flowscripter/plugin-api";
import type {
  DatastoreExtensionDescriptor,
  Logger,
  RuntimeContext,
} from "@flowscripter/plugin-api";
import { createRuntime } from "@flowscripter/runtime";
import plugin, { CHECKSUM_MODEL_HANDLE, checksumModel, PLUGIN_API_RANGE } from "../index.ts";
import type { ChecksumDatastore, ChecksumEntry } from "../index.ts";

const silentLogger: Logger = { debug() {}, info() {}, warn() {}, error() {} };

async function datastoreFactory() {
  const descriptor = plugin.extensionDescriptors[0] as DatastoreExtensionDescriptor;
  return descriptor.factory.create();
}

async function entriesOf(datastore: ChecksumDatastore): Promise<Record<string, number>> {
  const entries: Record<string, number> = {};
  for await (const entry of datastore.getAllDataEntries()) {
    entries[entry.name] = entry.crc32;
  }
  return entries;
}

describe("Plugin Tests", () => {
  test("declares one datastore extension and the plugin-api range it shares", () => {
    expect(plugin.extensionDescriptors).toHaveLength(1);
    expect(plugin.extensionDescriptors[0]!.extensionPoint).toBe(FLOWSCRIPTER_DATASTORE);
    expect(plugin.sharedModules).toEqual({ "@flowscripter/plugin-api": PLUGIN_API_RANGE });
    expect(plugin.pluginData?.get(PLUGIN_API_VERSION_KEY)).toBe(PLUGIN_API_RANGE);
  });

  // Runs before any other create(): the WASM module is instantiated once per process.
  test("instantiates the WASM by streaming the fetch response", async () => {
    const streaming = spyOn(WebAssembly, "instantiateStreaming");
    const buffered = spyOn(WebAssembly, "instantiate");
    try {
      const factory = await datastoreFactory();
      const runtime = createRuntime({ logger: silentLogger });
      await factory.create(runtime.context, factory.defaultConfig);
      await runtime.dispose();
      expect(streaming).toHaveBeenCalledTimes(1);
      expect(streaming.mock.calls[0]![0]).toBeInstanceOf(Response);
      expect(buffered).not.toHaveBeenCalled();
    } finally {
      streaming.mockRestore();
      buffered.mockRestore();
    }
  });

  test("registers with the runtime, resolves by handle, reads CRC-32 values back and is freed by dispose()", async () => {
    const runtime = createRuntime({
      config: { components: { checksums: { seed: { check: "123456789", empty: "" } } } },
      logger: silentLogger,
    });
    const factory = await datastoreFactory();
    const config = runtime.getComponentConfig("checksums") ?? factory.defaultConfig;
    const datastore = (await factory.create(runtime.context, config)) as ChecksumDatastore;
    runtime.registerComponent("checksums", datastore, "datastore");
    runtime.registerComponent(CHECKSUM_MODEL_HANDLE, checksumModel, "dataModel");

    expect(datastore.add("added", new TextEncoder().encode("hello world"))).toBe(0x0d4a1185);

    const handles = [];
    for await (const handle of runtime.context.datastoreManager.getAll()) handles.push(handle);
    expect(handles).toContainEqual({ handle: "checksums", kind: "datastore" });
    expect(await runtime.context.datastoreManager.get("checksums")).toBe(datastore);
    for await (const entry of datastore.getAllDataEntries()) {
      expect(await runtime.context.registry.getDataModel(entry.modelHandle)).toBe(checksumModel);
    }
    expect(await entriesOf(datastore)).toEqual({
      check: 0xcbf43926,
      empty: 0,
      added: 0x0d4a1185,
    });

    await runtime.dispose();
    expect(() => datastore.add("late", new Uint8Array())).toThrow();
  });

  test("entries carry the checksum data model handle and are structured-cloneable", async () => {
    const factory = await datastoreFactory();
    const datastore = (await factory.create({} as RuntimeContext, {
      seed: { a: "a" },
    })) as ChecksumDatastore;
    try {
      const entries: ChecksumEntry[] = [];
      for await (const entry of datastore.getAllDataEntries()) entries.push(entry);
      expect(entries).toHaveLength(1);
      expect(entries[0]!.modelHandle).toBe(CHECKSUM_MODEL_HANDLE);
      expect(structuredClone(entries[0])).toEqual(entries[0]!);
    } finally {
      await datastore.dispose?.();
    }
  });

  test("dispose() can be called more than once", async () => {
    const factory = await datastoreFactory();
    const datastore = await factory.create({} as RuntimeContext, factory.defaultConfig);
    await datastore.dispose?.();
    await expect(datastore.dispose?.()).resolves.toBeUndefined();
  });

  test.each([undefined, null, "seed", {}, { seed: null }, { seed: { a: 1 } }])(
    "rejects the invalid config %p",
    async (config) => {
      const factory = await datastoreFactory();
      const created = factory.create({} as RuntimeContext, config);
      await expect(created).rejects.toBeInstanceOf(ComponentConfigError);
      await expect(created).rejects.toMatchObject({ field: "seed" });
    },
  );
});
