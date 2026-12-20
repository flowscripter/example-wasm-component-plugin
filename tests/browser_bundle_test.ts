import { describe, expect, spyOn, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ComponentPlugin, DatastoreExtensionDescriptor } from "@flowscripter/plugin-api";
import { createRuntime } from "@flowscripter/runtime";
import type { ChecksumDatastore } from "../index.ts";

// Needs `bun run build` first: it checks the published dist/browser output.
describe("Browser Bundle Tests", async () => {
  const outdir = join(import.meta.dir, "..", "dist", "browser");
  const build = Bun.spawnSync(["bun", "run", "build:browser"], {
    cwd: join(import.meta.dir, ".."),
  });
  const files = await readdir(outdir);
  const wasm = files.filter((file) => file.endsWith(".wasm"));

  test("dist/browser has the bundle and the .wasm side by side", async () => {
    expect(build.exitCode).toBe(0);
    expect(files).toContain("index.js");
    expect(wasm).toHaveLength(1);
    const source = await Bun.file(join(outdir, "index.js")).text();
    expect(source).toContain(`"./${wasm[0]}"`);
    expect(source).toContain('from "@flowscripter/plugin-api"');
    expect(source).not.toContain("Bun.");
  });

  test("the bundle's datastore loads the .wasm beside it by streaming", async () => {
    const streaming = spyOn(WebAssembly, "instantiateStreaming");
    const runtime = createRuntime({
      logger: { debug() {}, info() {}, warn() {}, error() {} },
    });
    try {
      const bundle = await import(pathToFileURL(join(outdir, "index.js")).href);
      const plugin = bundle.default as ComponentPlugin;
      const descriptor = plugin.extensionDescriptors[0] as DatastoreExtensionDescriptor;
      const factory = await descriptor.factory.create();
      const datastore = (await factory.create(runtime.context, {
        seed: { check: "123456789" },
      })) as ChecksumDatastore;
      runtime.registerComponent("checksums", datastore, "datastore");
      expect(streaming).toHaveBeenCalledTimes(1);
      const response = streaming.mock.calls[0]![0] as Response;
      expect(response.url).toBe(pathToFileURL(join(outdir, wasm[0]!)).href);
      for await (const entry of datastore.getAllDataEntries()) {
        expect(entry).toMatchObject({ name: "check", crc32: 0xcbf43926 });
      }
    } finally {
      streaming.mockRestore();
      await runtime.dispose();
    }
  });
});
