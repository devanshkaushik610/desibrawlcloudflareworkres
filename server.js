"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const BrawlEngine = require("./public/engine.js");

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

// ---------------- Minimal RFC 6455 WebSocket Helpers ----------------

function encodeWsFrame(payloadText) {
  const data = Buffer.from(payloadText, "utf8");
  const len = data.length;
  let header;

  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text opcode
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, data]);
}

function encodeControlFrame(opcode, payload = Buffer.alloc(0)) {
  const header = Buffer.alloc(2);
  header[0] = 0x80 | opcode;
  header[1] = payload.length & 0x7f;
  return Buffer.concat([header, payload]);
}

function attachWebSocket(socket, onMessage, onClose) {
  let buffer = Buffer.alloc(0);
  let closed = false;

  const pingInterval = setInterval(() => {
    if (closed || socket.destroyed) return;
    try {
      socket.write(encodeControlFrame(0x9));
    } catch (_) {}
  }, 15000);
  if (pingInterval.unref) pingInterval.unref();

  function cleanupClose() {
    if (closed) return;
    closed = true;
    clearInterval(pingInterval);
    onClose();
  }

  const client = {
    id: crypto.randomUUID().slice(0, 8),
    send(obj, isSnapshot = false) {
      if (closed || socket.destroyed) return;
      if (isSnapshot && socket.writableLength > 65536) return;
      try {
        socket.write(encodeWsFrame(JSON.stringify(obj)));
      } catch (_) {
        // Ignore write failures on closing sockets
      }
    },
    close() {
      if (closed) return;
      closed = true;
      clearInterval(pingInterval);
      try {
        socket.end(encodeControlFrame(0x8));
      } catch (_) {}
    },
  };

  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);

    while (buffer.length >= 2) {
      const firstByte = buffer[0];
      const secondByte = buffer[1];
      const opcode = firstByte & 0x0f;
      const masked = (secondByte & 0x80) !== 0;
      let payloadLen = secondByte & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < offset + 2) return;
        payloadLen = buffer.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (buffer.length < offset + 8) return;
        payloadLen = Number(buffer.readBigUInt64BE(offset));
        offset += 8;
      }

      if (payloadLen > 1024 * 256) {
        client.close();
        return;
      }

      const maskBytes = masked ? 4 : 0;
      if (buffer.length < offset + maskBytes + payloadLen) return;

      let maskKey = null;
      if (masked) {
        maskKey = buffer.subarray(offset, offset + 4);
        offset += 4;
      }

      const payload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
      buffer = buffer.subarray(offset + payloadLen);

      if (masked && maskKey) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        socket.end();
        cleanupClose();
        return;
      } else if (opcode === 0x9) {
        socket.write(encodeControlFrame(0xa, payload));
      } else if (opcode === 0x1) {
        try {
          const parsed = JSON.parse(payload.toString("utf8"));
          onMessage(parsed);
        } catch (_) {
          // Ignore malformed JSON frames
        }
      }
    }
  });

  socket.on("close", cleanupClose);
  socket.on("error", cleanupClose);

  return client;
}

// ---------------- Room & Match Management ----------------

const rooms = new Map();
const MAX_PLAYERS = 6;

function isLegendTaken(room, legendId, excludePlayerId = null) {
  return room.players.some((p) => p.id !== excludePlayerId && p.legend === legendId);
}

function pickAvailableLegend(room, preferredLegend, excludePlayerId = null) {
  if (preferredLegend && BrawlEngine.LEGENDS[preferredLegend] && !isLegendTaken(room, preferredLegend, excludePlayerId)) {
    return preferredLegend;
  }
  const keys = Object.keys(BrawlEngine.LEGENDS);
  return keys.find((k) => !isLegendTaken(room, k, excludePlayerId)) || keys[0];
}

function makeRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}

function serializeRoom(room) {
  return {
    type: "room_state",
    code: room.code,
    hostId: room.hostId,
    stageId: room.stageId,
    stocks: room.stocks,
    maxPlayers: MAX_PLAYERS,
    inGame: Boolean(room.gameState || room.p2pMatch),
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      legend: p.legend,
      isBot: p.isBot,
      ready: p.ready,
    })),
  };
}

function broadcastRoom(room, payload, isSnapshot = false) {
  for (const p of room.players) {
    if (!p.isBot && p.client) {
      p.client.send(payload, isSnapshot);
    }
  }
}

function compactSnapshot(state, pendingEvents, acksObj) {
  return BrawlEngine.compactSnapshot(state, pendingEvents, acksObj);
}

function stopRoomLoop(room) {
  if (room.interval) {
    clearInterval(room.interval);
    room.interval = null;
  }
  room.gameState = null;
  room.p2pMatch = false;
  room.pendingEvents = [];
  room.acks = new Map();
}

function startRoomMatch(room) {
  stopRoomLoop(room);
  room.gameState = BrawlEngine.createGameState({
    stageId: room.stageId,
    stocks: room.stocks,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      legend: p.legend,
      isBot: p.isBot,
    })),
  });
  room.pendingEvents = [];
  room.acks = new Map();

  broadcastRoom(room, {
    type: "match_started",
    stageId: room.stageId,
    stocks: room.stocks,
  });

  const stepNs = BigInt(Math.round(1e9 / BrawlEngine.TICK_RATE));
  let lastHr = process.hrtime.bigint();
  let accumNs = 0n;
  let lastSnapTick = -1;

  room.interval = setInterval(() => {
    if (!room.gameState) return;
    const now = process.hrtime.bigint();
    let delta = now - lastHr;
    lastHr = now;
    if (delta > stepNs * 4n) delta = stepNs * 4n;
    accumNs += delta;

    let stepped = false;
    while (accumNs >= stepNs) {
      accumNs -= stepNs;
      BrawlEngine.stepGame(room.gameState);
      stepped = true;
      if (room.gameState.events.length > 0) {
        room.pendingEvents.push(...room.gameState.events);
      }
    }

    if (!stepped) return;

    const tick = room.gameState.tick;
    const hasImmediateEvent = room.pendingEvents.some(
      (ev) => ev.type !== "jump" && ev.type !== "land"
    );

    if (tick - lastSnapTick >= 2 || hasImmediateEvent || room.gameState.matchOver) {
      lastSnapTick = tick;
      const acksObj = Object.fromEntries(room.acks);
      const snap = compactSnapshot(room.gameState, room.pendingEvents, acksObj);
      room.pendingEvents = [];
      broadcastRoom(room, snap, true);
    }
  }, 8);
}

function leaveRoom(clientState) {
  if (!clientState.roomCode) return;
  const room = rooms.get(clientState.roomCode);
  clientState.roomCode = null;
  if (!room) return;

  const wasHost = room.hostId === clientState.id;
  room.players = room.players.filter((p) => p.id !== clientState.id);
  const humanPlayers = room.players.filter((p) => !p.isBot);

  if (humanPlayers.length === 0) {
    stopRoomLoop(room);
    rooms.delete(room.code);
    return;
  }

  if (wasHost) {
    room.hostId = humanPlayers[0].id;
    if (room.p2pMatch) {
      room.p2pMatch = false;
    }
  }

  if (room.gameState) {
    const fighter = room.gameState.fighters.find((f) => f.id === clientState.id);
    if (fighter) {
      fighter.eliminated = true;
      fighter.stocks = 0;
    }
  } else if (room.p2pMatch && !wasHost) {
    const hostPlayer = room.players.find((p) => p.id === room.hostId);
    if (hostPlayer && hostPlayer.client) {
      hostPlayer.client.send({ type: "peer_left", peerId: clientState.id });
    }
  }

  broadcastRoom(room, serializeRoom(room));
}

// ---------------- HTTP + WebSocket Server ----------------

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/api/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  const safePath = path.normalize(urlPath === "/" ? "/index.html" : urlPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(fullPath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
});

server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) {
    socket.destroy();
    return;
  }

  if (socket.setNoDelay) socket.setNoDelay(true);
  if (socket.setKeepAlive) socket.setKeepAlive(true, 15000);

  const accept = crypto
    .createHash("sha1")
    .update(key + WS_MAGIC_GUID)
    .digest("base64");

  const headers = [
    "HTTP/1.1 101 Switching Protocols",
    "Upgrade: websocket",
    "Connection: Upgrade",
    `Sec-WebSocket-Accept: ${accept}`,
    "",
    "",
  ];
  socket.write(headers.join("\r\n"));

  const clientState = {
    id: null,
    roomCode: null,
    client: null,
  };

  const client = attachWebSocket(
    socket,
    (msg) => {
      if (!msg || typeof msg.type !== "string") return;

      if (msg.type === "ping") {
        client.send({ type: "pong", t: msg.t, serverTime: Date.now() });
        return;
      }

      if (msg.type === "create_room") {
        leaveRoom(clientState);
        const code = makeRoomCode();
        const legend = BrawlEngine.LEGENDS[msg.legend] ? msg.legend : "goku";
        const name = String(msg.name || "Player 1").slice(0, 14).trim() || "Player 1";

        const room = {
          code,
          hostId: client.id,
          stageId: BrawlEngine.STAGES[msg.stageId] ? msg.stageId : "skyhaven",
          stocks: Math.max(1, Math.min(5, Number(msg.stocks) || 3)),
          players: [
            {
              id: client.id,
              name,
              legend,
              isBot: false,
              ready: true,
              client,
            },
          ],
          gameState: null,
          p2pMatch: false,
          interval: null,
          pendingEvents: [],
          acks: new Map(),
        };

        rooms.set(code, room);
        clientState.roomCode = code;
        client.send({ type: "welcome", id: client.id });
        broadcastRoom(room, serializeRoom(room));
      } else if (msg.type === "join_room") {
        const code = String(msg.code || "").toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          client.send({ type: "error", message: `Room "${code}" not found.` });
          return;
        }
        if (room.gameState || room.p2pMatch) {
          client.send({ type: "error", message: "Match already in progress." });
          return;
        }
        if (room.players.length >= MAX_PLAYERS) {
          client.send({ type: "error", message: `Room is full (max ${MAX_PLAYERS} fighters).` });
          return;
        }

        leaveRoom(clientState);
        const legend = pickAvailableLegend(room, msg.legend, client.id);
        const name = String(msg.name || `Fighter ${room.players.length + 1}`).slice(0, 14).trim() || "Fighter";

        room.players.push({
          id: client.id,
          name,
          legend,
          isBot: false,
          ready: true,
          client,
        });
        clientState.roomCode = code;
        client.send({ type: "welcome", id: client.id });
        broadcastRoom(room, serializeRoom(room));
      } else if (msg.type === "update_player") {
        const room = rooms.get(clientState.roomCode);
        if (!room || room.gameState || room.p2pMatch) return;
        const p = room.players.find((pl) => pl.id === client.id);
        if (!p) return;
        if (msg.legend && BrawlEngine.LEGENDS[msg.legend]) {
          if (isLegendTaken(room, msg.legend, client.id)) {
            const owner = room.players.find((pl) => pl.id !== client.id && pl.legend === msg.legend);
            client.send({
              type: "error",
              message: `${BrawlEngine.LEGENDS[msg.legend].name} is locked by ${owner ? owner.name : "another player"}.`,
            });
            client.send(serializeRoom(room));
            return;
          }
          p.legend = msg.legend;
        }
        if (typeof msg.name === "string" && msg.name.trim()) p.name = msg.name.trim().slice(0, 14);
        broadcastRoom(room, serializeRoom(room));
      } else if (msg.type === "update_room") {
        const room = rooms.get(clientState.roomCode);
        if (!room || room.hostId !== client.id || room.gameState || room.p2pMatch) return;
        if (msg.stageId && BrawlEngine.STAGES[msg.stageId]) room.stageId = msg.stageId;
        if (msg.stocks) room.stocks = Math.max(1, Math.min(5, Number(msg.stocks) || 3));
        broadcastRoom(room, serializeRoom(room));
      } else if (msg.type === "add_bot") {
        const room = rooms.get(clientState.roomCode);
        if (!room || room.hostId !== client.id || room.gameState || room.p2pMatch || room.players.length >= MAX_PLAYERS) return;
        const botIdx = room.players.filter((p) => p.isBot).length + 1;
        const botLegend = pickAvailableLegend(room, null, null);
        room.players.push({
          id: `bot-${crypto.randomUUID().slice(0, 6)}`,
          name: `Bot ${botIdx}`,
          legend: botLegend,
          isBot: true,
          ready: true,
          client: null,
        });
        broadcastRoom(room, serializeRoom(room));
      } else if (msg.type === "remove_bot") {
        const room = rooms.get(clientState.roomCode);
        if (!room || room.hostId !== client.id || room.gameState || room.p2pMatch) return;
        const lastBotIdx = room.players.map((p) => p.isBot).lastIndexOf(true);
        if (lastBotIdx >= 0) {
          room.players.splice(lastBotIdx, 1);
          broadcastRoom(room, serializeRoom(room));
        }
      } else if (msg.type === "start_match") {
        const room = rooms.get(clientState.roomCode);
        if (!room || room.hostId !== client.id) return;
        if (room.players.length < 2) {
          client.send({ type: "error", message: "Need at least 2 fighters (invite a friend or add a Bot)." });
          return;
        }
        // Final safeguard against duplicate legends before match launch
        const seen = new Set();
        for (const p of room.players) {
          if (seen.has(p.legend) || !BrawlEngine.LEGENDS[p.legend]) {
            p.legend = pickAvailableLegend(room, null, p.id);
          }
          seen.add(p.legend);
        }
        if (msg.p2pHost) {
          stopRoomLoop(room);
          room.p2pMatch = true;
          broadcastRoom(room, {
            type: "match_started",
            p2pHostId: room.hostId,
            stageId: room.stageId,
            stocks: room.stocks,
            players: room.players.map((p) => ({
              id: p.id,
              name: p.name,
              legend: p.legend,
              isBot: p.isBot,
            })),
          });
        } else {
          startRoomMatch(room);
        }
      } else if (msg.type === "return_lobby") {
        const room = rooms.get(clientState.roomCode);
        if (!room || room.hostId !== client.id) return;
        stopRoomLoop(room);
        broadcastRoom(room, serializeRoom(room));
      } else if (msg.type === "rtc_signal") {
        const room = rooms.get(clientState.roomCode);
        if (!room || !msg.targetId || !msg.signal) return;
        const target = room.players.find((p) => !p.isBot && p.id === msg.targetId && p.id !== client.id);
        if (target && target.client) {
          target.client.send({
            type: "rtc_signal",
            fromId: client.id,
            signal: msg.signal,
          });
        }
      } else if (msg.type === "rtc_relay") {
        const room = rooms.get(clientState.roomCode);
        if (!room || !msg.targetId || !msg.payload) return;
        const target = room.players.find((p) => !p.isBot && p.id === msg.targetId && p.id !== client.id);
        if (target && target.client) {
          target.client.send({
            type: "rtc_relay",
            fromId: client.id,
            payload: msg.payload,
          }, msg.payload && msg.payload.type === "snapshot");
        }
      } else if (msg.type === "input") {
        const room = rooms.get(clientState.roomCode);
        if (!room || !room.gameState) return;
        const fighter = room.gameState.fighters.find((f) => f.id === client.id);
        if (!fighter || !msg.input) return;
        fighter.input = {
          left: Boolean(msg.input.left),
          right: Boolean(msg.input.right),
          up: Boolean(msg.input.up),
          down: Boolean(msg.input.down),
          jump: Boolean(msg.input.jump),
          jumpAlt: Boolean(msg.input.jumpAlt),
          light: Boolean(msg.input.light),
          heavy: Boolean(msg.input.heavy),
          special: Boolean(msg.input.special),
          dodge: Boolean(msg.input.dodge),
          pickup: Boolean(msg.input.pickup),
        };
        if (msg.edges && typeof msg.edges === "object") {
          const prevEdges = fighter.pendingEdges || {};
          fighter.pendingEdges = {
            jump: Boolean(prevEdges.jump || msg.edges.jump),
            light: Boolean(prevEdges.light || msg.edges.light),
            heavy: Boolean(prevEdges.heavy || msg.edges.heavy),
            special: Boolean(prevEdges.special || msg.edges.special),
            dodge: Boolean(prevEdges.dodge || msg.edges.dodge),
            pickup: Boolean(prevEdges.pickup || msg.edges.pickup),
            down: Boolean(prevEdges.down || msg.edges.down),
          };
        }
        if (typeof msg.seq === "number" && room.acks) {
          const prevAck = room.acks.get(client.id) || 0;
          if (msg.seq > prevAck) room.acks.set(client.id, msg.seq);
        }
      }
    },
    () => {
      leaveRoom(clientState);
    }
  );

  clientState.id = client.id;
  clientState.client = client;
}
);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`DesiBrawl server running on port ${PORT}`);
});
