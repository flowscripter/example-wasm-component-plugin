import { afterAll, describe, expect, spyOn, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

describe("Browser Bundle Tests", async () => {
  const outdir = await mkdtemp(join(tmpdir(), "browser-bundle-"));
  const result = await Bun.build({
    entrypoints: [join(import.meta.dir, "..", "index.ts")],
    target: "browser",
    outdir,
  });

  afterAll(async () => {
    await rm(outdir, { recursive: true, force: true });
  });

  test("copies the WASM beside the bundle and has no Bun references", async () => {
    expect(result.success).toBe(true);
    const entry = result.outputs.find((output) => output.kind === "entry-point");
    const wasm = result.outputs.find((output) => output.path.endsWith(".wasm"));
    expect(entry).toBeDefined();
    expect(wasm).toBeDefined();
    expect(await entry!.text()).not.toContain("Bun.");
  });

  test("loads the WASM relative to the bundle by streaming it", async () => {
    const entry = result.outputs.find((output) => output.kind === "entry-point");
    const info = spyOn(console, "info");
    const streaming = spyOn(WebAssembly, "instantiateStreaming");
    try {
      const bundle = await import(pathToFileURL(entry!.path).href);
      await bundle.world();
      expect(info).toHaveBeenCalledWith("World 6");
      expect(streaming).toHaveBeenCalledTimes(1);
    } finally {
      info.mockRestore();
      streaming.mockRestore();
    }
  });
});
