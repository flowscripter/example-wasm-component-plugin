import { expect, test } from "bun:test";
import { PLUGIN_API_RANGE } from "../index.ts";

test("pluginData.pluginApiVersion matches the plugin-api peerDependencies range", async () => {
  const pkg = await Bun.file(new URL("../package.json", import.meta.url)).json();
  const range = pkg.peerDependencies["@flowscripter/plugin-api"];

  expect(range).toBe(PLUGIN_API_RANGE);
  expect(pkg["flowscripter-plugin"].pluginData.pluginApiVersion).toBe(range);
  expect(pkg["flowscripter-plugin"].extensionPoints).toEqual(["FLOWSCRIPTER_DATASTORE"]);
});
