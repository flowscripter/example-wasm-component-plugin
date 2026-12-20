import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { world } from "../src/lib.ts";

describe("World Tests", () => {
  const info = spyOn(console, "info");

  afterEach(() => {
    info.mockClear();
  });

  // Runs first: the WASM module is instantiated once, on the first world() call.
  test("instantiates the WASM by streaming the fetch response", async () => {
    const streaming = spyOn(WebAssembly, "instantiateStreaming");
    const buffered = spyOn(WebAssembly, "instantiate");
    const warn = spyOn(console, "warn");
    try {
      await world();
      expect(streaming).toHaveBeenCalledTimes(1);
      expect(streaming.mock.calls[0]![0]).toBeInstanceOf(Response);
      expect(buffered).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    } finally {
      streaming.mockRestore();
      buffered.mockRestore();
      warn.mockRestore();
    }
  });

  test("logs the sum computed by the WASM module", async () => {
    await world();
    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith("World 6");
  });

  test("can be called again after the WASM module is initialised", async () => {
    await world();
    await world();
    expect(info).toHaveBeenCalledTimes(2);
    expect(info.mock.calls).toEqual([["World 6"], ["World 6"]]);
  });
});
