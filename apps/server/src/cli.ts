import crypto from "node:crypto";
import path from "node:path";
import os from "node:os";
import { LanCollaborationServer } from "./index.ts";

const port = Number(process.env.PCANVAS_LAN_PORT ?? "4820");
const roomToken = process.env.PCANVAS_ROOM_TOKEN ?? crypto.randomBytes(8).toString("hex");
const dataDir =
  process.env.PCANVAS_DATA_DIR ?? path.join(os.homedir(), ".project-canvas-lan");

const server = new LanCollaborationServer({ port, roomToken, dataDir });

const info = await server.start();
console.log(`Project Canvas LAN host listening on ws://${info.host}:${info.port}`);
console.log(`Room token: ${roomToken}`);
console.log(`Persisting room state under: ${dataDir}`);

const shutdown = async () => {
  await server.stop();
  process.exit(0);
};
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
