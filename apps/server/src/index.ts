import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { WebSocketServer, type WebSocket } from "ws";
import * as Y from "yjs";

export interface LanServerOptions {
  host?: string;
  port?: number;
  roomToken: string;
  dataDir?: string;
}

interface RoomState {
  doc: Y.Doc;
  clients: Set<WebSocket>;
  persistTimer?: NodeJS.Timeout;
}

interface SyncMessage {
  type: "sync-state" | "update" | "presence";
  room: string;
  payload: string | Record<string, unknown>;
}

function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeRoomId(room: string): string {
  const safe = room.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  return safe || "default";
}

export class LanCollaborationServer {
  private readonly server: http.Server;
  private readonly wss: WebSocketServer;
  private readonly rooms = new Map<string, RoomState>();
  private readonly host: string;
  private readonly requestedPort: number;
  private readonly roomToken: string;
  private readonly dataDir?: string;

  constructor(options: LanServerOptions) {
    this.host = options.host ?? "0.0.0.0";
    this.requestedPort = options.port ?? 4820;
    this.roomToken = options.roomToken;
    this.dataDir = options.dataDir;

    this.server = http.createServer((req, res) => {
      if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            status: "ok",
            rooms: this.rooms.size,
            mode: "lan-only",
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end("Not found");
    });

    this.wss = new WebSocketServer({ server: this.server });
    this.wss.on("connection", (ws, req) => this.handleConnection(ws, req));
  }

  private getOrCreateRoom(roomId: string): RoomState {
    const safeId = sanitizeRoomId(roomId);
    const existing = this.rooms.get(safeId);
    if (existing) return existing;

    const doc = new Y.Doc();
    if (this.dataDir) {
      const filePath = path.join(this.dataDir, `${safeId}.yjs`);
      try {
        const saved = fs.readFileSync(filePath);
        Y.applyUpdate(doc, new Uint8Array(saved));
      } catch {
        // Fresh room
      }
    }

    const room: RoomState = { doc, clients: new Set() };
    doc.on("update", () => {
      if (!this.dataDir) return;
      if (room.persistTimer) clearTimeout(room.persistTimer);
      room.persistTimer = setTimeout(() => {
        try {
          fs.mkdirSync(this.dataDir!, { recursive: true });
          const filePath = path.join(this.dataDir!, `${safeId}.yjs`);
          const tmpPath = `${filePath}.tmp`;
          fs.writeFileSync(tmpPath, Buffer.from(Y.encodeStateAsUpdate(doc)));
          fs.renameSync(tmpPath, filePath);
        } catch {
          // Ignore transient disk errors
        }
      }, 400);
    });

    this.rooms.set(safeId, room);
    return room;
  }

  private handleConnection(ws: WebSocket, req: http.IncomingMessage): void {
    const url = new URL(req.url ?? "/", "http://localhost");
    const token = url.searchParams.get("token") ?? "";
    const roomId = sanitizeRoomId(url.searchParams.get("room") ?? "default");

    if (!tokensEqual(token, this.roomToken)) {
      ws.close(4001, "Unauthorized room token");
      return;
    }

    const room = this.getOrCreateRoom(roomId);
    room.clients.add(ws);

    // Send full initial Yjs state snapshot to joining peer
    const initialState = Buffer.from(Y.encodeStateAsUpdate(room.doc)).toString("base64");
    const initMsg: SyncMessage = {
      type: "sync-state",
      room: roomId,
      payload: initialState,
    };
    ws.send(JSON.stringify(initMsg));

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as SyncMessage;
        if (msg.type === "update" && typeof msg.payload === "string") {
          const update = new Uint8Array(Buffer.from(msg.payload, "base64"));
          Y.applyUpdate(room.doc, update);
        }

        // Broadcast update or presence to all other peers in the room
        for (const peer of room.clients) {
          if (peer !== ws && peer.readyState === ws.OPEN) {
            peer.send(String(raw));
          }
        }
      } catch {
        // Ignore malformed packets without crashing host
      }
    });

    ws.on("close", () => {
      room.clients.delete(ws);
    });
  }

  async start(): Promise<{ host: string; port: number }> {
    await new Promise<void>((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(this.requestedPort, this.host, () => {
        this.server.off("error", reject);
        resolve();
      });
    });

    const address = this.server.address();
    const port = typeof address === "object" && address ? address.port : this.requestedPort;
    return { host: this.host, port };
  }

  async stop(): Promise<void> {
    for (const room of this.rooms.values()) {
      if (room.persistTimer) clearTimeout(room.persistTimer);
      for (const client of room.clients) {
        client.close();
      }
      room.doc.destroy();
    }
    this.rooms.clear();

    await new Promise<void>((resolve) => this.wss.close(() => resolve()));
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }
}
