import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

async function start() {
  // Build Electron main & preload first
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, "build-electron.mjs")], {
      cwd: root,
      stdio: "inherit",
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Electron build exited with code ${code}`));
    });
  });

  const server = await createServer({
    root,
    configFile: path.join(root, "vite.config.ts"),
  });
  await server.listen();
  const devUrl = server.resolvedUrls?.local[0] ?? "http://localhost:5173/";

  // Resolve the actual Electron executable path so spaces/+ in folder paths never break spawn
  const electronExe = require("electron");
  const childEnv = { ...process.env, VITE_DEV_SERVER_URL: devUrl };
  delete childEnv.ELECTRON_RUN_AS_NODE;

  const electronProc = spawn(electronExe, ["."], {
    cwd: root,
    stdio: "inherit",
    env: childEnv,
  });

  let shuttingDown = false;
  const cleanup = async (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    await server.close();
    process.exit(code);
  };

  electronProc.on("error", (err) => {
    console.error("Failed to launch Electron:", err);
    void cleanup(1);
  });

  electronProc.on("exit", (code) => {
    void cleanup(code ?? 0);
  });

  process.on("SIGINT", () => {
    electronProc.kill();
    void cleanup(0);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
