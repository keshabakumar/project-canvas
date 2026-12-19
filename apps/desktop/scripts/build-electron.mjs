import esbuild from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

async function build() {
  await esbuild.build({
    entryPoints: [path.join(root, "electron/main/index.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    outfile: path.join(root, "dist-electron/main.js"),
    external: ["electron", "node:sqlite"],
    sourcemap: true,
    banner: {
      js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
    },
  });

  // Sandboxed Electron preload scripts must be CommonJS (.cjs)
  await esbuild.build({
    entryPoints: [path.join(root, "electron/preload/index.ts")],
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node22",
    outfile: path.join(root, "dist-electron/preload.cjs"),
    external: ["electron"],
    sourcemap: true,
  });

  console.log("Electron main and preload built cleanly.");
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
