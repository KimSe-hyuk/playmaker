import { WebSocketServer } from "ws";
import { randomUUID } from "node:crypto";
import { Room } from "./room.js";
import { pack, safeParseC2S } from "./protocol.js";
import type { PlayerState } from "./types.js";

const PORT = Number(process.env.PORT ?? 8080);

type Client = {
  ws: import("ws").WebSocket;
  playerId: string;
  roomId: string;
  name: string;
};

const rooms = new Map<string, Room>();
const clients = new Map<string, Client>(); // playerId -> client

function getOrCreateRoom(roomId?: string) {
  const id = (roomId && roomId.trim()) || "lobby";
  let room = rooms.get(id);
  if (!room) {
    room = new Room(id);
    rooms.set(id, room);
  }
  return room;
}

function broadcastRoom(room: Room) {
  const state = room.snapshot();
  const msg = pack({ t: "room_state", state });
  for (const client of clients.values()) {
    if (client.roomId === room.roomId && client.ws.readyState === 1) {
      client.ws.send(msg);
    }
  }
}

const wss = new WebSocketServer({ port: PORT });
console.log(`WS server listening on ws://localhost:${PORT}`);

wss.on("connection", (ws) => {
  const playerId = randomUUID();
  const defaultName = `Player-${playerId.slice(0, 4)}`;

  let joined = false;

  ws.on("message", (data) => {
    const msg = safeParseC2S(data.toString());
    if (!msg) {
      ws.send(pack({ t: "error", message: "Invalid message" }));
      return;
    }

    if (msg.t === "join") {
      if (joined) return;

      const room = getOrCreateRoom(msg.roomId);
      const name = (msg.name && msg.name.trim().slice(0, 16)) || defaultName;

      const p: PlayerState = {
        id: playerId,
        name,
        pos: { x: 0, y: 0 },
        vel: { x: 0, y: 0 },
        lastInputSeq: 0
      };

      room.addPlayer(p);
      clients.set(playerId, { ws, playerId, roomId: room.roomId, name });
      joined = true;

      ws.send(pack({ t: "hello", playerId, roomId: room.roomId, rules: room.rules }));

      // 룸에 알림
      for (const c of clients.values()) {
        if (c.roomId === room.roomId && c.ws.readyState === 1) {
          c.ws.send(pack({ t: "player_joined", playerId, name }));
        }
      }

      // 즉시 상태 1회
      broadcastRoom(room);
      return;
    }

    // join 전에는 input/rule 변경 금지
    const client = clients.get(playerId);
    if (!client) {
      ws.send(pack({ t: "error", message: "Not joined" }));
      return;
    }

    const room = rooms.get(client.roomId);
    if (!room) {
      ws.send(pack({ t: "error", message: "Room not found" }));
      return;
    }

    if (msg.t === "input") {
      room.handleInput(playerId, msg.seq, msg.dir);
      return;
    }

    if (msg.t === "set_rules") {
      // MVP에서는 누구나 변경 가능(나중에 host만 허용하도록 권한 추가)
      room.setRules(msg.rules);
      const r = room.rules;
      for (const c of clients.values()) {
        if (c.roomId === room.roomId && c.ws.readyState === 1) {
          c.ws.send(pack({ t: "rules_updated", rules: r }));
        }
      }
      return;
    }
  });

  ws.on("close", () => {
    const client = clients.get(playerId);
    if (!client) return;

    const room = rooms.get(client.roomId);
    if (room) {
      room.removePlayer(playerId);
      for (const c of clients.values()) {
        if (c.roomId === room.roomId && c.ws.readyState === 1) {
          c.ws.send(pack({ t: "player_left", playerId }));
        }
      }
      broadcastRoom(room);
    }
    clients.delete(playerId);
  });
});

// Tick loop: 20 TPS
const TICK_HZ = 20;
const dt = 1 / TICK_HZ;

setInterval(() => {
  for (const room of rooms.values()) {
    room.tick(dt);
    broadcastRoom(room);
  }
}, 1000 / TICK_HZ);
