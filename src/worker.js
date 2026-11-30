import { DurableObject } from "cloudflare:workers";
import BrawlEngine from "../public/engine.js";

const MAX_PLAYERS = 6;

export class DesiBrawlHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = new Map();
    this.intervals = new Map();

    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get("rooms");
      if (saved && typeof saved === "object") {
        const liveIds = new Set(
          ctx
            .getWebSockets()
            .map((w) => {
              try {
                return (w.deserializeAttachment() || {}).id;
              } catch (_) {
                return null;
              }
            })
            .filter(Boolean)
        );

        for (const [code, room] of Object.entries(saved)) {
          room.players = (room.players || []).filter((p) => p.isBot || liveIds.has(p.id));
          const humans = room.players.filter((p) => !p.isBot);
          if (humans.length > 0) {
            if (!humans.some((h) => h.id === room.hostId)) {
              room.hostId = humans[0].id;
            }
            room.p2pMatch = false;
            room.gameState = null;
            room.pendingEvents = [];
            room.acks = new Map();
            this.rooms.set(code, room);
          }
        }
      }
    });
  }

  persistRooms() {
    const out = {};
    for (const [code, room] of this.rooms.entries()) {
      out[code] = {
        code: room.code,
        hostId: room.hostId,
        stageId: room.stageId,
        stocks: room.stocks,
        p2pMatch: Boolean(room.p2pMatch),
        players: room.players.map((p) => ({
          id: p.id,
          name: p.name,
          legend: p.legend,
          isBot: Boolean(p.isBot),
          ready: Boolean(p.ready),
        })),
      };
    }
    this.ctx.storage.put("rooms", out).catch(() => {});
  }

  getSocketById(clientId) {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        const meta = ws.deserializeAttachment();
        if (meta && meta.id === clientId) return ws;
      } catch (_) {}
    }
    return null;
  }

  sendToSocket(ws, payload) {
    if (!ws) return;
    try {
      ws.send(typeof payload === "string" ? payload : JSON.stringify(payload));
    } catch (_) {}
  }

  sendToClientId(clientId, payload) {
    this.sendToSocket(this.getSocketById(clientId), payload);
  }

  broadcastRoom(room, payload) {
    const encoded = typeof payload === "string" ? payload : JSON.stringify(payload);
    const idSet = new Set(room.players.filter((p) => !p.isBot).map((p) => p.id));
    for (const ws of this.ctx.getWebSockets()) {
      try {
        const meta = ws.deserializeAttachment();
        if (meta && idSet.has(meta.id)) {
          ws.send(encoded);
        }
      } catch (_) {}
    }
  }

  serializeRoom(room) {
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

  isLegendTaken(room, legendId, excludePlayerId = null) {
    return room.players.some((p) => p.id !== excludePlayerId && p.legend === legendId);
  }

  pickAvailableLegend(room, preferredLegend, excludePlayerId = null) {
    if (
      preferredLegend &&
      BrawlEngine.LEGENDS[preferredLegend] &&
      !this.isLegendTaken(room, preferredLegend, excludePlayerId)
    ) {
      return preferredLegend;
    }
    const keys = Object.keys(BrawlEngine.LEGENDS);
    return keys.find((k) => !this.isLegendTaken(room, k, excludePlayerId)) || keys[0];
  }

  makeRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return this.rooms.has(code) ? this.makeRoomCode() : code;
  }

  stopRoomLoop(room) {
    const timer = this.intervals.get(room.code);
    if (timer) {
      clearInterval(timer);
      this.intervals.delete(room.code);
    }
    room.gameState = null;
    room.p2pMatch = false;
    room.pendingEvents = [];
    room.acks = new Map();
  }

  startRoomMatch(room) {
    this.stopRoomLoop(room);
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

    this.broadcastRoom(room, {
      type: "match_started",
      stageId: room.stageId,
      stocks: room.stocks,
    });

    const stepMs = 1000 / BrawlEngine.TICK_RATE;
    let lastTime = performance.now();
    let accum = 0;
    let lastSnapTick = -1;

    const timer = setInterval(() => {
      if (!room.gameState) return;
      const now = performance.now();
      let delta = now - lastTime;
      lastTime = now;
      if (delta > stepMs * 4) delta = stepMs * 4;
      accum += delta;

      let stepped = false;
      while (accum >= stepMs) {
        accum -= stepMs;
        BrawlEngine.stepGame(room.gameState);
        stepped = true;
        if (room.gameState.events.length > 0) {
          room.pendingEvents.push(...room.gameState.events);
        }
      }

      if (!stepped) return;
      const tick = room.gameState.tick;
      const hasImmediate = room.pendingEvents.some((ev) => ev.type !== "jump" && ev.type !== "land");
      if (tick - lastSnapTick >= 2 || hasImmediate || room.gameState.matchOver) {
        lastSnapTick = tick;
        const acksObj = Object.fromEntries(room.acks);
        const snap = BrawlEngine.compactSnapshot(room.gameState, room.pendingEvents, acksObj);
        room.pendingEvents = [];
        this.broadcastRoom(room, snap);
        if (room.gameState.matchOver) {
          const id = this.intervals.get(room.code);
          if (id) {
            clearInterval(id);
            this.intervals.delete(room.code);
          }
        }
      }
    }, 16);

    this.intervals.set(room.code, timer);
  }

  leaveRoom(ws, meta) {
    if (!meta || !meta.roomCode) return;
    const room = this.rooms.get(meta.roomCode);
    meta.roomCode = null;
    try {
      ws.serializeAttachment(meta);
    } catch (_) {}
    if (!room) return;

    const wasHost = room.hostId === meta.id;
    room.players = room.players.filter((p) => p.id !== meta.id);
    const humanPlayers = room.players.filter((p) => !p.isBot);

    if (humanPlayers.length === 0) {
      this.stopRoomLoop(room);
      this.rooms.delete(room.code);
      this.persistRooms();
      return;
    }

    if (wasHost) {
      room.hostId = humanPlayers[0].id;
      if (room.p2pMatch) {
        room.p2pMatch = false;
      }
    }

    if (room.gameState) {
      const fighter = room.gameState.fighters.find((f) => f.id === meta.id);
      if (fighter) {
        fighter.eliminated = true;
        fighter.stocks = 0;
      }
    } else if (room.p2pMatch && !wasHost) {
      this.sendToClientId(room.hostId, { type: "peer_left", peerId: meta.id });
    }

    this.persistRooms();
    this.broadcastRoom(room, this.serializeRoom(room));
  }

  async fetch(request) {
    const upgradeHeader = request.headers.get("Upgrade");
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== "websocket") {
      return new Response("Expected Upgrade: websocket", { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const clientId = crypto.randomUUID().slice(0, 8);
    server.serializeAttachment({ id: clientId, roomCode: null });
    this.ctx.acceptWebSocket(server);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch (_) {
      return;
    }
    if (!msg || typeof msg.type !== "string") return;

    const meta = ws.deserializeAttachment() || { id: crypto.randomUUID().slice(0, 8), roomCode: null };

    if (msg.type === "ping") {
      this.sendToSocket(ws, { type: "pong", t: msg.t, serverTime: Date.now() });
      return;
    }

    if (msg.type === "create_room") {
      this.leaveRoom(ws, meta);
      const code = this.makeRoomCode();
      const legend = BrawlEngine.LEGENDS[msg.legend] ? msg.legend : "goku";
      const name = String(msg.name || "Player 1").slice(0, 14).trim() || "Player 1";

      const room = {
        code,
        hostId: meta.id,
        stageId: BrawlEngine.STAGES[msg.stageId] ? msg.stageId : "skyhaven",
        stocks: Math.max(1, Math.min(5, Number(msg.stocks) || 3)),
        players: [{ id: meta.id, name, legend, isBot: false, ready: true }],
        gameState: null,
        p2pMatch: false,
        pendingEvents: [],
        acks: new Map(),
      };

      this.rooms.set(code, room);
      meta.roomCode = code;
      ws.serializeAttachment(meta);
      this.persistRooms();
      this.sendToSocket(ws, { type: "welcome", id: meta.id });
      this.broadcastRoom(room, this.serializeRoom(room));
      return;
    }

    if (msg.type === "join_room") {
      const code = String(msg.code || "").toUpperCase().trim();
      const room = this.rooms.get(code);
      if (!room) {
        this.sendToSocket(ws, { type: "error", message: `Room "${code}" not found.` });
        return;
      }
      if (room.gameState || room.p2pMatch) {
        this.sendToSocket(ws, { type: "error", message: "Match already in progress." });
        return;
      }
      if (room.players.length >= MAX_PLAYERS) {
        this.sendToSocket(ws, { type: "error", message: `Room is full (max ${MAX_PLAYERS} fighters).` });
        return;
      }

      this.leaveRoom(ws, meta);
      const legend = this.pickAvailableLegend(room, msg.legend, meta.id);
      const name = String(msg.name || `Fighter ${room.players.length + 1}`).slice(0, 14).trim() || "Fighter";

      room.players.push({ id: meta.id, name, legend, isBot: false, ready: true });
      meta.roomCode = code;
      ws.serializeAttachment(meta);
      this.persistRooms();
      this.sendToSocket(ws, { type: "welcome", id: meta.id });
      this.broadcastRoom(room, this.serializeRoom(room));
      return;
    }

    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : null;
    if (!room) return;

    if (msg.type === "update_player") {
      if (room.gameState || room.p2pMatch) return;
      const p = room.players.find((pl) => pl.id === meta.id);
      if (!p) return;
      if (msg.legend && BrawlEngine.LEGENDS[msg.legend]) {
        if (this.isLegendTaken(room, msg.legend, meta.id)) {
          const owner = room.players.find((pl) => pl.id !== meta.id && pl.legend === msg.legend);
          this.sendToSocket(ws, {
            type: "error",
            message: `${BrawlEngine.LEGENDS[msg.legend].name} is locked by ${owner ? owner.name : "another player"}.`,
          });
          this.sendToSocket(ws, this.serializeRoom(room));
          return;
        }
        p.legend = msg.legend;
      }
      if (typeof msg.name === "string" && msg.name.trim()) p.name = msg.name.trim().slice(0, 14);
      this.persistRooms();
      this.broadcastRoom(room, this.serializeRoom(room));
    } else if (msg.type === "update_room") {
      if (room.hostId !== meta.id || room.gameState || room.p2pMatch) return;
      if (msg.stageId && BrawlEngine.STAGES[msg.stageId]) room.stageId = msg.stageId;
      if (msg.stocks) room.stocks = Math.max(1, Math.min(5, Number(msg.stocks) || 3));
      this.persistRooms();
      this.broadcastRoom(room, this.serializeRoom(room));
    } else if (msg.type === "add_bot") {
      if (room.hostId !== meta.id || room.gameState || room.p2pMatch || room.players.length >= MAX_PLAYERS) return;
      const botIdx = room.players.filter((p) => p.isBot).length + 1;
      const botLegend = this.pickAvailableLegend(room, null, null);
      room.players.push({
        id: `bot-${crypto.randomUUID().slice(0, 6)}`,
        name: `Bot ${botIdx}`,
        legend: botLegend,
        isBot: true,
        ready: true,
      });
      this.persistRooms();
      this.broadcastRoom(room, this.serializeRoom(room));
    } else if (msg.type === "remove_bot") {
      if (room.hostId !== meta.id || room.gameState || room.p2pMatch) return;
      const lastBotIdx = room.players.map((p) => p.isBot).lastIndexOf(true);
      if (lastBotIdx >= 0) {
        room.players.splice(lastBotIdx, 1);
        this.persistRooms();
        this.broadcastRoom(room, this.serializeRoom(room));
      }
    } else if (msg.type === "start_match") {
      if (room.hostId !== meta.id) return;
      if (room.players.length < 2) {
        this.sendToSocket(ws, { type: "error", message: "Need at least 2 fighters (invite a friend or add a Bot)." });
        return;
      }
      const seen = new Set();
      for (const p of room.players) {
        if (seen.has(p.legend) || !BrawlEngine.LEGENDS[p.legend]) {
          p.legend = this.pickAvailableLegend(room, null, p.id);
        }
        seen.add(p.legend);
      }
      if (msg.p2pHost) {
        this.stopRoomLoop(room);
        room.p2pMatch = true;
        this.persistRooms();
        this.broadcastRoom(room, {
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
        this.startRoomMatch(room);
      }
    } else if (msg.type === "return_lobby") {
      if (room.hostId !== meta.id) return;
      this.stopRoomLoop(room);
      this.persistRooms();
      this.broadcastRoom(room, this.serializeRoom(room));
    } else if (msg.type === "rtc_signal") {
      if (!msg.targetId || !msg.signal) return;
      const target = room.players.find((p) => !p.isBot && p.id === msg.targetId && p.id !== meta.id);
      if (target) {
        this.sendToClientId(target.id, { type: "rtc_signal", fromId: meta.id, signal: msg.signal });
      }
    } else if (msg.type === "rtc_relay") {
      if (!msg.targetId || !msg.payload) return;
      const target = room.players.find((p) => !p.isBot && p.id === msg.targetId && p.id !== meta.id);
      if (target) {
        this.sendToClientId(target.id, { type: "rtc_relay", fromId: meta.id, payload: msg.payload });
      }
    } else if (msg.type === "input") {
      if (!room.gameState) return;
      const fighter = room.gameState.fighters.find((f) => f.id === meta.id);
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
        const prevAck = room.acks.get(meta.id) || 0;
        if (msg.seq > prevAck) room.acks.set(meta.id, msg.seq);
      }
    }
  }

  async webSocketClose(ws) {
    try {
      this.leaveRoom(ws, ws.deserializeAttachment());
    } catch (_) {}
  }

  async webSocketError(ws) {
    try {
      this.leaveRoom(ws, ws.deserializeAttachment());
    } catch (_) {}
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const upgradeHeader = request.headers.get("Upgrade");

    if (upgradeHeader && upgradeHeader.toLowerCase() === "websocket") {
      const id = env.BRAWL_HUB.idFromName("desibrawl-arena-v1");
      const stub = env.BRAWL_HUB.get(id);
      return stub.fetch(request);
    }

    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, runtime: "cloudflare-workers" });
    }

    return env.ASSETS.fetch(request);
  },
};
