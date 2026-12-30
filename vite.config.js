import { defineConfig } from "vite";

// The runtime loads ONNX Runtime from dist/wasm/, so drop the second copy Vite emits.
const dropDuplicateWasm = {
  name: "drop-duplicate-wasm",
  generateBundle(_, bundle) {
    for (const file of Object.keys(bundle)) if (file.endsWith(".wasm")) delete bundle[file];
  },
};

// Source lives in src/, the committed offline build in dist/. dist/ also holds the
// model, the WASM runtime and the samples, so a build must not empty it.
export default defineConfig({
  root: "src",
  base: "./", // works from a local server and from a GitHub Pages sub-path
  publicDir: false,
  plugins: [dropDuplicateWasm],
  server: { fs: { allow: [".."] } },
  build: {
    target: "esnext",
    outDir: "../dist",
    emptyOutDir: false,
  },
});
