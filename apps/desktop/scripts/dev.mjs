import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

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

  const electronBin = path.join(
    root,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "electron.cmd" : "electron",
  );

  const electronProc = spawn(electronBin, ["."], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      VITE_DEV_SERVER_URL: devUrl,
    },
  });

  const cleanup = async () => {
    await server.close();
    process.exit(0);
  };

  electronProc.on("exit", () => {
    void cleanup();
  });

  process.on("SIGINT", () => {
    electronProc.kill();
    void cleanup();
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
