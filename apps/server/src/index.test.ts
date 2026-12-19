import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import * as Y from "yjs";
import { LanCollaborationServer } from "./index";

function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    ws.once("open", () => resolve());
    ws.once("error", reject);
  });
}

function waitForMessage(ws: WebSocket): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    ws.once("message", (data) => {
      resolve(JSON.parse(String(data)) as Record<string, unknown>);
    });
  });
}

describe("LanCollaborationServer (Yjs + WebSocket)", () => {
  let server: LanCollaborationServer | null = null;

  afterEach(async () => {
    if (server) {
      await server.stop();
      server = null;
    }
  });

  it("rejects unauthorized clients and syncs Yjs updates between authenticated peers", async () => {
    server = new LanCollaborationServer({
      host: "127.0.0.1",
      port: 0,
      roomToken: "secret-lan-token",
    });
    const { port } = await server.start();

    // Wrong token is rejected with 4001
    const badClient = new WebSocket(`ws://127.0.0.1:${port}/?room=test&token=wrong`);
    const closeCode = await new Promise<number>((resolve) => {
      badClient.once("close", (code) => resolve(code));
    });
    expect(closeCode).toBe(4001);

    // Attach initial sync-state listeners before waiting for open to avoid missing immediate frames
    const peerA = new WebSocket(`ws://127.0.0.1:${port}/?room=design&token=secret-lan-token`);
    const peerB = new WebSocket(`ws://127.0.0.1:${port}/?room=design&token=secret-lan-token`);
    const initA = waitForMessage(peerA);
    const initB = waitForMessage(peerB);
    await Promise.all([waitForOpen(peerA), waitForOpen(peerB)]);
    await Promise.all([initA, initB]);

    // Peer A sends a Yjs update
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    const receivedPromise = waitForMessage(peerB);

    docA.getMap("scene").set("title", "Core LAN Diagram");
    const updateB64 = Buffer.from(Y.encodeStateAsUpdate(docA)).toString("base64");
    peerA.send(JSON.stringify({ type: "update", room: "design", payload: updateB64 }));

    const msg = await receivedPromise;
    expect(msg.type).toBe("update");
    Y.applyUpdate(docB, new Uint8Array(Buffer.from(String(msg.payload), "base64")));
    expect(docB.getMap("scene").get("title")).toBe("Core LAN Diagram");

    peerA.close();
    peerB.close();
  });
});
