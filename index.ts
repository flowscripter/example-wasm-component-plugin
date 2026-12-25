import { createComponentPlugin, PLUGIN_API_VERSION_KEY } from "@flowscripter/plugin-api";
import type { ComponentFactory, ComponentPlugin, Datastore } from "@flowscripter/plugin-api";
import { checksumDatastoreFactory } from "./src/lib.ts";

export * from "./src/lib.ts";

/**
 * Range of `@flowscripter/plugin-api` this plugin supports. It equals the `peerDependencies` range
 * and `flowscripter-plugin.pluginData.pluginApiVersion` in `package.json`.
 */
export const PLUGIN_API_RANGE = "^3.0.0";

/**
 * The plugin: one `FLOWSCRIPTER_DATASTORE` extension whose factory creates a
 * {@link ChecksumDatastore}.
 */
const plugin: ComponentPlugin = {
  ...createComponentPlugin({
    datastoreFactory: checksumDatastoreFactory as ComponentFactory<unknown, Datastore>,
    componentName: "Checksum Datastore",
    pluginData: new Map([[PLUGIN_API_VERSION_KEY, PLUGIN_API_RANGE]]),
  }),
  sharedModules: { "@flowscripter/plugin-api": PLUGIN_API_RANGE },
};

export default plugin;
