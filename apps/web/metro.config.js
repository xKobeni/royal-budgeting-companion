const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");
const path = require("node:path");
const config = getDefaultConfig(__dirname);
// Reuse licensed artwork without relocating the native app or resolving its dependencies.
config.watchFolders = [
  path.resolve(__dirname, "../../assets"),
  path.resolve(__dirname, "../../packages/shared"),
  path.resolve(__dirname, "../../tests/parity"),
];
// Permit nested transitive dependencies, but never borrow the Android install.
const nativeModules = path
  .resolve(__dirname, "../../node_modules")
  .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
config.resolver.blockList = [new RegExp(nativeModules + "[/\\\\].*")];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
module.exports = withUniwindConfig(config, { cssEntryFile: "./src/global.css" });
