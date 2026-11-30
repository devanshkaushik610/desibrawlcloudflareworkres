(function () {
  "use strict";

  const Engine = window.BrawlEngine;
  const AudioFX = window.BrawlAudio;

  // ---------------- DOM References ----------------
  const menuScreen = document.getElementById("menu-screen");
  const arenaScreen = document.getElementById("arena-screen");
  const modeTabs = document.querySelectorAll(".mode-tab");
  const tabBodies = {
    online: document.getElementById("tab-online"),
    local2p: document.getElementById("tab-local2p"),
    bot: document.getElementById("tab-bot"),
  };

  const sharedLegendPicker = document.getElementById("shared-legend-picker");
  const legendCardGrid = document.getElementById("legend-card-grid");
  const selectedLegendLore = document.getElementById("selected-legend-lore");
  const heroSpotlight = document.getElementById("hero-spotlight");
  const heroPreviewCanvas = document.getElementById("hero-preview-canvas");
  const heroLegendName = document.getElementById("hero-legend-name");
  const heroLegendTitle = document.getElementById("hero-legend-title");
  const heroSpecialName = document.getElementById("hero-special-name");
  const heroSpecialReq = document.getElementById("hero-special-req");
  const heroSpecialDesc = document.getElementById("hero-special-desc");
  const heroStatBars = document.getElementById("hero-stat-bars");

  const openArsenalBtn = document.getElementById("open-arsenal-btn");
  const closeArsenalBtn = document.getElementById("close-arsenal-btn");
  const arsenalModal = document.getElementById("arsenal-modal");
  const arsenalGrid = document.getElementById("arsenal-grid");

  const onlineEntry = document.getElementById("online-entry");
  const onlineLobby = document.getElementById("online-lobby");
  const onlineError = document.getElementById("online-error");
  const onlineNameInput = document.getElementById("online-name");
  const joinCodeInput = document.getElementById("join-code-input");
  const createRoomBtn = document.getElementById("create-room-btn");
  const joinRoomBtn = document.getElementById("join-room-btn");

  const lobbyRoomCode = document.getElementById("lobby-room-code");
  const copyCodeBtn = document.getElementById("copy-code-btn");
  const lobbyStage = document.getElementById("lobby-stage");
  const lobbyStocks = document.getElementById("lobby-stocks");
  const lobbyRoster = document.getElementById("lobby-roster");
  const hostBotControls = document.getElementById("host-bot-controls");
  const addBotBtn = document.getElementById("add-bot-btn");
  const removeBotBtn = document.getElementById("remove-bot-btn");
  const leaveRoomBtn = document.getElementById("leave-room-btn");
  const startOnlineBtn = document.getElementById("start-online-btn");
  const waitingHostMsg = document.getElementById("waiting-host-msg");

  const p1NameInput = document.getElementById("p1-name");
  const p2NameInput = document.getElementById("p2-name");
  const p1LegendSel = document.getElementById("p1-legend");
  const p2LegendSel = document.getElementById("p2-legend");
  const localStageCards = document.getElementById("local-stage-cards");
  const localStocksSel = document.getElementById("local-stocks");
  const startLocalBtn = document.getElementById("start-local-btn");

  const botStageCards = document.getElementById("bot-stage-cards");
  const botCountSel = document.getElementById("bot-count");
  const botStocksSel = document.getElementById("bot-stocks");
  const startBotBtn = document.getElementById("start-bot-btn");

  const fighterHudCards = document.getElementById("fighter-hud-cards");
  const hudPingBadge = document.getElementById("hud-ping-badge");
  const hudStageBadge = document.getElementById("hud-stage-badge");
  const pauseBtn = document.getElementById("pause-btn");
  const muteBtn = document.getElementById("mute-btn");
  const exitMatchBtn = document.getElementById("exit-match-btn");
  const controlsStrip = document.getElementById("controls-strip");
  const canvas = document.getElementById("arena-canvas");
  const ctx = canvas.getContext("2d");

  const pauseOverlay = document.getElementById("pause-overlay");
  const resumeBtn = document.getElementById("resume-btn");
  const pauseExitBtn = document.getElementById("pause-exit-btn");

  const resultsOverlay = document.getElementById("results-overlay");
  const winnerFaceCanvas = document.getElementById("winner-face-canvas");
  const winnerHeadline = document.getElementById("winner-headline");
  const winnerSubline = document.getElementById("winner-subline");
  const resultsTable = document.getElementById("results-table");
  const rematchBtn = document.getElementById("rematch-btn");
  const backMenuBtn = document.getElementById("back-menu-btn");

  // ---------------- UI & Match State ----------------
  let selectedLegend = "goku";
  let selectedLocalStage = "skyhaven";
  let selectedBotStage = "skyhaven";
  let activeTabMode = "online";

  let activeMode = "online"; // "online" | "local2p" | "bot"
  let ws = null;
  let myClientId = null;
  let currentRoom = null;
  let pingIntervalId = null;

  let localState = null;
  let localMatchConfig = null;
  let renderState = null;
  let lastHudSignature = "";

  // WebRTC P2P + Seamless Signaling Relay State
  const ICE_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
    ],
  };

  const p2p = {
    peers: new Map(), // peerId -> { id, pc, dc, state, netType, rttMs, candQueue, retryTimer, didRestart }
    hostId: null,
    isHostMatch: false,
    hostState: null,
    hostLoopId: null,
    hostWorker: null,
    hostLastTime: 0,
    hostAccum: 0,
    hostPendingEvents: [],
    hostLastSnapTick: -1,
    hostAcks: new Map(),
    hostEdgeSeq: new Map(),
    hostPrevInput: Engine.emptyInput(),
  };

  // Online Netcode State (Prediction + Reconciliation + Snapshot Interpolation)
  const net = {
    inputSeq: 0,
    pendingInputs: [],
    lastPolledInput: Engine.emptyInput(),
    lastSentInput: Engine.emptyInput(),
    pendingEdges: { jump: false, light: false, heavy: false, special: false, dodge: false, pickup: false, down: false },
    ticksSinceSend: 0,
    predictedMe: null,
    predOffsetX: 0,
    predOffsetY: 0,
    snapshotBuffer: [],
    latestServerTick: 0,
    estimatedServerTick: 0,
    rttMs: 0,
    jitterMs: 0,
    lastSnapTime: 0,
    expectedSnapGap: 33.3,
  };

  let rafId = null;
  let heroRafId = null;
  let lastFrameTime = 0;
  let accumulator = 0;
  let resultsShown = false;
  let isPaused = false;

  const cam = { x: 0, y: 0, zoom: 0.85, shake: 0 };
  const particles = [];
  const shockwaves = [];
  const impactStars = [];
  const koBeams = [];
  const afterimages = [];
  const floatingTexts = [];
  const bgClouds = Array.from({ length: 7 }, (_, i) => ({
    x: -950 + i * 310 + Math.random() * 120,
    y: -380 + (i % 3) * 110 + Math.random() * 50,
    scale: 0.75 + Math.random() * 0.7,
    speed: 9 + Math.random() * 10,
  }));
  const bgMotes = Array.from({ length: 42 }, () => ({
    x: (Math.random() - 0.5) * 2200,
    y: (Math.random() - 0.5) * 1100,
    r: 1.5 + Math.random() * 2.5,
    phase: Math.random() * Math.PI * 2,
    isLeaf: Math.random() < 0.35,
  }));

  // ---------------- Populate Visual UI ----------------
  function drawLegendBust(bustCanvas, legend) {
    const bctx = bustCanvas.getContext("2d");
    const w = bustCanvas.width;
    const h = bustCanvas.height;
    bctx.clearRect(0, 0, w, h);

    const g = bctx.createRadialGradient(w * 0.5, h * 0.45, 4, w * 0.5, h * 0.5, w * 0.65);
    g.addColorStop(0, legend.primary + "55");
    g.addColorStop(1, "rgba(8,13,28,0)");
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, w, h);

    bctx.save();
    bctx.translate(w * 0.5, h * 0.68);
    bctx.scale(1.08, 1.08);
    drawLegendOutfit(bctx, legend.id, legend, false, 0, true);
    drawLegendHead(bctx, legend.id, legend, false, 0);
    bctx.restore();
  }

  function updateHeroSpotlight() {
    const leg = Engine.LEGENDS[selectedLegend] || Engine.LEGENDS.goku;
    const spec = Engine.SPECIAL_MOVES[leg.id];
    heroSpotlight.style.setProperty("--hero-color", leg.primary + "88");
    heroLegendName.textContent = leg.name.toUpperCase();
    heroLegendName.style.color = leg.secondary;
    heroLegendTitle.textContent = leg.title;
    selectedLegendLore.textContent = leg.lore;
    heroSpecialName.textContent = (spec ? spec.label : leg.specialName || "Special").toUpperCase();
    if (heroSpecialReq) {
      heroSpecialReq.textContent = `${spec ? spec.damageReq : 80} DMG / LIFE`;
    }
    heroSpecialDesc.textContent = leg.specialDesc || "";

    heroStatBars.innerHTML = [
      { label: "SPD", val: leg.speed, col: leg.primary },
      { label: "STR", val: leg.strength, col: leg.secondary },
      { label: "DEF", val: leg.defense, col: "#34d399" },
      { label: "DEX", val: leg.dex, col: "#fbbf24" },
    ]
      .map(
        (s) =>
          `<div class="stat-row">${s.label}<div class="stat-track"><div class="stat-fill" style="width:${s.val * 10.5}%;background:${s.col}"></div></div></div>`
      )
      .join("");
  }

  function startHeroPreviewLoop() {
    if (heroRafId) cancelAnimationFrame(heroRafId);
    const hctx = heroPreviewCanvas.getContext("2d");
    function tickPreview() {
      if (!menuScreen.classList.contains("hidden")) {
        const leg = Engine.LEGENDS[selectedLegend] || Engine.LEGENDS.goku;
        const parts = getLegendParts(leg.id, leg, false);
        const nowSec = performance.now() * 0.001;
        const w = heroPreviewCanvas.width;
        const h = heroPreviewCanvas.height;
        const bob = Math.sin(nowSec * 3.6) * 2.4;

        hctx.clearRect(0, 0, w, h);

        // Energy Aura Glow behind hero
        const aura = hctx.createRadialGradient(w * 0.5, h * 0.55, 6, w * 0.5, h * 0.55, w * 0.46);
        aura.addColorStop(0, leg.secondary + "55");
        aura.addColorStop(0.55, leg.primary + "22");
        aura.addColorStop(1, "rgba(0,0,0,0)");
        hctx.fillStyle = aura;
        hctx.beginPath();
        hctx.arc(w * 0.5, h * 0.55, w * 0.46, 0, Math.PI * 2);
        hctx.fill();

        // Rising Ki / Lightning Sparks
        for (let i = 0; i < 6; i++) {
          const t = (nowSec * 1.1 + i * 0.17) % 1;
          const sx = w * 0.5 + Math.sin(i * 2.4 + nowSec * 3) * 26;
          const sy = h * 0.85 - t * 82;
          hctx.fillStyle = leg.secondary;
          hctx.globalAlpha = (1 - t) * 0.7;
          hctx.beginPath();
          hctx.arc(sx, sy, 2.2 * (1 - t * 0.5), 0, Math.PI * 2);
          hctx.fill();
        }
        hctx.globalAlpha = 1;

        hctx.save();
        hctx.translate(w * 0.5, h * 0.62);
        hctx.scale(1.52, 1.52);

        if (parts.cape) {
          const wave = Math.sin(nowSec * 5) * 4;
          hctx.fillStyle = parts.cape;
          hctx.beginPath();
          hctx.moveTo(-8, -10 + bob);
          hctx.quadraticCurveTo(-24, -2 + wave, -26, 19 + wave);
          hctx.lineTo(-10, 14 + bob);
          hctx.closePath();
          hctx.fill();
        }

        drawArmLimb(hctx, -5, -4 + bob, 2.45 + Math.sin(nowSec * 3) * 0.08, 12, parts.sleeve, parts.cuff);

        hctx.strokeStyle = parts.pants;
        hctx.lineWidth = 7;
        hctx.lineCap = "round";
        hctx.beginPath();
        hctx.moveTo(-5, 11 + bob);
        hctx.lineTo(-8, 25);
        hctx.moveTo(5, 11 + bob);
        hctx.lineTo(8, 25);
        hctx.stroke();

        hctx.fillStyle = parts.boots;
        roundRect(hctx, -13, 22, 10, 6, 3);
        hctx.fill();
        roundRect(hctx, 3, 22, 10, 6, 3);
        hctx.fill();

        drawLegendOutfit(hctx, leg.id, leg, false, bob, false);
        drawLegendHead(hctx, leg.id, leg, false, bob);
        drawArmLimb(hctx, 5, -3 + bob, 0.35 - Math.sin(nowSec * 3) * 0.08, 13, parts.sleeve, parts.cuff);
        hctx.restore();
      }
      heroRafId = requestAnimationFrame(tickPreview);
    }
    heroRafId = requestAnimationFrame(tickPreview);
  }

  function getLockedLegendMap() {
    const locked = new Map();
    if (activeTabMode === "online" && currentRoom && Array.isArray(currentRoom.players)) {
      for (const p of currentRoom.players) {
        if (p.id !== myClientId && p.legend) {
          locked.set(p.legend, p);
        }
      }
    }
    return locked;
  }

  function renderLegendCards() {
    const legendEntries = Object.values(Engine.LEGENDS);
    const lockedMap = getLockedLegendMap();
    legendCardGrid.innerHTML = "";

    for (const leg of legendEntries) {
      const lockedBy = lockedMap.get(leg.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = `legend-card ${leg.id === selectedLegend ? "selected" : ""} ${lockedBy ? "locked" : ""}`;
      card.disabled = Boolean(lockedBy);
      card.style.setProperty("--leg-color", leg.primary);
      const specLabel = (Engine.SPECIAL_MOVES[leg.id] && Engine.SPECIAL_MOVES[leg.id].label) || leg.specialName || "Special";
      card.innerHTML = `
        <canvas class="legend-avatar" width="64" height="64"></canvas>
        <span class="legend-card-name" style="color:${leg.secondary}">${leg.name}</span>
        <span class="legend-card-spec">${escapeHtml(specLabel)}</span>
        ${lockedBy ? `<span class="legend-lock-badge">LOCKED • ${escapeHtml(lockedBy.name)}</span>` : ""}
      `;
      drawLegendBust(card.querySelector("canvas"), leg);
      card.addEventListener("click", () => {
        if (lockedBy) return;
        selectedLegend = leg.id;
        renderLegendCards();
        if (activeTabMode === "online" && currentRoom && ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "update_player", legend: selectedLegend }));
        }
      });
      legendCardGrid.appendChild(card);
    }

    updateHeroSpotlight();
  }

  function getStageThemePalette(theme) {
    switch (theme) {
      case "sakura":
        return {
          sky: ["#1e1b4b", "#be185d", "#fbcfe8", "#fce7f3"],
          sunCenter: "rgba(255, 241, 242, 0.96)",
          sunGlow: "rgba(244, 114, 182, 0.44)",
          cloud: "rgba(255, 228, 230, 0.72)",
          mountain: "rgba(131, 24, 67, 0.34)",
          hills: [
            { factor: 0.11, base: 0.72, amp: 40, col: "#9d174d" },
            { factor: 0.18, base: 0.82, amp: 32, col: "#831843" },
          ],
          tree: "rgba(244, 114, 182, 0.62)",
          leaf: "rgba(249, 168, 212, 0.8)",
          turfTop: "#f472b6",
          turfMid: "#db2777",
          woodTop: "#78350f",
          woodBot: "#451a03",
          soil: ["#6b4238", "#4a2c24", "#2e1812"],
        };
      case "sky":
        return {
          sky: ["#0369a1", "#38bdf8", "#bae6fd", "#e0f2fe"],
          sunCenter: "rgba(255, 255, 255, 0.96)",
          sunGlow: "rgba(56, 189, 248, 0.38)",
          cloud: "rgba(255, 255, 255, 0.88)",
          mountain: "rgba(14, 116, 144, 0.28)",
          hills: [
            { factor: 0.11, base: 0.75, amp: 36, col: "#0284c7" },
            { factor: 0.18, base: 0.84, amp: 28, col: "#0369a1" },
          ],
          tree: "rgba(224, 242, 254, 0.45)",
          leaf: "rgba(186, 230, 253, 0.78)",
          turfTop: "#38bdf8",
          turfMid: "#0284c7",
          woodTop: "#b45309",
          woodBot: "#78350f",
          soil: ["#7c5333", "#5c3d28", "#3b2517"],
        };
      case "sunset":
        return {
          sky: ["#1e3a8a", "#fb923c", "#fde68a", "#bbf7d0"],
          sunCenter: "rgba(255, 237, 213, 0.96)",
          sunGlow: "rgba(251, 146, 60, 0.45)",
          cloud: "rgba(255, 237, 213, 0.62)",
          mountain: "rgba(124, 45, 18, 0.36)",
          hills: [
            { factor: 0.11, base: 0.72, amp: 42, col: "#3f6212" },
            { factor: 0.18, base: 0.82, amp: 34, col: "#365314" },
          ],
          tree: "rgba(26, 46, 5, 0.5)",
          leaf: "rgba(163, 230, 53, 0.7)",
          turfTop: "#84cc16",
          turfMid: "#4d7c0f",
          woodTop: "#d97706",
          woodBot: "#78350f",
          soil: ["#7c5333", "#5c3d28", "#3b2517"],
        };
      case "highlands":
        return {
          sky: ["#0284c7", "#7dd3fc", "#dcfce7", "#a7f3d0"],
          sunCenter: "rgba(254, 249, 195, 0.95)",
          sunGlow: "rgba(253, 224, 71, 0.35)",
          cloud: "rgba(255, 255, 255, 0.78)",
          mountain: "rgba(56, 132, 128, 0.34)",
          hills: [
            { factor: 0.11, base: 0.7, amp: 46, col: "#2e8b57" },
            { factor: 0.18, base: 0.81, amp: 36, col: "#15803d" },
          ],
          tree: "rgba(20, 83, 45, 0.45)",
          leaf: "rgba(74, 222, 128, 0.65)",
          turfTop: "#34d399",
          turfMid: "#059669",
          woodTop: "#b45309",
          woodBot: "#78350f",
          soil: ["#7c5333", "#5c3d28", "#3b2517"],
        };
      case "colosseum":
        return {
          sky: ["#451a03", "#ea580c", "#fed7aa", "#fef3c7"],
          sunCenter: "rgba(254, 243, 199, 0.96)",
          sunGlow: "rgba(234, 88, 12, 0.45)",
          cloud: "rgba(255, 237, 213, 0.64)",
          mountain: "rgba(120, 53, 15, 0.38)",
          hills: [
            { factor: 0.11, base: 0.71, amp: 44, col: "#92400e" },
            { factor: 0.18, base: 0.82, amp: 34, col: "#78350f" },
          ],
          tree: "rgba(120, 53, 15, 0.48)",
          leaf: "rgba(251, 191, 36, 0.72)",
          turfTop: "#fbbf24",
          turfMid: "#d97706",
          woodTop: "#92400e",
          woodBot: "#451a03",
          soil: ["#a8a29e", "#78716c", "#44403c"],
        };
      case "citadel":
        return {
          sky: ["#090d26", "#312e81", "#4f46e5", "#c7d2fe"],
          sunCenter: "rgba(224, 231, 255, 0.92)",
          sunGlow: "rgba(99, 102, 241, 0.42)",
          cloud: "rgba(199, 210, 254, 0.42)",
          mountain: "rgba(30, 27, 75, 0.52)",
          hills: [
            { factor: 0.11, base: 0.7, amp: 48, col: "#3730a3" },
            { factor: 0.18, base: 0.82, amp: 36, col: "#1e1b4b" },
          ],
          tree: "rgba(49, 46, 129, 0.5)",
          leaf: "rgba(165, 180, 252, 0.72)",
          turfTop: "#818cf8",
          turfMid: "#4f46e5",
          woodTop: "#475569",
          woodBot: "#1e293b",
          soil: ["#64748b", "#475569", "#1e293b"],
        };
      default:
        return {
          sky: ["#1d70b8", "#60b6eb", "#d9f99d", "#86efac"],
          sunCenter: "rgba(254, 249, 195, 0.95)",
          sunGlow: "rgba(253, 224, 71, 0.35)",
          cloud: "rgba(255, 255, 255, 0.78)",
          mountain: "rgba(56, 132, 128, 0.34)",
          hills: [
            { factor: 0.11, base: 0.7, amp: 46, col: "#2e8b57" },
            { factor: 0.18, base: 0.81, amp: 36, col: "#15803d" },
          ],
          tree: "rgba(20, 83, 45, 0.45)",
          leaf: "rgba(74, 222, 128, 0.65)",
          turfTop: "#4ade80",
          turfMid: "#16a34a",
          woodTop: "#b45309",
          woodBot: "#78350f",
          soil: ["#7c5333", "#5c3d28", "#3b2517"],
        };
    }
  }

  function renderStageCards(container, currentId, onPick) {
    container.innerHTML = "";
    for (const st of Object.values(Engine.STAGES)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `stage-card ${st.id === currentId ? "selected" : ""}`;
      const pal = getStageThemePalette(st.theme);
      const sizeLabel = st.size || "MEDIUM";
      const rects = st.platforms
        .map((p) => {
          const sx = ((p.x + 620) / 1240) * 160;
          const sy = ((p.y + 230) / 480) * 44;
          const sw = (p.w / 1240) * 160;
          const sh = Math.max(3, (p.h / 480) * 44);
          if (p.solid) {
            return `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="2" fill="${pal.soil[1]}"/><rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="3" rx="1.5" fill="${pal.turfTop}"/>`;
          }
          return `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="2" fill="${pal.woodTop}"/><rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="1.5" fill="${pal.turfTop}"/>`;
        })
        .join("");
      const miniBg = `linear-gradient(180deg, ${pal.sky[0]} 0%, ${pal.sky[1]} 65%, ${pal.turfTop} 100%)`;
      btn.innerHTML = `
        <svg class="stage-mini-svg" style="background:${miniBg}" viewBox="0 0 160 44">${rects}</svg>
        <div class="stage-card-foot">
          <strong>${st.name}</strong>
          <span class="stage-size-tag ${sizeLabel.toLowerCase()}">${sizeLabel}</span>
        </div>
      `;
      btn.addEventListener("click", () => onPick(st.id));
      container.appendChild(btn);
    }
  }

  function syncLocalLegendSelects(changedSide) {
    const legendEntries = Object.values(Engine.LEGENDS);
    if (p1LegendSel.value === p2LegendSel.value) {
      const fallback = legendEntries.find((l) => l.id !== p1LegendSel.value);
      if (fallback) {
        if (changedSide === "p2") p1LegendSel.value = fallback.id;
        else p2LegendSel.value = fallback.id;
      }
    }
    const p1Val = p1LegendSel.value;
    const p2Val = p2LegendSel.value;
    for (const opt of p1LegendSel.options) {
      const leg = Engine.LEGENDS[opt.value];
      const taken = opt.value === p2Val;
      opt.disabled = taken;
      opt.textContent = `${leg.name} — ${leg.title}${taken ? " (Locked by P2)" : ""}`;
    }
    for (const opt of p2LegendSel.options) {
      const leg = Engine.LEGENDS[opt.value];
      const taken = opt.value === p1Val;
      opt.disabled = taken;
      opt.textContent = `${leg.name} — ${leg.title}${taken ? " (Locked by P1)" : ""}`;
    }
  }

  function populateSelectors() {
    const legendEntries = Object.values(Engine.LEGENDS);
    for (const sel of [p1LegendSel, p2LegendSel]) {
      sel.innerHTML = "";
      for (const leg of legendEntries) {
        const opt = document.createElement("option");
        opt.value = leg.id;
        opt.textContent = `${leg.name} — ${leg.title}`;
        sel.appendChild(opt);
      }
    }
    p2LegendSel.value = "vegeta";
    syncLocalLegendSelects("p1");
    p1LegendSel.addEventListener("change", () => syncLocalLegendSelects("p1"));
    p2LegendSel.addEventListener("change", () => syncLocalLegendSelects("p2"));

    lobbyStage.innerHTML = "";
    for (const st of Object.values(Engine.STAGES)) {
      const opt = document.createElement("option");
      opt.value = st.id;
      opt.textContent = `${st.name} (${st.size || "MEDIUM"})`;
      lobbyStage.appendChild(opt);
    }

    const weaponCards = Object.values(Engine.WEAPONS).map(
      (w) => `
      <div class="weapon-guide-card" style="border-color:${w.color}44">
        <div class="weapon-guide-head">
          <strong style="color:${w.color}">${w.label}</strong>
          <span class="weapon-tag" style="color:${w.color}">${w.tag}</span>
        </div>
        <ul class="weapon-combos-list">
          ${w.combos.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}
        </ul>
      </div>`
    );

    const specialCards = Object.values(Engine.LEGENDS).map((leg) => {
      const spec = Engine.SPECIAL_MOVES[leg.id];
      const req = spec ? spec.damageReq : 80;
      return `
      <div class="weapon-guide-card" style="border-color:${leg.secondary}55">
        <div class="weapon-guide-head">
          <strong style="color:${leg.secondary}">${escapeHtml(leg.name)}: ${escapeHtml(spec ? spec.label : leg.specialName)}</strong>
          <span class="weapon-tag" style="color:${leg.primary}">${req} DMG / LIFE</span>
        </div>
        <ul class="weapon-combos-list">
          <li>${escapeHtml(leg.specialDesc)}</li>
          <li>Usable once per heart after dealing ${req} DMG (Press I / F)</li>
        </ul>
      </div>`;
    });

    arsenalGrid.innerHTML = [...weaponCards, ...specialCards].join("");

    renderLegendCards();
    startHeroPreviewLoop();
    refreshLocalStageCards();
    refreshBotStageCards();
  }

  function refreshLocalStageCards() {
    renderStageCards(localStageCards, selectedLocalStage, (id) => {
      selectedLocalStage = id;
      refreshLocalStageCards();
    });
  }

  function refreshBotStageCards() {
    renderStageCards(botStageCards, selectedBotStage, (id) => {
      selectedBotStage = id;
      refreshBotStageCards();
    });
  }

  // ---------------- Arsenal & Pause Modals ----------------
  openArsenalBtn.addEventListener("click", () => arsenalModal.classList.remove("hidden"));
  closeArsenalBtn.addEventListener("click", () => arsenalModal.classList.add("hidden"));
  arsenalModal.addEventListener("click", (e) => {
    if (e.target === arsenalModal) arsenalModal.classList.add("hidden");
  });

  function togglePause() {
    if (arenaScreen.classList.contains("hidden") || resultsShown) return;
    isPaused = !isPaused;
    pauseOverlay.classList.toggle("hidden", !isPaused);
  }

  pauseBtn.addEventListener("click", togglePause);
  resumeBtn.addEventListener("click", () => {
    isPaused = false;
    pauseOverlay.classList.add("hidden");
  });
  pauseExitBtn.addEventListener("click", () => {
    isPaused = false;
    pauseOverlay.classList.add("hidden");
    exitToMenu();
  });

  // ---------------- Input Tracking ----------------
  const keys = new Set();

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "SELECT") return;

    if (!arenaScreen.classList.contains("hidden")) {
      if (e.code === "KeyM") {
        const muted = AudioFX.toggleMute();
        muteBtn.textContent = muted ? "🔇" : "🔊";
        return;
      }
      if (e.code === "Escape" || e.code === "KeyP") {
        togglePause();
        return;
      }
    }

    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Slash", "Quote"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  function readP1Input() {
    const singleKeyboard = activeMode !== "local2p";
    return {
      left: keys.has("KeyA") || (singleKeyboard && keys.has("ArrowLeft")),
      right: keys.has("KeyD") || (singleKeyboard && keys.has("ArrowRight")),
      up: keys.has("KeyW") || (singleKeyboard && keys.has("ArrowUp")),
      down: keys.has("KeyS") || (singleKeyboard && keys.has("ArrowDown")),
      jump: keys.has("KeyW") || (singleKeyboard && keys.has("ArrowUp")),
      jumpAlt: keys.has("Space"),
      light: keys.has("KeyJ") || (singleKeyboard && keys.has("KeyZ")),
      heavy: keys.has("KeyK") || (singleKeyboard && keys.has("KeyX")),
      special: keys.has("KeyI") || keys.has("KeyF") || (singleKeyboard && keys.has("KeyQ")),
      dodge: keys.has("KeyL") || keys.has("ShiftLeft") || (singleKeyboard && keys.has("KeyC")),
      pickup: keys.has("KeyU") || keys.has("KeyE") || (singleKeyboard && keys.has("KeyV")),
    };
  }

  function readP2Input() {
    return {
      left: keys.has("ArrowLeft"),
      right: keys.has("ArrowRight"),
      up: keys.has("ArrowUp"),
      down: keys.has("ArrowDown"),
      jump: keys.has("ArrowUp"),
      jumpAlt: keys.has("Numpad0") || keys.has("Enter"),
      light: keys.has("Comma") || keys.has("Numpad1"),
      heavy: keys.has("Period") || keys.has("Numpad2"),
      special: keys.has("Quote") || keys.has("Numpad4"),
      dodge: keys.has("Slash") || keys.has("ShiftRight") || keys.has("Numpad3"),
      pickup: keys.has("Semicolon") || keys.has("NumpadEnter"),
    };
  }

  // ---------------- Mode Tabs ----------------
  modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeTabMode = tab.dataset.mode;
      modeTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      Object.values(tabBodies).forEach((b) => b.classList.remove("active"));
      tabBodies[activeTabMode].classList.add("active");
      sharedLegendPicker.classList.toggle("hidden", activeTabMode === "local2p");
      renderLegendCards();
    });
  });

  // ---------------- WebSocket Online Client ----------------
  function showOnlineError(msg) {
    onlineError.textContent = msg;
    onlineError.classList.remove("hidden");
  }

  function clearOnlineError() {
    onlineError.classList.add("hidden");
  }

  function stopPingLoop() {
    if (pingIntervalId) {
      clearInterval(pingIntervalId);
      pingIntervalId = null;
    }
  }

  function resetNetState() {
    net.inputSeq = 0;
    net.pendingInputs = [];
    net.unackedEdges = [];
    net.lastPolledInput = Engine.emptyInput();
    net.lastSentInput = Engine.emptyInput();
    net.pendingEdges = { jump: false, light: false, heavy: false, special: false, dodge: false, pickup: false, down: false };
    net.ticksSinceSend = 0;
    net.predictedMe = null;
    net.predOffsetX = 0;
    net.predOffsetY = 0;
    net.snapshotBuffer = [];
    net.latestServerTick = 0;
    net.estimatedServerTick = 0;
    net.lastSnapTime = 0;
    net.jitterMs = 0;
  }

  function hasOpenP2PToHost() {
    if (!p2p.hostId || p2p.hostId === myClientId) return false;
    const entry = p2p.peers.get(p2p.hostId);
    return Boolean(entry && entry.dc && entry.dc.readyState === "open");
  }

  function getOpenP2PPeerCount() {
    let count = 0;
    for (const entry of p2p.peers.values()) {
      if (entry.dc && entry.dc.readyState === "open") count++;
    }
    return count;
  }

  function canUseDirectP2P() {
    if (typeof RTCPeerConnection === "undefined" || !currentRoom) return false;
    const humanPeers = currentRoom.players.filter((p) => !p.isBot && p.id !== myClientId);
    if (humanPeers.length === 0) return false;
    return humanPeers.every((p) => {
      const entry = p2p.peers.get(p.id);
      return Boolean(entry && entry.dc && entry.dc.readyState === "open");
    });
  }

  function inspectPeerTransport(entry) {
    if (!entry || !entry.pc || typeof entry.pc.getStats !== "function") return;
    entry.pc
      .getStats()
      .then((stats) => {
        for (const r of stats.values()) {
          let pair = null;
          if (r.type === "transport" && r.selectedCandidatePairId) {
            pair = stats.get(r.selectedCandidatePairId);
          } else if (r.type === "candidate-pair" && (r.selected || (r.nominated && r.state === "succeeded"))) {
            pair = r;
          }
          if (pair) {
            const local = stats.get(pair.localCandidateId);
            const remote = stats.get(pair.remoteCandidateId);
            const cType = (local && local.candidateType) || "";
            const rType = (remote && remote.candidateType) || "";
            entry.netType = cType === "host" && (rType === "host" || rType === "") ? "LAN" : "UDP";
            updatePingBadge();
            if (currentRoom) renderLobby(currentRoom);
            break;
          }
        }
      })
      .catch(() => {});
  }

  function updatePingBadge() {
    if (activeMode !== "online") {
      hudPingBadge.classList.add("hidden");
      return;
    }
    hudPingBadge.classList.remove("hidden");
    hudPingBadge.classList.remove("warn", "bad");

    if (p2p.isHostMatch) {
      const openCount = getOpenP2PPeerCount();
      const totalPeers = p2p.peers.size;
      if (totalPeers === 0 || openCount === totalPeers) {
        hudPingBadge.textContent = "HOST • P2P LAN";
      } else {
        hudPingBadge.textContent = `HOST • ${openCount}/${totalPeers} P2P`;
        hudPingBadge.classList.add("warn");
      }
      return;
    }

    const rtt = Math.round(net.rttMs);
    const viaP2P = p2p.hostId && hasOpenP2PToHost();
    const hostEntry = p2p.hostId ? p2p.peers.get(p2p.hostId) : null;
    const p2pTag = hostEntry && hostEntry.netType === "LAN" ? "P2P LAN" : "P2P";
    const prefix = viaP2P ? p2pTag : p2p.hostId ? "RELAY" : "SERVER";
    hudPingBadge.textContent = rtt > 0 ? `${prefix} ${rtt}ms` : `${prefix} --ms`;
    if (rtt >= 165) hudPingBadge.classList.add("bad");
    else if (rtt >= 95 || (p2p.hostId && !viaP2P)) hudPingBadge.classList.add("warn");
  }

  function stopHostMatchLoop() {
    if (p2p.hostLoopId) {
      clearInterval(p2p.hostLoopId);
      p2p.hostLoopId = null;
    }
    if (p2p.hostWorker) {
      try {
        p2p.hostWorker.terminate();
      } catch (_) {}
      p2p.hostWorker = null;
    }
    p2p.isHostMatch = false;
    p2p.hostState = null;
    p2p.hostPendingEvents = [];
    p2p.hostLastSnapTick = -1;
    p2p.hostAcks.clear();
    p2p.hostEdgeSeq.clear();
    p2p.hostPrevInput = Engine.emptyInput();
  }

  function cleanupPeer(peerId) {
    const entry = p2p.peers.get(peerId);
    if (!entry) return;
    if (entry.retryTimer) clearTimeout(entry.retryTimer);
    try {
      if (entry.dc) entry.dc.close();
    } catch (_) {}
    try {
      if (entry.pc) entry.pc.close();
    } catch (_) {}
    p2p.peers.delete(peerId);
  }

  function closeAllPeers() {
    for (const id of Array.from(p2p.peers.keys())) {
      cleanupPeer(id);
    }
    p2p.hostId = null;
  }

  function sendToPeer(targetId, payload) {
    const entry = p2p.peers.get(targetId);
    if (entry && entry.dc && entry.dc.readyState === "open") {
      try {
        entry.dc.send(typeof payload === "string" ? payload : JSON.stringify(payload));
        return "p2p";
      } catch (_) {}
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
      ws.send(JSON.stringify({ type: "rtc_relay", targetId, payload: parsed }));
      return "relay";
    }
    return "none";
  }

  function bindDataChannel(entry, dc) {
    entry.dc = dc;
    dc.onopen = () => {
      if (entry.retryTimer) {
        clearTimeout(entry.retryTimer);
        entry.retryTimer = null;
      }
      entry.state = "open";
      inspectPeerTransport(entry);
      updatePingBadge();
      if (currentRoom) renderLobby(currentRoom);
      if (p2p.hostId && p2p.hostId !== myClientId && entry.id === p2p.hostId) {
        net.rttMs = 0;
        sendToPeer(entry.id, { type: "p2p_ping", t: performance.now() });
      }
    };
    dc.onclose = () => {
      entry.state = "closed";
      updatePingBadge();
      if (currentRoom) renderLobby(currentRoom);
    };
    dc.onerror = () => {
      entry.state = "relay";
      updatePingBadge();
    };
    dc.onmessage = (evt) => {
      try {
        handleDirectMessage(entry.id, JSON.parse(evt.data));
      } catch (_) {}
    };
  }

  function getOrCreatePeer(peerId, isInitiator) {
    const existing = p2p.peers.get(peerId);
    if (existing) return existing;
    if (typeof RTCPeerConnection === "undefined") return null;

    const pc = new RTCPeerConnection(ICE_CONFIG);
    const entry = {
      id: peerId,
      pc,
      dc: null,
      state: "connecting",
      netType: "UDP",
      rttMs: 0,
      candQueue: [],
      retryTimer: null,
      didRestart: false,
    };
    p2p.peers.set(peerId, entry);

    pc.onicecandidate = (ev) => {
      if (ev.candidate && ev.candidate.candidate && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: "rtc_signal",
            targetId: peerId,
            signal: { candidate: ev.candidate },
          })
        );
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
        inspectPeerTransport(entry);
      } else if (pc.iceConnectionState === "failed" || pc.iceConnectionState === "disconnected") {
        entry.state = "relay";
        updatePingBadge();
        if (currentRoom) renderLobby(currentRoom);
      }
    };

    if (isInitiator) {
      const dc = pc.createDataChannel("desibrawl", { ordered: false, maxRetransmits: 0 });
      bindDataChannel(entry, dc);
      const sendOffer = (iceRestart = false) => {
        pc.createOffer({ iceRestart })
          .then((offer) => pc.setLocalDescription(offer))
          .then(() => {
            if (ws && ws.readyState === WebSocket.OPEN && pc.localDescription) {
              ws.send(
                JSON.stringify({
                  type: "rtc_signal",
                  targetId: peerId,
                  signal: { sdp: pc.localDescription },
                })
              );
            }
          })
          .catch(() => {});
      };
      sendOffer(false);

      // Watchdog: if P2P hasn't opened within 3s, retry ICE once; after 6.5s mark relay fallback
      entry.retryTimer = setTimeout(() => {
        if (!entry.dc || entry.dc.readyState !== "open") {
          if (!entry.didRestart && pc.signalingState !== "closed") {
            entry.didRestart = true;
            sendOffer(true);
            entry.retryTimer = setTimeout(() => {
              if (!entry.dc || entry.dc.readyState !== "open") {
                entry.state = "relay";
                if (currentRoom) renderLobby(currentRoom);
              }
            }, 3500);
          } else {
            entry.state = "relay";
            if (currentRoom) renderLobby(currentRoom);
          }
        }
      }, 3000);
    } else {
      pc.ondatachannel = (ev) => {
        bindDataChannel(entry, ev.channel);
      };
    }

    return entry;
  }

  async function handleRtcSignal(fromId, signal) {
    if (!signal || typeof RTCPeerConnection === "undefined") return;
    const isOffer = signal.sdp && signal.sdp.type === "offer";
    const entry = isOffer ? getOrCreatePeer(fromId, false) : p2p.peers.get(fromId);
    if (!entry) return;
    const pc = entry.pc;

    try {
      if (signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        while (entry.candQueue.length > 0) {
          const c = entry.candQueue.shift();
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        if (signal.sdp.type === "offer") {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (ws && ws.readyState === WebSocket.OPEN && pc.localDescription) {
            ws.send(
              JSON.stringify({
                type: "rtc_signal",
                targetId: fromId,
                signal: { sdp: pc.localDescription },
              })
            );
          }
        }
      } else if (signal.candidate) {
        if (pc.remoteDescription && pc.remoteDescription.type) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
        } else {
          entry.candQueue.push(signal.candidate);
        }
      }
    } catch (_) {}
  }

  function syncLobbyPeers(room) {
    if (!room || !myClientId || typeof RTCPeerConnection === "undefined") return;
    p2p.hostId = room.hostId;
    if (room.hostId === myClientId) {
      const humanPeerIds = new Set(room.players.filter((p) => !p.isBot && p.id !== myClientId).map((p) => p.id));
      for (const existingId of Array.from(p2p.peers.keys())) {
        if (!humanPeerIds.has(existingId)) cleanupPeer(existingId);
      }
      for (const pid of humanPeerIds) {
        if (!p2p.peers.has(pid)) {
          getOrCreatePeer(pid, true);
        }
      }
    } else {
      for (const existingId of Array.from(p2p.peers.keys())) {
        if (existingId !== room.hostId) cleanupPeer(existingId);
      }
    }
  }

  function applyPeerInputToHost(fromId, msg) {
    if (!p2p.hostState || !msg || !msg.input) return;
    const fighter = p2p.hostState.fighters.find((f) => f.id === fromId);
    if (!fighter) return;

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

    if (Array.isArray(msg.edgeItems)) {
      let lastEdgeSeq = p2p.hostEdgeSeq.get(fromId) || 0;
      for (const item of msg.edgeItems) {
        if (!item || typeof item.seq !== "number" || item.seq <= lastEdgeSeq || !item.edges) continue;
        lastEdgeSeq = item.seq;
        const prevEdges = fighter.pendingEdges || {};
        fighter.pendingEdges = {
          jump: Boolean(prevEdges.jump || item.edges.jump),
          light: Boolean(prevEdges.light || item.edges.light),
          heavy: Boolean(prevEdges.heavy || item.edges.heavy),
          special: Boolean(prevEdges.special || item.edges.special),
          dodge: Boolean(prevEdges.dodge || item.edges.dodge),
          pickup: Boolean(prevEdges.pickup || item.edges.pickup),
          down: Boolean(prevEdges.down || item.edges.down),
        };
      }
      p2p.hostEdgeSeq.set(fromId, lastEdgeSeq);
    }

    if (typeof msg.seq === "number") {
      const prevAck = p2p.hostAcks.get(fromId) || 0;
      if (msg.seq > prevAck) p2p.hostAcks.set(fromId, msg.seq);
    }
  }

  function handleDirectMessage(fromId, msg) {
    if (!msg || typeof msg.type !== "string") return;
    if (msg.type === "p2p_ping") {
      sendToPeer(fromId, { type: "p2p_pong", t: msg.t });
    } else if (msg.type === "p2p_pong") {
      if (fromId === p2p.hostId) {
        const sample = Math.max(1, performance.now() - msg.t);
        net.rttMs = net.rttMs === 0 ? sample : net.rttMs * 0.65 + sample * 0.35;
        updatePingBadge();
      }
    } else if (msg.type === "input") {
      if (p2p.isHostMatch) applyPeerInputToHost(fromId, msg);
    } else if (msg.type === "snapshot") {
      if (!p2p.isHostMatch && fromId === p2p.hostId) {
        applyNetworkSnapshot(msg);
      }
    }
  }

  function startHostMatchLoop(matchMeta) {
    stopHostMatchLoop();
    p2p.isHostMatch = true;
    p2p.hostId = myClientId;
    p2p.hostState = Engine.createGameState({
      stageId: matchMeta.stageId,
      stocks: matchMeta.stocks,
      players: matchMeta.players,
    });
    renderState = p2p.hostState;
    p2p.hostLastTime = performance.now();
    p2p.hostAccum = 0;

    const stepMs = 1000 / Engine.TICK_RATE;
    const stepHostTick = () => {
      if (!p2p.hostState) return;
      const now = performance.now();
      let delta = now - p2p.hostLastTime;
      p2p.hostLastTime = now;
      if (delta > stepMs * 4) delta = stepMs * 4;
      p2p.hostAccum += delta;

      let stepped = false;
      while (p2p.hostAccum >= stepMs) {
        p2p.hostAccum -= stepMs;
        const hostFighter = p2p.hostState.fighters.find((f) => f.id === myClientId);
        if (hostFighter) {
          const curInp = isPaused ? Engine.emptyInput() : readP1Input();
          const prev = p2p.hostPrevInput;
          const prevEdges = hostFighter.pendingEdges || {};
          hostFighter.input = curInp;
          hostFighter.pendingEdges = {
            jump: Boolean(prevEdges.jump || (curInp.jump && !prev.jump) || (curInp.jumpAlt && !prev.jumpAlt)),
            light: Boolean(prevEdges.light || (curInp.light && !prev.light)),
            heavy: Boolean(prevEdges.heavy || (curInp.heavy && !prev.heavy)),
            special: Boolean(prevEdges.special || (curInp.special && !prev.special)),
            dodge: Boolean(prevEdges.dodge || (curInp.dodge && !prev.dodge)),
            pickup: Boolean(prevEdges.pickup || (curInp.pickup && !prev.pickup)),
            down: Boolean(prevEdges.down || (curInp.down && !prev.down)),
          };
          p2p.hostPrevInput = { ...curInp };
        }

        Engine.stepGame(p2p.hostState);
        stepped = true;
        if (p2p.hostState.events.length > 0) {
          processGameEvents(p2p.hostState.events);
          p2p.hostPendingEvents.push(...p2p.hostState.events);
        }
      }

      if (!stepped) return;
      const tick = p2p.hostState.tick;
      const hasImmediate = p2p.hostPendingEvents.some((ev) => ev.type !== "jump" && ev.type !== "land");
      if (tick - p2p.hostLastSnapTick >= 2 || hasImmediate || p2p.hostState.matchOver) {
        p2p.hostLastSnapTick = tick;
        const acksObj = Object.fromEntries(p2p.hostAcks);
        const snap = Engine.compactSnapshot(p2p.hostState, p2p.hostPendingEvents, acksObj);
        p2p.hostPendingEvents = [];
        const encoded = JSON.stringify(snap);
        for (const f of p2p.hostState.fighters) {
          if (!f.isBot && f.id !== myClientId) {
            sendToPeer(f.id, encoded);
          }
        }
      }
    };

    try {
      const blob = new Blob(["setInterval(() => postMessage(1), 8);"], { type: "application/javascript" });
      const workerUrl = URL.createObjectURL(blob);
      p2p.hostWorker = new Worker(workerUrl);
      URL.revokeObjectURL(workerUrl);
      p2p.hostWorker.onmessage = stepHostTick;
    } catch (_) {
      p2p.hostLoopId = setInterval(stepHostTick, 8);
    }
  }

  function connectAndSend(payload) {
    clearOnlineError();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return;
    }

    if (window.location.protocol === "file:") {
      showOnlineError("Online mode requires running `node server.js` and opening http://localhost:3000.");
      return;
    }

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${window.location.host}`;
    ws = new WebSocket(url);

    ws.addEventListener("open", () => {
      ws.send(JSON.stringify(payload));
      ws.send(JSON.stringify({ type: "ping", t: performance.now() }));
      stopPingLoop();
      pingIntervalId = setInterval(() => {
        if (hasOpenP2PToHost()) {
          sendToPeer(p2p.hostId, { type: "p2p_ping", t: performance.now() });
        } else if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping", t: performance.now() }));
        }
      }, 1400);
    });
    ws.addEventListener("message", (evt) => {
      try {
        handleServerMessage(JSON.parse(evt.data));
      } catch (_) {}
    });
    ws.addEventListener("error", () => {
      showOnlineError("Could not connect to server. Make sure `node server.js` is running.");
    });
    ws.addEventListener("close", () => {
      stopPingLoop();
      stopHostMatchLoop();
      closeAllPeers();
      ws = null;
      if (activeMode === "online" && !arenaScreen.classList.contains("hidden")) {
        exitToMenu();
        showOnlineError("Disconnected from server.");
      }
    });
  }

  function handleServerMessage(msg) {
    if (msg.type === "welcome") {
      myClientId = msg.id;
    } else if (msg.type === "pong") {
      if (!hasOpenP2PToHost()) {
        const sample = Math.max(1, performance.now() - msg.t);
        net.rttMs = net.rttMs === 0 ? sample : net.rttMs * 0.7 + sample * 0.3;
        updatePingBadge();
      }
    } else if (msg.type === "error") {
      showOnlineError(msg.message);
    } else if (msg.type === "rtc_signal") {
      handleRtcSignal(msg.fromId, msg.signal);
    } else if (msg.type === "rtc_relay") {
      handleDirectMessage(msg.fromId, msg.payload);
    } else if (msg.type === "peer_left") {
      cleanupPeer(msg.peerId);
      if (p2p.isHostMatch && p2p.hostState) {
        const gone = p2p.hostState.fighters.find((f) => f.id === msg.peerId);
        if (gone) {
          gone.eliminated = true;
          gone.stocks = 0;
        }
      }
    } else if (msg.type === "room_state") {
      currentRoom = msg;
      syncLobbyPeers(msg);
      renderLobby(msg);
      if (!msg.inGame && !arenaScreen.classList.contains("hidden")) {
        stopHostMatchLoop();
        arenaScreen.classList.add("hidden");
        menuScreen.classList.remove("hidden");
        stopRenderLoop();
      }
    } else if (msg.type === "match_started") {
      activeMode = "online";
      resetNetState();
      if (msg.p2pHostId) {
        p2p.hostId = msg.p2pHostId;
        if (msg.p2pHostId === myClientId) {
          startHostMatchLoop(msg);
        } else {
          stopHostMatchLoop();
          sendToPeer(p2p.hostId, { type: "p2p_ping", t: performance.now() });
        }
      } else {
        p2p.hostId = null;
        stopHostMatchLoop();
      }
      enterArena(msg.stageId);
    } else if (msg.type === "snapshot") {
      if (!p2p.isHostMatch) applyNetworkSnapshot(msg);
    }
  }

  function renderLobby(room) {
    onlineEntry.classList.add("hidden");
    onlineLobby.classList.remove("hidden");
    lobbyRoomCode.textContent = room.code;

    const me = room.players.find((pl) => pl.id === myClientId);
    if (me && me.legend && Engine.LEGENDS[me.legend]) {
      selectedLegend = me.legend;
    }
    renderLegendCards();

    const isHost = room.hostId === myClientId;
    lobbyStage.value = room.stageId;
    lobbyStocks.value = String(room.stocks);
    lobbyStage.disabled = !isHost;
    lobbyStocks.disabled = !isHost;

    hostBotControls.classList.toggle("hidden", !isHost);
    startOnlineBtn.classList.toggle("hidden", !isHost);
    waitingHostMsg.classList.toggle("hidden", isHost);

    const maxSlots = room.maxPlayers || 6;
    const slotsHtml = [];
    for (let i = 0; i < maxSlots; i++) {
      const p = room.players[i];
      if (!p) {
        slotsHtml.push(`<div class="roster-slot empty">Open Slot</div>`);
      } else {
        const leg = Engine.LEGENDS[p.legend] || Engine.LEGENDS.goku;
        let badge = p.id === room.hostId ? "HOST" : p.isBot ? "AI BOT" : "PLAYER";
        let badgeCls = "";
        if (!p.isBot && p.id !== room.hostId) {
          const entry = p.id === myClientId ? p2p.peers.get(room.hostId) : p2p.peers.get(p.id);
          if (entry && entry.dc && entry.dc.readyState === "open") {
            badge = entry.netType === "LAN" ? "P2P LAN" : "P2P DIRECT";
            badgeCls = " p2p";
          } else if (entry && entry.state === "connecting") {
            badge = "CHECKING P2P";
            badgeCls = " wait";
          } else if (entry && entry.state === "relay") {
            badge = "SERVER MODE";
          }
        }
        slotsHtml.push(`
          <div class="roster-slot" style="border-color:${leg.primary}66">
            <div class="roster-head">
              <span><span class="swatch" style="background:${leg.primary}"></span> ${escapeHtml(p.name)}</span>
              <span class="roster-tag${badgeCls}">${badge}</span>
            </div>
            <span style="font-size:0.78rem;color:#94a3b8">${leg.name} • ${leg.title}</span>
          </div>
        `);
      }
    }
    lobbyRoster.innerHTML = slotsHtml.join("");
  }

  function cloneFighterForPrediction(sf) {
    const moveDef = sf.attack ? Engine.getMoveDef(sf.legendId, sf.weapon, sf.attack.moveName) : null;
    return {
      id: sf.id,
      slot: sf.slot,
      name: sf.name,
      legendId: sf.legendId,
      isBot: sf.isBot,
      x: sf.x,
      y: sf.y,
      vx: sf.vx,
      vy: sf.vy,
      w: 38,
      h: 56,
      facing: sf.facing,
      grounded: sf.grounded,
      wallDir: sf.wallDir,
      jumpsLeft: sf.jumpsLeft !== undefined ? sf.jumpsLeft : 2,
      hasRecovery: sf.hasRecovery !== undefined ? sf.hasRecovery : true,
      dropThroughTimer: 0,
      coyoteTimer: sf.grounded ? 0.11 : 0,
      jumpBufferTimer: 0,
      damage: sf.damage,
      stocks: sf.stocks,
      kos: sf.kos,
      deaths: sf.deaths,
      damageDealt: sf.damageDealt,
      lifeDamageDealt: sf.lifeDamageDealt || 0,
      specialUsedThisLife: Boolean(sf.specialUsedThisLife),
      comboCount: sf.comboCount,
      comboTimer: 0,
      maxCombo: sf.maxCombo,
      weapon: sf.weapon,
      invulnTimer: sf.invulnTimer,
      respawnTimer: sf.respawnTimer,
      hitstunTimer: sf.hitstunTimer,
      dodgeTimer: sf.dodgeTimer,
      dodgeCooldown: sf.dodgeCooldown !== undefined ? sf.dodgeCooldown : 0,
      specialCooldown: sf.specialCooldown !== undefined ? sf.specialCooldown : 0,
      flashTimer: sf.flashTimer,
      eliminated: sf.eliminated,
      attack:
        sf.attack && moveDef
          ? {
              moveName: sf.attack.moveName,
              move: moveDef,
              elapsed: sf.attack.elapsed,
              hitTargets: [],
              spawned: true,
              multiStep: 0,
            }
          : null,
      input: Engine.emptyInput(),
      prevInput: { ...net.lastPolledInput },
      pendingEdges: null,
      bufferedAction: null,
    };
  }

  function applyNetworkSnapshot(snap) {
    const now = performance.now();
    if (net.lastSnapTime > 0) {
      const gap = now - net.lastSnapTime;
      const dev = Math.abs(gap - net.expectedSnapGap);
      net.jitterMs = net.jitterMs * 0.82 + dev * 0.18;
    }
    net.lastSnapTime = now;

    if (snap.tick <= net.latestServerTick && net.snapshotBuffer.length > 0) {
      return;
    }

    net.snapshotBuffer.push(snap);
    if (net.snapshotBuffer.length > 16) {
      net.snapshotBuffer.shift();
    }
    net.latestServerTick = snap.tick;
    if (net.estimatedServerTick === 0 || Math.abs(snap.tick - net.estimatedServerTick) > 10) {
      net.estimatedServerTick = snap.tick;
    } else {
      net.estimatedServerTick = net.estimatedServerTick * 0.75 + snap.tick * 0.25;
    }

    // Reconcile local predicted fighter with authoritative server snapshot
    const serverMe = snap.fighters.find((f) => f.id === myClientId);
    if (serverMe) {
      const ackSeq = (snap.acks && snap.acks[myClientId]) || 0;
      while (net.pendingInputs.length > 0 && net.pendingInputs[0].seq <= ackSeq) {
        net.pendingInputs.shift();
      }
      while (net.unackedEdges.length > 0 && net.unackedEdges[0].seq <= ackSeq) {
        net.unackedEdges.shift();
      }

      const oldX = net.predictedMe ? net.predictedMe.x : serverMe.x;
      const oldY = net.predictedMe ? net.predictedMe.y : serverMe.y;
      const reconciled = cloneFighterForPrediction(serverMe);

      if (snap.countdown <= 0 && !snap.matchOver && !serverMe.eliminated && serverMe.respawnTimer <= 0 && serverMe.hitstunTimer <= 0) {
        for (const pi of net.pendingInputs) {
          reconciled.input = { ...pi.input };
          Engine.stepFighterPrediction(reconciled, snap.stageId);
        }
      }

      const errX = oldX - reconciled.x;
      const errY = oldY - reconciled.y;
      const errDist = Math.hypot(errX, errY);
      if (errDist > 85 || serverMe.respawnTimer > 0 || serverMe.hitstunTimer > 0) {
        net.predOffsetX = 0;
        net.predOffsetY = 0;
      } else if (errDist > 1.5) {
        net.predOffsetX = Math.max(-45, Math.min(45, net.predOffsetX + errX));
        net.predOffsetY = Math.max(-45, Math.min(45, net.predOffsetY + errY));
      }
      net.predictedMe = reconciled;
    }

    if (snap.events && snap.events.length > 0) {
      processGameEvents(snap.events);
    }
  }

  function buildInterpolatedState() {
    const buf = net.snapshotBuffer;
    if (buf.length === 0) return null;

    const latest = buf[buf.length - 1];
    if (buf.length === 1) return latest;

    const interpTicks = Math.max(2.2, Math.min(7.5, 2.4 + net.rttMs * 0.012 + net.jitterMs * 0.04));
    const renderTick = net.estimatedServerTick - interpTicks;

    let s0 = buf[0];
    let s1 = latest;
    for (let i = 0; i < buf.length - 1; i++) {
      if (buf[i].tick <= renderTick && buf[i + 1].tick >= renderTick) {
        s0 = buf[i];
        s1 = buf[i + 1];
        break;
      }
    }
    if (renderTick >= latest.tick) {
      s0 = buf[buf.length - 2];
      s1 = latest;
    }

    const span = Math.max(1, s1.tick - s0.tick);
    const alpha = Math.max(0, Math.min(1.2, (renderTick - s0.tick) / span));

    const fighters = s1.fighters.map((f1) => {
      if (
        f1.id === myClientId &&
        net.predictedMe &&
        !f1.eliminated &&
        f1.respawnTimer <= 0 &&
        f1.hitstunTimer <= 0 &&
        latest.countdown <= 0
      ) {
        return {
          ...f1,
          x: net.predictedMe.x + net.predOffsetX,
          y: net.predictedMe.y + net.predOffsetY,
          vx: net.predictedMe.vx,
          vy: net.predictedMe.vy,
          facing: net.predictedMe.facing,
          grounded: net.predictedMe.grounded,
          wallDir: net.predictedMe.wallDir,
          dodgeTimer: net.predictedMe.dodgeTimer,
          specialCooldown: net.predictedMe.specialCooldown,
          attack: net.predictedMe.attack
            ? { moveName: net.predictedMe.attack.moveName, elapsed: net.predictedMe.attack.elapsed }
            : null,
        };
      }

      const f0 = s0.fighters.find((o) => o.id === f1.id);
      if (!f0 || f1.respawnTimer > 0 || f0.respawnTimer > 0 || Math.hypot(f1.x - f0.x, f1.y - f0.y) > 220) {
        return f1;
      }
      return {
        ...f1,
        x: f0.x + (f1.x - f0.x) * alpha,
        y: f0.y + (f1.y - f0.y) * alpha,
      };
    });

    const thrownWeapons = (s1.thrownWeapons || []).map((t1) => {
      const t0 = (s0.thrownWeapons || []).find((o) => o.id === t1.id);
      if (!t0) return t1;
      return {
        ...t1,
        x: t0.x + (t1.x - t0.x) * alpha,
        y: t0.y + (t1.y - t0.y) * alpha,
        rot: t0.rot + (t1.rot - t0.rot) * alpha,
      };
    });

    const specials = (s1.specials || []).map((sp1) => {
      const sp0 = (s0.specials || []).find((o) => o.id === sp1.id);
      if (!sp0) return sp1;
      return {
        ...sp1,
        x: sp0.x + (sp1.x - sp0.x) * alpha,
        y: sp0.y + (sp1.y - sp0.y) * alpha,
        range: sp0.range + (sp1.range - sp0.range) * alpha,
      };
    });

    return {
      ...latest,
      fighters,
      thrownWeapons,
      specials,
    };
  }

  // ---------------- Lobby & Match Starters ----------------
  createRoomBtn.addEventListener("click", () => {
    connectAndSend({
      type: "create_room",
      name: onlineNameInput.value,
      legend: selectedLegend,
      stageId: "skyhaven",
      stocks: 3,
    });
  });

  joinRoomBtn.addEventListener("click", () => {
    const code = joinCodeInput.value.trim().toUpperCase();
    if (code.length < 4) {
      showOnlineError("Enter a 4-character room code.");
      return;
    }
    connectAndSend({
      type: "join_room",
      code,
      name: onlineNameInput.value,
      legend: selectedLegend,
    });
  });

  copyCodeBtn.addEventListener("click", () => {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
    copyCodeBtn.textContent = "COPIED";
    setTimeout(() => (copyCodeBtn.textContent = "COPY"), 1200);
  });

  lobbyStage.addEventListener("change", () => connectAndSend({ type: "update_room", stageId: lobbyStage.value }));
  lobbyStocks.addEventListener("change", () => connectAndSend({ type: "update_room", stocks: Number(lobbyStocks.value) }));
  addBotBtn.addEventListener("click", () => connectAndSend({ type: "add_bot" }));
  removeBotBtn.addEventListener("click", () => connectAndSend({ type: "remove_bot" }));
  startOnlineBtn.addEventListener("click", () =>
    connectAndSend({ type: "start_match", p2pHost: canUseDirectP2P() })
  );

  leaveRoomBtn.addEventListener("click", () => {
    stopHostMatchLoop();
    closeAllPeers();
    if (ws) ws.close();
    currentRoom = null;
    onlineLobby.classList.add("hidden");
    onlineEntry.classList.remove("hidden");
    renderLegendCards();
  });

  startLocalBtn.addEventListener("click", () => {
    syncLocalLegendSelects("p1");
    activeMode = "local2p";
    localMatchConfig = {
      stageId: selectedLocalStage,
      stocks: Number(localStocksSel.value) || 3,
      players: [
        { id: "p1", name: p1NameInput.value.trim() || "Player 1", legend: p1LegendSel.value, isBot: false },
        { id: "p2", name: p2NameInput.value.trim() || "Player 2", legend: p2LegendSel.value, isBot: false },
      ],
    };
    startLocalGame();
  });

  startBotBtn.addEventListener("click", () => {
    activeMode = "bot";
    const botTotal = Number(botCountSel.value) || 1;
    const legendKeys = Object.keys(Engine.LEGENDS).filter((id) => id !== selectedLegend);
    const players = [{ id: "p1", name: "You", legend: selectedLegend, isBot: false }];
    for (let i = 0; i < botTotal; i++) {
      players.push({
        id: `bot-${i + 1}`,
        name: `Bot ${i + 1}`,
        legend: legendKeys[i % legendKeys.length],
        isBot: true,
      });
    }
    localMatchConfig = {
      stageId: selectedBotStage,
      stocks: Number(botStocksSel.value) || 3,
      players,
    };
    startLocalGame();
  });

  function startLocalGame() {
    localState = Engine.createGameState(localMatchConfig);
    renderState = localState;
    enterArena(localMatchConfig.stageId);
  }

  function enterArena(stageId) {
    resultsShown = false;
    isPaused = false;
    lastHudSignature = "";
    pauseOverlay.classList.add("hidden");
    resultsOverlay.classList.add("hidden");
    particles.length = 0;
    shockwaves.length = 0;
    impactStars.length = 0;
    koBeams.length = 0;
    afterimages.length = 0;
    floatingTexts.length = 0;
    cam.x = 0;
    cam.y = -20;
    cam.zoom = 0.85;
    cam.shake = 0;

    updatePingBadge();

    const st = Engine.STAGES[stageId] || Engine.STAGES.skyhaven;
    hudStageBadge.textContent =
      activeMode === "online" && currentRoom ? `${st.name} • ROOM ${currentRoom.code}` : st.name;

    if (activeMode === "local2p") {
      controlsStrip.innerHTML = `
        <span><strong>P1:</strong> <kbd>WASD</kbd> Move • <kbd>J</kbd> Light • <kbd>K</kbd> Heavy • <kbd>I</kbd>/<kbd>F</kbd> Special • <kbd>L</kbd> Dodge • <kbd>U</kbd> Grab</span>
        <span><strong>P2:</strong> <kbd>Arrows</kbd> Move • <kbd>,</kbd> Light • <kbd>.</kbd> Heavy • <kbd>'</kbd> Special • <kbd>/</kbd> Dodge • <kbd>;</kbd> Grab</span>
      `;
    } else {
      controlsStrip.innerHTML = `
        <span><kbd>A</kbd><kbd>D</kbd> Move</span>
        <span><kbd>W</kbd>/<kbd>Space</kbd> 3x Jump</span>
        <span><kbd>S</kbd> Drop</span>
        <span><kbd>J</kbd> Light Combo</span>
        <span><kbd>K</kbd> Heavy / Recovery</span>
        <span><kbd>I</kbd>/<kbd>F</kbd> Special Move</span>
        <span><kbd>L</kbd> Dodge</span>
        <span><kbd>U</kbd>/<kbd>E</kbd> Grab &amp; Throw</span>
        <span><kbd>P</kbd> Pause</span>
      `;
    }

    menuScreen.classList.add("hidden");
    arenaScreen.classList.remove("hidden");
    resizeCanvas();
    startRenderLoop();
  }

  function exitToMenu() {
    stopRenderLoop();
    stopHostMatchLoop();
    closeAllPeers();
    isPaused = false;
    pauseOverlay.classList.add("hidden");
    arenaScreen.classList.add("hidden");
    menuScreen.classList.remove("hidden");
    localState = null;
    renderState = null;
    resetNetState();
    if (activeMode === "online" && ws) {
      ws.close();
      currentRoom = null;
      onlineLobby.classList.add("hidden");
      onlineEntry.classList.remove("hidden");
    }
  }

  exitMatchBtn.addEventListener("click", exitToMenu);
  backMenuBtn.addEventListener("click", () => {
    if (activeMode === "online" && currentRoom && currentRoom.hostId === myClientId) {
      stopHostMatchLoop();
      connectAndSend({ type: "return_lobby" });
    } else {
      exitToMenu();
    }
  });

  rematchBtn.addEventListener("click", () => {
    if (activeMode === "online") {
      if (currentRoom && currentRoom.hostId === myClientId) {
        connectAndSend({ type: "start_match", p2pHost: canUseDirectP2P() });
      }
    } else if (localMatchConfig) {
      startLocalGame();
    }
  });

  muteBtn.addEventListener("click", () => {
    const muted = AudioFX.toggleMute();
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  // ---------------- Main Loop ----------------
  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(240, Math.floor(rect.height * dpr));
  }
  window.addEventListener("resize", resizeCanvas);

  function startRenderLoop() {
    stopRenderLoop();
    lastFrameTime = performance.now();
    accumulator = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopRenderLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function inputsDiffer(a, b) {
    return (
      a.left !== b.left ||
      a.right !== b.right ||
      a.up !== b.up ||
      a.down !== b.down ||
      a.jump !== b.jump ||
      a.jumpAlt !== b.jumpAlt ||
      a.light !== b.light ||
      a.heavy !== b.heavy ||
      a.special !== b.special ||
      a.dodge !== b.dodge ||
      a.pickup !== b.pickup
    );
  }

  function stepOnlineClientTick() {
    net.estimatedServerTick += 1;
    const inp = readP1Input();
    const prev = net.lastPolledInput;

    if ((inp.jump && !prev.jump) || (inp.jumpAlt && !prev.jumpAlt)) net.pendingEdges.jump = true;
    if (inp.light && !prev.light) net.pendingEdges.light = true;
    if (inp.heavy && !prev.heavy) net.pendingEdges.heavy = true;
    if (inp.special && !prev.special) net.pendingEdges.special = true;
    if (inp.dodge && !prev.dodge) net.pendingEdges.dodge = true;
    if (inp.pickup && !prev.pickup) net.pendingEdges.pickup = true;
    if (inp.down && !prev.down) net.pendingEdges.down = true;
    net.lastPolledInput = { ...inp };

    net.ticksSinceSend++;
    const hasEdge =
      net.pendingEdges.jump ||
      net.pendingEdges.light ||
      net.pendingEdges.heavy ||
      net.pendingEdges.special ||
      net.pendingEdges.dodge ||
      net.pendingEdges.pickup ||
      net.pendingEdges.down;
    const changed = inputsDiffer(inp, net.lastSentInput);
    const anyHeld = inp.left || inp.right || inp.up || inp.down || inp.jump;
    const heartbeatInterval = anyHeld ? 2 : 6;

    if (hasEdge) {
      net.inputSeq++;
      net.unackedEdges.push({ seq: net.inputSeq, edges: { ...net.pendingEdges } });
      if (net.unackedEdges.length > 24) net.unackedEdges.shift();
      net.pendingEdges = { jump: false, light: false, heavy: false, special: false, dodge: false, pickup: false, down: false };
    }

    const canTransmit = p2p.hostId ? true : (ws && ws.readyState === WebSocket.OPEN);
    if (canTransmit && (hasEdge || changed || net.ticksSinceSend >= heartbeatInterval)) {
      if (!hasEdge) net.inputSeq++;
      const payload = {
        type: "input",
        seq: net.inputSeq,
        input: inp,
        edgeItems: net.unackedEdges.length > 0 ? net.unackedEdges : undefined,
        edges: hasEdge ? net.unackedEdges[net.unackedEdges.length - 1].edges : undefined,
      };
      if (p2p.hostId && p2p.hostId !== myClientId) {
        sendToPeer(p2p.hostId, payload);
      } else if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
      }
      net.pendingInputs.push({ seq: net.inputSeq, input: { ...inp } });
      if (net.pendingInputs.length > 90) net.pendingInputs.shift();
      net.lastSentInput = { ...inp };
      net.ticksSinceSend = 0;
    }

    const latestSnap = net.snapshotBuffer[net.snapshotBuffer.length - 1];
    if (
      net.predictedMe &&
      latestSnap &&
      latestSnap.countdown <= 0 &&
      !latestSnap.matchOver &&
      !net.predictedMe.eliminated &&
      net.predictedMe.respawnTimer <= 0 &&
      net.predictedMe.hitstunTimer <= 0
    ) {
      net.predictedMe.input = { ...inp };
      Engine.stepFighterPrediction(net.predictedMe, latestSnap.stageId);
    }

    net.predOffsetX *= 0.72;
    net.predOffsetY *= 0.72;
  }

  function loop(now) {
    const elapsed = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (activeMode === "online") {
      if (p2p.isHostMatch) {
        renderState = p2p.hostState;
      } else {
        accumulator += elapsed;
        while (accumulator >= Engine.DT) {
          stepOnlineClientTick();
          accumulator -= Engine.DT;
        }
        renderState = buildInterpolatedState();
      }
    } else if (localState && !isPaused) {
      accumulator += elapsed;
      while (accumulator >= Engine.DT) {
        const p1 = localState.fighters[0];
        if (p1 && !p1.isBot) p1.input = readP1Input();
        if (activeMode === "local2p" && localState.fighters[1]) {
          localState.fighters[1].input = readP2Input();
        }
        Engine.stepGame(localState);
        if (localState.events.length > 0) {
          processGameEvents(localState.events);
        }
        accumulator -= Engine.DT;
      }
      renderState = localState;
    }

    if (!isPaused || activeMode === "online") {
      updateVfx(elapsed, renderState);
    }
    if (renderState) {
      updateCamera(renderState, elapsed);
      drawScene(renderState);
      updateHud(renderState);
      if (renderState.matchOver && !resultsShown) {
        showResults(renderState);
      }
    }

    rafId = requestAnimationFrame(loop);
  }

  // ---------------- VFX & Audio ----------------
  function spawnParticles(x, y, color, count, speed = 280, radius = 4.2) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.3 + Math.random() * 0.85);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 1.8 + Math.random() * radius,
        color,
        life: 0.22 + Math.random() * 0.34,
        maxLife: 0.56,
      });
    }
  }

  function spawnShockwave(x, y, color, maxRadius = 80, life = 0.28, lineWidth = 5) {
    shockwaves.push({ x, y, color, maxRadius, life, maxLife: life, lineWidth });
  }

  function spawnImpactStar(x, y, color, scale = 1) {
    impactStars.push({
      x,
      y,
      color,
      scale,
      rot: Math.random() * Math.PI,
      life: 0.16,
      maxLife: 0.16,
    });
  }

  function processGameEvents(events) {
    for (const ev of events) {
      if (ev.type === "jump") {
        AudioFX.jump();
        spawnParticles(ev.x, ev.y, "#e2e8f0", 7, 130, 2.8);
        spawnShockwave(ev.x, ev.y, "rgba(226, 232, 240, 0.7)", 28, 0.18, 2.5);
      } else if (ev.type === "land") {
        AudioFX.land();
        for (let i = -1; i <= 1; i += 2) {
          particles.push({
            x: ev.x + i * 8,
            y: ev.y - 2,
            vx: i * (95 + Math.random() * 50),
            vy: -25 - Math.random() * 25,
            r: 3.5,
            color: "#cbd5e1",
            life: 0.22,
            maxLife: 0.22,
          });
        }
      } else if (ev.type === "dodge") {
        AudioFX.dodge();
        spawnParticles(ev.x, ev.y, ev.color || "#38bdf8", 12, 190);
        afterimages.push({
          x: ev.x,
          y: ev.y,
          facing: ev.facing || 1,
          color: ev.color || "#38bdf8",
          life: 0.26,
          maxLife: 0.26,
        });
      } else if (ev.type === "pickup") {
        AudioFX.pickup();
        spawnParticles(ev.x, ev.y, "#fde047", 16, 240);
        spawnShockwave(ev.x, ev.y, "#fde047", 48, 0.24, 3);
        const wDef = Engine.WEAPONS[ev.weapon];
        if (wDef) {
          floatingTexts.push({ x: ev.x, y: ev.y - 38, text: wDef.label.toUpperCase(), color: wDef.color, scale: 0.9, life: 0.9, maxLife: 0.9 });
        }
      } else if (ev.type === "throw") {
        AudioFX.throwWeapon();
      } else if (ev.type === "specialCharge") {
        AudioFX.specialCharge(ev.legendId);
        const leg = Engine.LEGENDS[ev.legendId] || Engine.LEGENDS.goku;
        const spec = Engine.SPECIAL_MOVES[ev.legendId];
        spawnShockwave(ev.x, ev.y, leg.secondary, 58, 0.25, 3.5);
        spawnParticles(ev.x, ev.y, leg.secondary, 16, 220);
        if (spec) {
          floatingTexts.push({
            x: ev.x,
            y: ev.y - 54,
            text: spec.label.toUpperCase() + "!",
            color: leg.secondary,
            scale: 1.05,
            life: 0.78,
            maxLife: 0.78,
          });
        }
      } else if (ev.type === "specialFire") {
        AudioFX.specialFire(ev.legendId);
        const leg = Engine.LEGENDS[ev.legendId] || Engine.LEGENDS.goku;
        cam.shake = Math.max(cam.shake, 11);
        spawnShockwave(ev.x + (ev.facing || 1) * 20, ev.y - 4, leg.secondary, 84, 0.28, 5);
        spawnParticles(ev.x + (ev.facing || 1) * 20, ev.y - 4, leg.secondary, 22, 420);
      } else if (ev.type === "specialReady") {
        AudioFX.pickup();
        const leg = Engine.LEGENDS[ev.legendId] || Engine.LEGENDS.goku;
        spawnShockwave(ev.x, ev.y + 30, "#fde047", 65, 0.3, 4);
        floatingTexts.push({
          x: ev.x,
          y: ev.y - 12,
          text: "ABILITY READY!",
          color: leg.secondary || "#fde047",
          scale: 1.08,
          life: 1.0,
          maxLife: 1.0,
        });
      } else if (ev.type === "specialLocked") {
        const msg = ev.used ? "USED THIS LIFE" : `NEED ${ev.remaining} DMG`;
        floatingTexts.push({
          x: ev.x,
          y: ev.y,
          text: msg,
          color: "#94a3b8",
          scale: 0.82,
          life: 0.65,
          maxLife: 0.65,
        });
      } else if (ev.type === "deathnoteKill") {
        AudioFX.deathnoteKill();
        cam.shake = Math.max(cam.shake, 24);
        spawnShockwave(ev.x, ev.y, "#dc2626", 140, 0.42, 7);
        spawnShockwave(ev.x, ev.y, "#090b10", 95, 0.34, 9);
        spawnParticles(ev.x, ev.y, "#dc2626", 36, 540, 4.8);
        floatingTexts.push({
          x: ev.x,
          y: ev.y - 36,
          text: `DEATH NOTE: ${String(ev.victimName || "").toUpperCase()}`,
          color: "#f87171",
          scale: 1.22,
          life: 1.15,
          maxLife: 1.15,
        });
      } else if (ev.type === "hakaiBurst") {
        AudioFX.hakaiBurst();
        cam.shake = Math.max(cam.shake, 22);
        spawnShockwave(ev.x, ev.y, "#c084fc", 130, 0.36, 7);
        spawnShockwave(ev.x, ev.y, "#0f0720", 88, 0.28, 8);
        spawnParticles(ev.x, ev.y, "#a855f7", 34, 520, 5.2);
        spawnParticles(ev.x, ev.y, "#fde047", 12, 420, 3);
        floatingTexts.push({ x: ev.x, y: ev.y - 34, text: "HAKAI!", color: "#e879f9", scale: 1.38, life: 0.85, maxLife: 0.85 });
      } else if (ev.type === "hit") {
        AudioFX.hit();
        cam.shake = Math.max(cam.shake, 7.5);
        spawnParticles(ev.x, ev.y, ev.color || "#ffffff", 16, 360);
        spawnImpactStar(ev.x, ev.y, ev.color || "#ffffff", 0.9);
        spawnShockwave(ev.x, ev.y, ev.color || "#ffffff", 46, 0.18, 3);
        floatingTexts.push({ x: ev.x, y: ev.y - 14, text: `-${ev.dmg}`, color: "#ffffff", scale: 0.95, life: 0.6, maxLife: 0.6 });
      } else if (ev.type === "heavyHit") {
        AudioFX.heavyHit();
        cam.shake = Math.max(cam.shake, 19);
        spawnParticles(ev.x, ev.y, "#fbbf24", 28, 580);
        spawnImpactStar(ev.x, ev.y, "#fbbf24", 1.55);
        spawnShockwave(ev.x, ev.y, "#fbbf24", 94, 0.28, 6);
        floatingTexts.push({ x: ev.x, y: ev.y - 20, text: `-${ev.dmg}!!`, color: "#fbbf24", scale: 1.3, life: 0.8, maxLife: 0.8 });
      } else if (ev.type === "combo") {
        floatingTexts.push({
          x: ev.x,
          y: ev.y - 16,
          text: `${ev.count}x COMBO!`,
          color: ev.color || "#fbbf24",
          scale: Math.min(1.45, 0.95 + ev.count * 0.08),
          life: 0.85,
          maxLife: 0.85,
        });
      } else if (ev.type === "ko") {
        AudioFX.ko();
        cam.shake = Math.max(cam.shake, 26);
        const angle = Math.atan2(-ev.y, -ev.x);
        koBeams.push({ x: ev.x, y: ev.y, angle, color: ev.color || "#f43f5e", life: 0.72, maxLife: 0.72 });
        spawnShockwave(ev.x, ev.y, ev.color || "#f43f5e", 145, 0.4, 8);
        spawnParticles(ev.x, ev.y, ev.color || "#f43f5e", 38, 660);
      } else if (ev.type === "matchOver") {
        AudioFX.victory();
      }
    }
  }

  function updateVfx(dt, state) {
    // Emit knockback smoke trails and special dash afterimages
    if (state && state.fighters) {
      for (const f of state.fighters) {
        if (f.eliminated || f.respawnTimer > 0) continue;
        if (f.hitstunTimer > 0 && Math.hypot(f.vx, f.vy) > 340 && Math.random() < 0.65) {
          particles.push({
            x: f.x + (Math.random() - 0.5) * 14,
            y: f.y + (Math.random() - 0.5) * 16,
            vx: -f.vx * 0.08,
            vy: -f.vy * 0.08,
            r: 4 + Math.random() * 4,
            color: "rgba(226, 232, 240, 0.55)",
            life: 0.25,
            maxLife: 0.25,
          });
        }
        if (
          f.attack &&
          (f.attack.moveName === "godspeed" ||
            f.attack.moveName === "chidori" ||
            f.attack.moveName === "rasengan" ||
            f.attack.moveName === "jajanken") &&
          Math.random() < 0.6
        ) {
          const leg = Engine.LEGENDS[f.legendId] || Engine.LEGENDS.goku;
          afterimages.push({
            x: f.x,
            y: f.y,
            facing: f.facing,
            color: leg.secondary,
            life: 0.18,
            maxLife: 0.18,
          });
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      shockwaves[i].life -= dt;
      if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
    }
    for (let i = impactStars.length - 1; i >= 0; i--) {
      impactStars[i].life -= dt;
      if (impactStars[i].life <= 0) impactStars.splice(i, 1);
    }
    for (let i = koBeams.length - 1; i >= 0; i--) {
      koBeams[i].life -= dt;
      if (koBeams[i].life <= 0) koBeams.splice(i, 1);
    }
    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y -= 38 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
    cam.shake = Math.max(0, cam.shake - 45 * dt);
  }

  function updateCamera(state, dt) {
    const active = state.fighters.filter((f) => !f.eliminated && f.respawnTimer <= 0);
    let minX = -260;
    let maxX = 260;
    let minY = -140;
    let maxY = 170;

    if (active.length > 0) {
      for (const f of active) {
        minX = Math.min(minX, f.x - 165);
        maxX = Math.max(maxX, f.x + 165);
        minY = Math.min(minY, f.y - 145);
        maxY = Math.max(maxY, f.y + 150);
      }
    }

    const targetX = Math.max(-220, Math.min(220, (minX + maxX) * 0.5));
    const targetY = Math.max(-120, Math.min(100, (minY + maxY) * 0.5));
    const spanX = maxX - minX;
    const spanY = maxY - minY;

    const zoomX = canvas.width / Math.max(680, spanX);
    const zoomY = canvas.height / Math.max(460, spanY);
    const targetZoom = Math.max(0.55, Math.min(1.22, Math.min(zoomX, zoomY)));

    const lerp = Math.min(1, dt * 6.5);
    cam.x += (targetX - cam.x) * lerp;
    cam.y += (targetY - cam.y) * lerp;
    cam.zoom += (targetZoom - cam.zoom) * lerp;
  }

  // ---------------- HUD & Results ----------------
  function damageColor(dmg) {
    if (dmg < 45) return "#4ade80";
    if (dmg < 90) return "#facc15";
    if (dmg < 140) return "#fb923c";
    return "#f43f5e";
  }

  let hudCardsKey = "";
  const hudRefs = new Map();

  function updateHud(state) {
    const rosterKey = state.fighters.map((f) => `${f.id}:${f.legendId}`).join(",");
    if (rosterKey !== hudCardsKey || lastHudSignature === "") {
      hudCardsKey = rosterKey;
      hudRefs.clear();
      fighterHudCards.innerHTML = "";

      for (const f of state.fighters) {
        const leg = Engine.LEGENDS[f.legendId] || Engine.LEGENDS.goku;
        const isMe = activeMode === "online" ? f.id === myClientId : f.slot === 0;
        const card = document.createElement("div");
        card.className = "hud-card";
        card.style.borderColor = leg.primary + "55";
        card.innerHTML = `
          <div class="hud-logo-wrap" style="--hud-accent:${leg.primary}">
            <canvas class="hud-avatar" width="46" height="46"></canvas>
            ${isMe ? '<span class="hud-you-tag">YOU</span>' : ""}
          </div>
          <div class="hud-body">
            <div class="hud-top-row">
              <div class="hud-name-stocks">
                <span class="hud-name">${escapeHtml(f.name)}</span>
                <div class="stocks-row"></div>
              </div>
              <div class="hud-damage">0%</div>
            </div>
            <div class="hud-health-track">
              <div class="hud-health-fill"></div>
            </div>
            <div class="hud-bottom-row">
              <span class="hud-weapon">FISTS</span>
              <div class="hud-special-meter">
                <div class="hud-special-track"><div class="hud-special-fill"></div></div>
                <span class="hud-special-label">0/80</span>
              </div>
              <span class="hud-combo-pill hidden"></span>
            </div>
          </div>
        `;
        drawLegendBust(card.querySelector("canvas"), leg);
        fighterHudCards.appendChild(card);
        hudRefs.set(f.id, {
          card,
          stocksRow: card.querySelector(".stocks-row"),
          dmgEl: card.querySelector(".hud-damage"),
          hpFill: card.querySelector(".hud-health-fill"),
          weaponEl: card.querySelector(".hud-weapon"),
          specFill: card.querySelector(".hud-special-fill"),
          specLabel: card.querySelector(".hud-special-label"),
          comboEl: card.querySelector(".hud-combo-pill"),
        });
      }
    }

    const sig = state.fighters
      .map(
        (f) =>
          `${f.id}:${f.damage}:${f.stocks}:${f.weapon}:${f.comboCount}:${f.eliminated}:${Math.round(f.lifeDamageDealt || 0)}:${f.specialUsedThisLife ? 1 : 0}`
      )
      .join("|");
    if (sig === lastHudSignature) return;
    lastHudSignature = sig;

    for (const f of state.fighters) {
      const ref = hudRefs.get(f.id);
      if (!ref) continue;
      const leg = Engine.LEGENDS[f.legendId] || Engine.LEGENDS.goku;
      const wDef = Engine.WEAPONS[f.weapon] || Engine.WEAPONS.unarmed;
      const spec = Engine.SPECIAL_MOVES[f.legendId];
      const req = spec ? spec.damageReq : 80;
      const dealt = Math.min(req, Math.round(f.lifeDamageDealt || 0));
      const ready = !f.specialUsedThisLife && dealt >= req;

      ref.card.classList.toggle("eliminated", Boolean(f.eliminated));

      const pips = [];
      for (let i = 0; i < (state.stocks || 3); i++) {
        const alivePip = i < f.stocks;
        pips.push(`<span class="heart-pip${alivePip ? "" : " lost"}" style="color:${alivePip ? "#fb7185" : "#64748b"}">♥</span>`);
      }
      ref.stocksRow.innerHTML = pips.join("");

      const dCol = damageColor(f.damage);
      ref.dmgEl.textContent = `${f.damage}%`;
      ref.dmgEl.style.color = dCol;

      const hpPct = Math.max(6, Math.min(100, 100 - (f.damage / 185) * 100));
      ref.hpFill.style.width = `${hpPct.toFixed(1)}%`;
      ref.hpFill.style.background = dCol;

      ref.weaponEl.textContent = wDef.label.toUpperCase();
      ref.weaponEl.style.color = wDef.color;

      ref.specFill.classList.toggle("ready", ready);
      ref.specFill.classList.toggle("used", Boolean(f.specialUsedThisLife));
      ref.specLabel.classList.toggle("ready", ready);

      if (f.specialUsedThisLife) {
        ref.specFill.style.width = "100%";
        ref.specLabel.textContent = "USED";
      } else if (ready) {
        ref.specFill.style.width = "100%";
        ref.specLabel.textContent = `${(spec ? spec.label : "ABILITY").toUpperCase()} READY`;
      } else {
        ref.specFill.style.width = `${Math.round((dealt / req) * 100)}%`;
        ref.specLabel.textContent = `${dealt}/${req}`;
      }

      if (f.comboCount >= 2) {
        ref.comboEl.textContent = `${f.comboCount}x`;
        ref.comboEl.classList.remove("hidden");
      } else {
        ref.comboEl.classList.add("hidden");
      }
    }
  }

  function formatRankLabel(rankNum) {
    if (rankNum === 1) return "1ST";
    if (rankNum === 2) return "2ND";
    if (rankNum === 3) return "3RD";
    return `${rankNum}TH`;
  }

  function showResults(state) {
    resultsShown = true;
    const sorted = [...state.fighters].sort(
      (a, b) =>
        b.stocks - a.stocks ||
        b.kos - a.kos ||
        b.damageDealt - a.damageDealt ||
        a.damage - b.damage
    );
    const winner = state.fighters.find((f) => f.id === state.winnerId) || sorted[0];
    const winLeg = winner ? Engine.LEGENDS[winner.legendId] || Engine.LEGENDS.goku : Engine.LEGENDS.goku;

    winnerHeadline.textContent = winner ? `${winner.name.toUpperCase()} WINS!` : "DRAW MATCH!";
    winnerHeadline.style.color = winLeg.secondary;
    if (winnerSubline && winner) {
      winnerSubline.textContent = `${winLeg.name} • ${winLeg.title} • ${winner.kos} KOs • ${winner.damageDealt} DMG`;
    }
    if (winnerFaceCanvas) {
      drawLegendBust(winnerFaceCanvas, winLeg);
    }

    resultsTable.innerHTML = sorted
      .map((f, idx) => {
        const leg = Engine.LEGENDS[f.legendId] || Engine.LEGENDS.goku;
        const rank = idx + 1;
        const heartsLeft = Math.max(0, f.stocks);
        return `
          <div class="result-row rank-${rank}">
            <span class="result-rank-badge">${formatRankLabel(rank)}</span>
            <div class="result-face-wrap" style="--row-accent:${leg.primary}">
              <canvas class="result-face-canvas" width="52" height="52" data-legend="${escapeHtml(leg.id)}"></canvas>
            </div>
            <div class="result-player-cell">
              <span class="result-player-name">${escapeHtml(f.name)}</span>
              <span class="result-legend-name" style="color:${leg.secondary}">${escapeHtml(leg.name)}</span>
            </div>
            <div class="result-stat-cell"><strong>${heartsLeft} ♥</strong>Hearts</div>
            <div class="result-stat-cell"><strong>${f.kos}</strong>KOs</div>
            <div class="result-stat-cell"><strong>${f.deaths}</strong>Falls</div>
            <div class="result-stat-cell"><strong>${f.damageDealt}</strong>DMG</div>
          </div>
        `;
      })
      .join("");

    for (const faceCanvas of resultsTable.querySelectorAll(".result-face-canvas")) {
      const leg = Engine.LEGENDS[faceCanvas.dataset.legend] || Engine.LEGENDS.goku;
      drawLegendBust(faceCanvas, leg);
    }

    const canRematch = activeMode !== "online" || (currentRoom && currentRoom.hostId === myClientId);
    rematchBtn.classList.toggle("hidden", !canRematch);
    backMenuBtn.textContent = activeMode === "online" && canRematch ? "LOBBY" : "MENU";
    resultsOverlay.classList.remove("hidden");
  }

  // ---------------- Canvas Scene & Character Art ----------------
  function drawGrasslandBackdrop(w, h, stage, nowSec) {
    const pal = getStageThemePalette(stage.theme);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, pal.sky[0]);
    grad.addColorStop(0.46, pal.sky[1]);
    grad.addColorStop(0.82, pal.sky[2]);
    grad.addColorStop(1, pal.sky[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const sunX = stage.theme === "sunset" || stage.theme === "colosseum" ? w * 0.5 : w * 0.78;
    const sunY = stage.theme === "sunset" || stage.theme === "colosseum" ? h * 0.44 : h * 0.2;
    const sunHalo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, Math.min(w, h) * 0.28);
    sunHalo.addColorStop(0, pal.sunCenter);
    sunHalo.addColorStop(0.3, pal.sunGlow);
    sunHalo.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.min(w, h) * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    for (const c of bgClouds) {
      const span = w + 500;
      const cx = (((c.x + nowSec * c.speed - cam.x * 0.08) % span) + span) % span - 250;
      const cy = h * 0.26 + c.y * 0.36 - cam.y * 0.05;
      const s = c.scale * (w / 1280);
      ctx.fillStyle = pal.cloud;
      ctx.beginPath();
      ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
      ctx.arc(cx + 26 * s, cy - 10 * s, 32 * s, 0, Math.PI * 2);
      ctx.arc(cx + 58 * s, cy - 2 * s, 25 * s, 0, Math.PI * 2);
      ctx.arc(cx + 30 * s, cy + 8 * s, 26 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    const mShift = -cam.x * 0.05;
    ctx.fillStyle = pal.mountain;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = -200; x <= w + 250; x += 180) {
      const peakH = h * 0.56 + Math.sin((x - mShift) * 0.0055) * 65 + Math.cos((x - mShift) * 0.011) * 32;
      ctx.lineTo(x, peakH);
    }
    ctx.lineTo(w + 250, h);
    ctx.closePath();
    ctx.fill();

    for (const layer of pal.hills) {
      const shift = cam.x * layer.factor;
      ctx.fillStyle = layer.col;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 40; x += 40) {
        const y =
          h * layer.base +
          Math.sin((x + shift) * 0.0045) * layer.amp +
          Math.cos((x + shift) * 0.009) * (layer.amp * 0.45);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.tree;
      for (let tx = -((shift * 0.9) % 240); tx < w + 80; tx += 240) {
        const ty =
          h * layer.base +
          Math.sin((tx + shift) * 0.0045) * layer.amp +
          Math.cos((tx + shift) * 0.009) * (layer.amp * 0.45);
        ctx.fillRect(tx - 3, ty - 24, 6, 28);
        ctx.beginPath();
        ctx.arc(tx, ty - 28, 16, 0, Math.PI * 2);
        ctx.arc(tx - 10, ty - 20, 12, 0, Math.PI * 2);
        ctx.arc(tx + 10, ty - 20, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const m of bgMotes) {
      const mx = (((m.x + nowSec * 18 - cam.x * 0.22) % 2200) + 2200) % 2200 * (w / 1600);
      const my = (((m.y + Math.sin(nowSec * 1.4 + m.phase) * 30 - cam.y * 0.16) % 1100) + 1100) % 1100 * (h / 950);
      if (m.isLeaf) {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(nowSec * 1.6 + m.phase);
        ctx.fillStyle = pal.leaf;
        ctx.beginPath();
        ctx.ellipse(0, 0, m.r * 2.1, m.r * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(254, 240, 138, 0.55)";
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSpecialEntities(ctx, specials, nowSec) {
    if (!specials || specials.length === 0) return;

    for (const s of specials) {
      const alpha = Math.min(1, (s.life / Math.max(0.05, s.maxLife)) * 2.2);
      ctx.save();
      ctx.globalAlpha = alpha;

      if (s.kind === "beam") {
        // Kamehameha (cyan) / Final Flash (golden) energy beam
        ctx.translate(s.x, s.y);
        ctx.scale(s.dir, 1);
        const pulse = Math.sin(nowSec * 48) * 4;
        const hOuter = s.thickness + pulse;
        const hInner = hOuter * 0.44;

        // Outer translucent aura
        const outerGrad = ctx.createLinearGradient(0, -hOuter * 0.7, 0, hOuter * 0.7);
        outerGrad.addColorStop(0, "rgba(255,255,255,0)");
        outerGrad.addColorStop(0.25, s.color + "bb");
        outerGrad.addColorStop(0.5, s.color);
        outerGrad.addColorStop(0.75, s.color + "bb");
        outerGrad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = outerGrad;
        roundRect(ctx, -6, -hOuter * 0.7, s.range + 16, hOuter * 1.4, hOuter * 0.65);
        ctx.fill();

        // Bright white energy core
        ctx.fillStyle = s.coreColor || "#ffffff";
        roundRect(ctx, 0, -hInner * 0.5, s.range, hInner, hInner * 0.5);
        ctx.fill();

        // Muzzle energy sphere at palms
        const muz = ctx.createRadialGradient(4, 0, 4, 4, 0, hOuter * 0.72);
        muz.addColorStop(0, "#ffffff");
        muz.addColorStop(0.45, s.color);
        muz.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = muz;
        ctx.beginPath();
        ctx.arc(4, 0, hOuter * 0.72, 0, Math.PI * 2);
        ctx.fill();

        // Traveling plasma shock rings down the beam
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) {
          const rx = ((nowSec * 980 + i * (s.range * 0.25)) % Math.max(80, s.range));
          ctx.beginPath();
          ctx.ellipse(rx, 0, 7, hOuter * 0.46, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Vegeta Final Flash extra golden lightning crackles along beam
        if (s.legendId === "vegeta") {
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let lx = 20; lx < s.range; lx += 44) {
            const ly = Math.sin(lx * 0.13 + nowSec * 52) * (hOuter * 0.55);
            if (lx === 20) ctx.moveTo(lx, ly);
            else ctx.lineTo(lx, ly);
          }
          ctx.stroke();
        }
      } else if (s.kind === "orb") {
        // Beerus's Hakai Purple Destruction Sphere
        ctx.translate(s.x, s.y);
        const r = s.thickness * 0.5 + Math.sin(nowSec * 32) * 3.5;

        const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.65);
        halo.addColorStop(0, "#3b0764");
        halo.addColorStop(0.45, "#9333ea");
        halo.addColorStop(0.75, "rgba(217, 70, 239, 0.45)");
        halo.addColorStop(1, "rgba(147, 51, 234, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // Dark void core + bright magenta rim
        ctx.fillStyle = "#1e0536";
        ctx.strokeStyle = "#e879f9";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Orbiting Hakai destruction rings
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.15, r * 0.4, nowSec * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#c084fc";
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.15, r * 0.4, -nowSec * 5.2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === "shockwave") {
        // Saitama Serious Punch air-pressure shockwave wall
        ctx.translate(s.x, s.y);
        ctx.scale(s.dir, 1);
        const hHalf = s.thickness * 0.58;
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.strokeStyle = s.color || "#ef4444";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-26, -hHalf);
        ctx.quadraticCurveTo(32, 0, -26, hHalf);
        ctx.quadraticCurveTo(6, 0, -26, -hHalf);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (s.kind === "rubberpunch") {
        // Luffy Gum-Gum Pistol: long stretching rubber arm + oversized Haki-edged fist
        ctx.translate(s.x, s.y);
        ctx.scale(s.dir, 1);
        const reach = Math.max(24, s.range);

        // Motion wind streak behind stretched arm
        const armGrad = ctx.createLinearGradient(0, 0, reach, 0);
        armGrad.addColorStop(0, "rgba(244, 204, 161, 0.25)");
        armGrad.addColorStop(1, "rgba(220, 38, 38, 0.45)");
        ctx.fillStyle = armGrad;
        roundRect(ctx, 0, -10, reach, 20, 10);
        ctx.fill();

        // Rubber arm shaft
        ctx.strokeStyle = "#f4cca1";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(reach - 8, 0);
        ctx.stroke();

        // Armament Haki dark-red forearm band & giant clenched fist
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(Math.max(0, reach - 42), 0);
        ctx.lineTo(reach - 8, 0);
        ctx.stroke();

        ctx.fillStyle = "#18181b";
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(reach, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // White impact cone around fist tip
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(reach + 4, 0, 22, -0.9, 0.9);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawScene(state) {
    const w = canvas.width;
    const h = canvas.height;
    const stage = Engine.STAGES[state.stageId] || Engine.STAGES.skyhaven;
    const nowSec = performance.now() * 0.001;

    drawGrasslandBackdrop(w, h, stage, nowSec);

    ctx.save();
    const sx = (Math.random() - 0.5) * cam.shake;
    const sy = (Math.random() - 0.5) * cam.shake;
    ctx.translate(w * 0.5 + sx, h * 0.5 + sy);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // Blast Zone
    const wb = stage.bounds || Engine.WORLD_BOUNDS;
    ctx.strokeStyle = "rgba(225, 29, 72, 0.24)";
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 14]);
    ctx.strokeRect(wb.left, wb.top, wb.right - wb.left, wb.bottom - wb.top);
    ctx.setLineDash([]);

    // Stage Platforms
    const stagePal = getStageThemePalette(stage.theme);
    const turfTop = stagePal.turfTop;
    const turfMid = stagePal.turfMid;

    for (const p of stage.platforms) {
      if (p.solid) {
        ctx.fillStyle = "rgba(6, 24, 14, 0.25)";
        roundRect(ctx, p.x + 8, p.y + 12, p.w, p.h, 14);
        ctx.fill();

        const pg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        pg.addColorStop(0, stagePal.soil[0]);
        pg.addColorStop(0.35, stagePal.soil[1]);
        pg.addColorStop(1, stagePal.soil[2]);
        ctx.fillStyle = pg;
        roundRect(ctx, p.x, p.y, p.w, p.h, 14);
        ctx.fill();

        ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
        for (let rx = p.x + 26; rx < p.x + p.w - 44; rx += 82) {
          roundRect(ctx, rx, p.y + 34, 34, 9, 4);
          ctx.fill();
          roundRect(ctx, rx + 24, p.y + 58, 26, 7, 3);
          ctx.fill();
        }

        const gg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + 22);
        gg.addColorStop(0, turfTop);
        gg.addColorStop(1, turfMid);
        ctx.fillStyle = gg;
        roundRect(ctx, p.x - 4, p.y - 2, p.w + 8, 22, 10);
        ctx.fill();

        ctx.fillStyle = turfMid;
        for (let gx = p.x + 12; gx < p.x + p.w - 14; gx += 26) {
          ctx.beginPath();
          ctx.moveTo(gx, p.y + 16);
          ctx.lineTo(gx + 7, p.y + 26 + ((gx * 7) % 6));
          ctx.lineTo(gx + 14, p.y + 16);
          ctx.closePath();
          ctx.fill();
        }

        for (let fx = p.x + 20; fx < p.x + p.w - 20; fx += 44) {
          ctx.strokeStyle = turfTop;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(fx, p.y);
          ctx.lineTo(fx - 4, p.y - 7);
          ctx.moveTo(fx + 3, p.y);
          ctx.lineTo(fx + 6, p.y - 8);
          ctx.stroke();

          if (fx % 88 === 0) {
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(fx + 5, p.y - 6, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        const wg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        wg.addColorStop(0, stagePal.woodTop);
        wg.addColorStop(1, stagePal.woodBot);
        ctx.fillStyle = wg;
        roundRect(ctx, p.x, p.y, p.w, p.h, 6);
        ctx.fill();

        ctx.strokeStyle = "rgba(45, 20, 5, 0.5)";
        ctx.lineWidth = 2;
        for (let px = p.x + 36; px < p.x + p.w - 16; px += 42) {
          ctx.beginPath();
          ctx.moveTo(px, p.y + 2);
          ctx.lineTo(px, p.y + p.h - 2);
          ctx.stroke();
        }

        ctx.fillStyle = turfTop;
        roundRect(ctx, p.x + 2, p.y - 1, p.w - 4, 5, 3);
        ctx.fill();
      }
    }

    // Weapon Drops (with glowing rotating rune shrine ring)
    for (const drop of state.weaponDrops) {
      const wDef = Engine.WEAPONS[drop.weapon] || Engine.WEAPONS.sword;
      const bob = Math.sin(nowSec * 4 + drop.id) * 4;
      ctx.save();
      ctx.translate(drop.x, drop.y + bob);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, wDef.color + "55");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(nowSec * 2.2);
      ctx.strokeStyle = wDef.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawWeaponGlyph(ctx, drop.weapon, wDef.color, 0.9, 0, 0, -0.35);
      ctx.restore();
    }

    // Thrown Weapons
    for (const tw of state.thrownWeapons) {
      const wDef = Engine.WEAPONS[tw.weapon] || Engine.WEAPONS.sword;
      ctx.save();
      ctx.translate(tw.x, tw.y);
      ctx.rotate(tw.rot);
      drawWeaponGlyph(ctx, tw.weapon, wDef.color, 1.15);
      ctx.restore();
    }

    // Dodge & Blitz Afterimages
    for (const img of afterimages) {
      ctx.save();
      ctx.translate(img.x, img.y);
      ctx.scale(img.facing, 1);
      ctx.globalAlpha = (img.life / img.maxLife) * 0.42;
      ctx.fillStyle = img.color;
      roundRect(ctx, -14, -28, 28, 52, 10);
      ctx.fill();
      ctx.restore();
    }

    // Fighters
    for (const f of state.fighters) {
      if (f.eliminated || f.respawnTimer > 0) continue;
      drawFighter(ctx, f, stage, nowSec);
    }

    // Special Beams / Hakai Orbs / Shockwaves
    drawSpecialEntities(ctx, state.specials, nowSec);

    // Expanding Shockwave Rings
    for (const sw of shockwaves) {
      const u = 1 - sw.life / sw.maxLife;
      const r = 10 + u * sw.maxRadius;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - u) * 0.85);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - u * 0.6));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Anime Impact Starbursts
    for (const st of impactStars) {
      const u = st.life / st.maxLife;
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rot);
      ctx.scale(st.scale * (1.2 - u * 0.3), st.scale * (1.2 - u * 0.3));
      ctx.globalAlpha = u;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 28 : 8;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // KO Blast Beams
    for (const b of koBeams) {
      const alpha = b.life / b.maxLife;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const beamG = ctx.createLinearGradient(0, 0, 560, 0);
      beamG.addColorStop(0, b.color);
      beamG.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(0, -14 * alpha);
      ctx.lineTo(560, -96 * alpha);
      ctx.lineTo(560, 96 * alpha);
      ctx.lineTo(0, 14 * alpha);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Damage & Combo Popups
    for (const ft of floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(16 * ft.scale)}px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(3,6,18,0.85)";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    drawOffscreenIndicators(state);

    if (state.countdown > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(4, 7, 19, 0.35)";
      ctx.fillRect(0, 0, w, h);
      ctx.font = `900 ${Math.round(h * 0.14)}px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fde047";
      ctx.shadowColor = "rgba(251, 191, 36, 0.7)";
      ctx.shadowBlur = 24;
      const label = state.countdown > 0.45 ? Math.ceil(state.countdown) : "DESIBRAWL!";
      ctx.fillText(String(label), w * 0.5, h * 0.45);
      ctx.restore();
    }
  }

  function getLegendParts(legendId, leg, isFlashing) {
    if (isFlashing) {
      return {
        skin: "#ffffff",
        sleeve: "#ffffff",
        cuff: "#ffffff",
        pants: "#ffffff",
        boots: "#ffffff",
        cape: "#ffffff",
      };
    }
    switch (legendId) {
      case "goku":
        return { skin: "#f5cfa0", sleeve: "#f97316", cuff: "#1d4ed8", pants: "#f97316", boots: "#1d4ed8", cape: null };
      case "vegeta":
        return { skin: "#f5cfa0", sleeve: "#1e40af", cuff: "#f8fafc", pants: "#1e3a8a", boots: "#f8fafc", cape: null };
      case "beerus":
        return { skin: "#b779e8", sleeve: "#b779e8", cuff: "#facc15", pants: "#1e293b", boots: "#b779e8", cape: null };
      case "naruto":
        return { skin: "#f6d2a2", sleeve: "#f97316", cuff: "#18181b", pants: "#f97316", boots: "#18181b", cape: null };
      case "sasuke":
        return { skin: "#f7d9b8", sleeve: "#e2e8f0", cuff: "#1e293b", pants: "#1e1b4b", boots: "#1e293b", cape: null };
      case "gon":
        return { skin: "#f5cfa0", sleeve: "#f5cfa0", cuff: "#16a34a", pants: "#15803d", boots: "#16a34a", cape: null };
      case "killua":
        return { skin: "#f8dcc0", sleeve: "#e2e8f0", cuff: "#1e293b", pants: "#1e293b", boots: "#334155", cape: null };
      case "saitama":
        return { skin: "#f5cfa0", sleeve: "#eab308", cuff: "#dc2626", pants: "#eab308", boots: "#dc2626", cape: "#f8fafc" };
      case "kira":
        return { skin: "#f6d8bc", sleeve: "#18181b", cuff: "#f8fafc", pants: "#18181b", boots: "#09090b", cape: null };
      case "luffy":
        return { skin: "#f4cca1", sleeve: "#dc2626", cuff: "#f4cca1", pants: "#2563eb", boots: "#78350f", cape: null };
      default:
        return { skin: "#f5cfa0", sleeve: leg.primary, cuff: leg.secondary, pants: leg.accent, boots: leg.secondary, cape: leg.cape };
    }
  }

  function drawLegendOutfit(targetCtx, legendId, leg, isFlashing, bobY, isBust = false) {
    const p = getLegendParts(legendId, leg, isFlashing);
    const y0 = isBust ? -2 : -10 + bobY;
    const h = isBust ? 18 : 25;

    if (isFlashing) {
      targetCtx.fillStyle = "#ffffff";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      return;
    }

    if (legendId === "goku") {
      targetCtx.fillStyle = "#f97316";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#1d4ed8";
      targetCtx.beginPath();
      targetCtx.moveTo(-6, y0);
      targetCtx.lineTo(8, y0);
      targetCtx.lineTo(2, y0 + 10);
      targetCtx.closePath();
      targetCtx.fill();
      if (!isBust) {
        targetCtx.fillRect(-14, y0 + 16, 28, 4.5);
        targetCtx.beginPath();
        targetCtx.moveTo(4, y0 + 20);
        targetCtx.lineTo(10, y0 + 27);
        targetCtx.lineTo(2, y0 + 27);
        targetCtx.closePath();
        targetCtx.fill();
      }
    } else if (legendId === "vegeta") {
      targetCtx.fillStyle = "#1e40af";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#f8fafc";
      roundRect(targetCtx, -13, y0 + 1, 26, isBust ? 14 : 18, 5);
      targetCtx.fill();
      targetCtx.fillStyle = "#facc15";
      targetCtx.fillRect(-10, y0, 6, 6);
      targetCtx.fillRect(4, y0, 6, 6);
      targetCtx.fillRect(-11, y0 + 9, 22, 2.5);
      if (!isBust) targetCtx.fillRect(-11, y0 + 14, 22, 2.5);
      targetCtx.fillStyle = "#e2e8f0";
      roundRect(targetCtx, -17, y0 - 1, 11, 8, 3);
      targetCtx.fill();
    } else if (legendId === "beerus") {
      targetCtx.fillStyle = "#b779e8";
      roundRect(targetCtx, -12, y0, 24, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#0f172a";
      targetCtx.beginPath();
      targetCtx.moveTo(-15, y0);
      targetCtx.lineTo(15, y0);
      targetCtx.lineTo(10, y0 + 10);
      targetCtx.lineTo(-10, y0 + 10);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.strokeStyle = "#facc15";
      targetCtx.lineWidth = 2.2;
      targetCtx.stroke();
      targetCtx.fillStyle = "#38bdf8";
      targetCtx.beginPath();
      targetCtx.arc(2, y0 + 5, 2.6, 0, Math.PI * 2);
      targetCtx.fill();
      if (!isBust) {
        targetCtx.fillStyle = "#0ea5e9";
        targetCtx.fillRect(-12, y0 + 18, 24, 5);
      }
    } else if (legendId === "naruto") {
      targetCtx.fillStyle = "#f97316";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#18181b";
      roundRect(targetCtx, -14, y0, 28, 11, 5);
      targetCtx.fill();
      targetCtx.fillStyle = "#f8fafc";
      targetCtx.fillRect(1, y0 + 2, 2.5, h - 4);
      targetCtx.strokeStyle = "#ef4444";
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.arc(-5, y0 + 7, 3.2, 0, Math.PI * 2);
      targetCtx.stroke();
    } else if (legendId === "sasuke") {
      targetCtx.fillStyle = "#e2e8f0";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#cbd5e1";
      targetCtx.beginPath();
      targetCtx.moveTo(-12, y0 + 3);
      targetCtx.lineTo(-8, y0 - 5);
      targetCtx.lineTo(4, y0 + 2);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = p.skin;
      targetCtx.beginPath();
      targetCtx.moveTo(-1, y0);
      targetCtx.lineTo(8, y0);
      targetCtx.lineTo(4, y0 + 8);
      targetCtx.closePath();
      targetCtx.fill();
      if (!isBust) {
        targetCtx.fillStyle = "#9333ea";
        roundRect(targetCtx, -15, y0 + 15, 30, 6, 3);
        targetCtx.fill();
      }
    } else if (legendId === "gon") {
      targetCtx.fillStyle = "#16a34a";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#f8fafc";
      targetCtx.fillRect(-1, y0 + 1, 6, 9);
      targetCtx.fillStyle = "#ef4444";
      targetCtx.fillRect(-14, y0, 28, 3);
      if (!isBust) {
        targetCtx.fillRect(-14, y0 + 21, 28, 3);
        targetCtx.fillStyle = "#14532d";
        targetCtx.fillRect(-14, y0 + 15, 28, 3.5);
      }
    } else if (legendId === "killua") {
      targetCtx.fillStyle = "#e2e8f0";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#1e293b";
      roundRect(targetCtx, -10, y0 - 2, 20, 9, 4);
      targetCtx.fill();
      targetCtx.fillStyle = "#60a5fa";
      targetCtx.fillRect(-14, y0 + 11, 28, 3);
    } else if (legendId === "kira") {
      // Dark Tailored Suit, White Dress Shirt V & Crimson Tie
      targetCtx.fillStyle = "#18181b";
      roundRect(targetCtx, -14, y0, 28, h, 6);
      targetCtx.fill();
      targetCtx.fillStyle = "#f8fafc";
      targetCtx.beginPath();
      targetCtx.moveTo(-4, y0);
      targetCtx.lineTo(8, y0);
      targetCtx.lineTo(2, y0 + 11);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = "#dc2626";
      targetCtx.fillRect(1, y0 + 1, 2.8, isBust ? 11 : 16);
    } else if (legendId === "luffy") {
      // Open Red Vest, Exposed Chest + X-Scar & Gold Waist Sash
      targetCtx.fillStyle = p.skin;
      roundRect(targetCtx, -13, y0, 26, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#dc2626";
      roundRect(targetCtx, -14, y0, 11, h, 5);
      targetCtx.fill();
      roundRect(targetCtx, 7, y0, 7, h, 4);
      targetCtx.fill();
      // Chest X scar
      targetCtx.strokeStyle = "#b45309";
      targetCtx.lineWidth = 1.6;
      targetCtx.beginPath();
      targetCtx.moveTo(-1, y0 + 5);
      targetCtx.lineTo(5, y0 + 11);
      targetCtx.moveTo(5, y0 + 5);
      targetCtx.lineTo(-1, y0 + 11);
      targetCtx.stroke();
      if (!isBust) {
        targetCtx.fillStyle = "#facc15";
        targetCtx.fillRect(-14, y0 + 16, 28, 4.5);
      }
    } else {
      targetCtx.fillStyle = "#eab308";
      roundRect(targetCtx, -14, y0, 28, h, 7);
      targetCtx.fill();
      targetCtx.fillStyle = "#f8fafc";
      roundRect(targetCtx, -12, y0 - 1, 24, 7, 3);
      targetCtx.fill();
      targetCtx.fillStyle = "#1e293b";
      targetCtx.beginPath();
      targetCtx.arc(-5, y0 + 3, 2.2, 0, Math.PI * 2);
      targetCtx.arc(7, y0 + 3, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
      if (!isBust) {
        targetCtx.fillStyle = "#1e293b";
        targetCtx.fillRect(-14, y0 + 16, 28, 4.5);
        targetCtx.fillStyle = "#fef08a";
        roundRect(targetCtx, 0, y0 + 15, 7, 6.5, 2);
        targetCtx.fill();
      }
    }
  }

  function drawLegendHead(targetCtx, legendId, leg, isFlashing, bobY) {
    const headY = -19 + bobY;
    const p = getLegendParts(legendId, leg, isFlashing);
    const skin = p.skin;
    const hairDark = isFlashing ? "#ffffff" : "#0f172a";

    if (legendId === "goku") {
      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.moveTo(-10, headY + 3);
      targetCtx.lineTo(-26, headY - 2);
      targetCtx.lineTo(-14, headY - 6);
      targetCtx.lineTo(-28, headY - 14);
      targetCtx.lineTo(-12, headY - 12);
      targetCtx.lineTo(-21, headY - 25);
      targetCtx.lineTo(-6, headY - 16);
      targetCtx.lineTo(1, headY - 29);
      targetCtx.lineTo(8, headY - 15);
      targetCtx.lineTo(20, headY - 21);
      targetCtx.lineTo(11, headY - 8);
      targetCtx.lineTo(20, headY - 4);
      targetCtx.lineTo(9, headY + 1);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 11, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.moveTo(-6, headY - 11);
      targetCtx.lineTo(14, headY - 11);
      targetCtx.lineTo(10, headY - 2);
      targetCtx.lineTo(4, headY - 7);
      targetCtx.lineTo(-2, headY - 1);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = "#0f172a";
      targetCtx.fillRect(4, headY - 2, 6, 3);
      targetCtx.fillStyle = "#ffffff";
      targetCtx.fillRect(6, headY - 1.5, 2, 1.5);
    } else if (legendId === "vegeta") {
      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.moveTo(-12, headY + 4);
      targetCtx.lineTo(-17, headY - 12);
      targetCtx.lineTo(-12, headY - 24);
      targetCtx.lineTo(-4, headY - 35);
      targetCtx.lineTo(4, headY - 33);
      targetCtx.lineTo(12, headY - 22);
      targetCtx.lineTo(10, headY - 5);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 10.5, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.moveTo(-9, headY - 9);
      targetCtx.lineTo(11, headY - 10);
      targetCtx.lineTo(5, headY - 3);
      targetCtx.lineTo(0, headY - 8);
      targetCtx.lineTo(-7, headY - 2);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = "#0f172a";
      targetCtx.beginPath();
      targetCtx.moveTo(2, headY - 4);
      targetCtx.lineTo(10, headY - 2);
      targetCtx.lineTo(9, headY + 1);
      targetCtx.lineTo(3, headY);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (legendId === "beerus") {
      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.moveTo(-8, headY - 5);
      targetCtx.lineTo(-17, headY - 30);
      targetCtx.lineTo(-1, headY - 10);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.beginPath();
      targetCtx.moveTo(2, headY - 7);
      targetCtx.lineTo(9, headY - 29);
      targetCtx.lineTo(11, headY - 7);
      targetCtx.closePath();
      targetCtx.fill();

      if (!isFlashing) {
        targetCtx.fillStyle = "#f472b6";
        targetCtx.beginPath();
        targetCtx.moveTo(-7, headY - 8);
        targetCtx.lineTo(-14, headY - 24);
        targetCtx.lineTo(-3, headY - 11);
        targetCtx.closePath();
        targetCtx.fill();
      }

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.ellipse(0, headY, 11.5, 10.5, 0, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.beginPath();
      targetCtx.roundRect(4, headY - 2, 10, 7, 3);
      targetCtx.fill();

      targetCtx.strokeStyle = isFlashing ? "#ffffff" : "#facc15";
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.arc(-9, headY - 2, 2.8, 0, Math.PI * 2);
      targetCtx.stroke();

      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#fde047";
      targetCtx.beginPath();
      targetCtx.ellipse(5, headY - 2, 3.8, 2.2, -0.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = "#0f172a";
      targetCtx.fillRect(6, headY - 3, 1.5, 2.5);
    } else if (legendId === "naruto") {
      const blond = isFlashing ? "#ffffff" : "#facc15";
      targetCtx.fillStyle = blond;
      targetCtx.beginPath();
      targetCtx.moveTo(-12, headY + 2);
      targetCtx.lineTo(-20, headY - 4);
      targetCtx.lineTo(-14, headY - 10);
      targetCtx.lineTo(-18, headY - 20);
      targetCtx.lineTo(-7, headY - 17);
      targetCtx.lineTo(-3, headY - 27);
      targetCtx.lineTo(5, headY - 18);
      targetCtx.lineTo(14, headY - 23);
      targetCtx.lineTo(11, headY - 10);
      targetCtx.lineTo(17, headY - 8);
      targetCtx.lineTo(9, headY);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 11, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#1e293b";
      targetCtx.fillRect(-11, headY - 9, 23, 5);
      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#cbd5e1";
      roundRect(targetCtx, 0, headY - 9, 11, 5, 1.5);
      targetCtx.fill();

      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#0284c7";
      targetCtx.fillRect(4, headY - 2, 4.5, 3.2);
      if (!isFlashing) {
        targetCtx.strokeStyle = "#78350f";
        targetCtx.lineWidth = 1.2;
        targetCtx.beginPath();
        targetCtx.moveTo(0, headY + 3);
        targetCtx.lineTo(5, headY + 2.5);
        targetCtx.moveTo(0, headY + 5.5);
        targetCtx.lineTo(5, headY + 5);
        targetCtx.stroke();
      }
    } else if (legendId === "sasuke") {
      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.moveTo(-6, headY + 4);
      targetCtx.lineTo(-22, headY - 4);
      targetCtx.lineTo(-14, headY - 9);
      targetCtx.lineTo(-23, headY - 17);
      targetCtx.lineTo(-9, headY - 15);
      targetCtx.lineTo(-11, headY - 24);
      targetCtx.lineTo(3, headY - 17);
      targetCtx.lineTo(13, headY - 12);
      targetCtx.lineTo(10, headY + 3);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 10.5, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.moveTo(-2, headY - 11);
      targetCtx.lineTo(12, headY - 10);
      targetCtx.lineTo(13, headY + 4);
      targetCtx.lineTo(9, headY - 2);
      targetCtx.lineTo(2, headY + 5);
      targetCtx.lineTo(-1, headY - 4);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#ef4444";
      targetCtx.fillRect(4, headY - 2, 5, 3);
      targetCtx.fillStyle = "#0f172a";
      targetCtx.fillRect(6, headY - 1.5, 1.5, 2);
    } else if (legendId === "gon") {
      const gonHair = isFlashing ? "#ffffff" : "#064e3b";
      targetCtx.fillStyle = gonHair;
      targetCtx.beginPath();
      targetCtx.moveTo(-12, headY + 2);
      targetCtx.lineTo(-15, headY - 16);
      targetCtx.lineTo(-9, headY - 33);
      targetCtx.lineTo(-2, headY - 25);
      targetCtx.lineTo(2, headY - 36);
      targetCtx.lineTo(9, headY - 24);
      targetCtx.lineTo(13, headY - 30);
      targetCtx.lineTo(11, headY - 8);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 11, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = gonHair;
      targetCtx.beginPath();
      targetCtx.moveTo(-10, headY - 8);
      targetCtx.lineTo(12, headY - 9);
      targetCtx.lineTo(8, headY - 3);
      targetCtx.lineTo(2, headY - 7);
      targetCtx.lineTo(-4, headY - 2);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#78350f";
      targetCtx.beginPath();
      targetCtx.arc(6, headY, 2.8, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = "#ffffff";
      targetCtx.fillRect(6.5, headY - 1.5, 1.3, 1.3);
    } else if (legendId === "killua") {
      const silver = isFlashing ? "#ffffff" : "#e2e8f0";
      targetCtx.fillStyle = silver;
      targetCtx.beginPath();
      targetCtx.moveTo(-12, headY + 4);
      targetCtx.lineTo(-19, headY - 2);
      targetCtx.lineTo(-15, headY - 10);
      targetCtx.lineTo(-17, headY - 19);
      targetCtx.lineTo(-6, headY - 18);
      targetCtx.lineTo(0, headY - 24);
      targetCtx.lineTo(8, headY - 18);
      targetCtx.lineTo(16, headY - 15);
      targetCtx.lineTo(12, headY - 4);
      targetCtx.lineTo(15, headY + 2);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 10.5, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = silver;
      targetCtx.beginPath();
      targetCtx.moveTo(-9, headY - 10);
      targetCtx.lineTo(12, headY - 9);
      targetCtx.lineTo(10, headY + 1);
      targetCtx.lineTo(4, headY - 4);
      targetCtx.lineTo(-1, headY + 2);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#0284c7";
      targetCtx.fillRect(4, headY - 1.5, 5, 3);
      targetCtx.fillStyle = "#38bdf8";
      targetCtx.fillRect(5, headY - 1, 2, 1.5);
    } else if (legendId === "kira") {
      const brown = isFlashing ? "#ffffff" : "#5c3a21";
      // Neat Swept Brown Light Yagami Hair
      targetCtx.fillStyle = brown;
      targetCtx.beginPath();
      targetCtx.moveTo(-12, headY + 4);
      targetCtx.lineTo(-15, headY - 8);
      targetCtx.lineTo(-9, headY - 16);
      targetCtx.lineTo(2, headY - 17);
      targetCtx.lineTo(12, headY - 12);
      targetCtx.lineTo(11, headY + 2);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 10.5, 0, Math.PI * 2);
      targetCtx.fill();

      // Layered Bangs
      targetCtx.fillStyle = brown;
      targetCtx.beginPath();
      targetCtx.moveTo(-10, headY - 9);
      targetCtx.lineTo(12, headY - 9);
      targetCtx.lineTo(12, headY + 1);
      targetCtx.lineTo(7, headY - 4);
      targetCtx.lineTo(1, headY + 1);
      targetCtx.lineTo(-5, headY - 4);
      targetCtx.closePath();
      targetCtx.fill();

      // Sharp Crimson Kira Eyes
      targetCtx.fillStyle = isFlashing ? "#ffffff" : "#dc2626";
      targetCtx.fillRect(4, headY - 2, 5.5, 2.8);
      targetCtx.fillStyle = "#0f172a";
      targetCtx.fillRect(6.5, headY - 1.5, 1.6, 1.8);
    } else if (legendId === "luffy") {
      // Messy Black Hair + Face + Cheek Scar + Iconic Straw Hat
      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.arc(0, headY - 1, 12, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.arc(1, headY + 1, 10.5, 0, Math.PI * 2);
      targetCtx.fill();

      // Hair Tufts
      targetCtx.fillStyle = hairDark;
      targetCtx.beginPath();
      targetCtx.moveTo(-9, headY - 8);
      targetCtx.lineTo(11, headY - 8);
      targetCtx.lineTo(8, headY - 2);
      targetCtx.lineTo(3, headY - 6);
      targetCtx.lineTo(-2, headY - 2);
      targetCtx.closePath();
      targetCtx.fill();

      // Straw Hat with Red Band
      const hatGold = isFlashing ? "#ffffff" : "#facc15";
      const bandRed = isFlashing ? "#ffffff" : "#dc2626";
      targetCtx.fillStyle = hatGold;
      targetCtx.beginPath();
      targetCtx.arc(0, headY - 8, 11.5, Math.PI, 0);
      targetCtx.fill();
      targetCtx.fillStyle = bandRed;
      targetCtx.fillRect(-11.5, headY - 10.5, 23, 3.2);
      targetCtx.fillStyle = hatGold;
      roundRect(targetCtx, -17, headY - 8, 34, 3.6, 1.8);
      targetCtx.fill();

      // Eye + Scar under eye + Wide Grin
      targetCtx.fillStyle = "#0f172a";
      targetCtx.fillRect(4, headY - 2, 4.8, 3.2);
      if (!isFlashing) {
        targetCtx.strokeStyle = "#78350f";
        targetCtx.lineWidth = 1.3;
        targetCtx.beginPath();
        targetCtx.moveTo(4, headY + 3.5);
        targetCtx.lineTo(8, headY + 3.5);
        targetCtx.stroke();
      }
    } else {
      targetCtx.fillStyle = skin;
      targetCtx.beginPath();
      targetCtx.ellipse(0, headY, 11.5, 12.8, 0, 0, Math.PI * 2);
      targetCtx.fill();

      if (!isFlashing) {
        targetCtx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        targetCtx.lineWidth = 2.2;
        targetCtx.lineCap = "round";
        targetCtx.beginPath();
        targetCtx.arc(-3, headY - 3, 6.5, -Math.PI * 0.82, -Math.PI * 0.35);
        targetCtx.stroke();
      }

      targetCtx.fillStyle = "#0f172a";
      targetCtx.fillRect(2, headY - 4, 7.5, 1.5);
      targetCtx.fillStyle = "#ffffff";
      targetCtx.fillRect(3, headY - 2, 5.5, 3);
      targetCtx.fillStyle = "#0f172a";
      targetCtx.fillRect(5, headY - 1.5, 2.2, 2);
    }
  }

  function drawFighter(ctx, f, stage, nowSec) {
    const leg = Engine.LEGENDS[f.legendId] || Engine.LEGENDS.goku;
    const wDef = Engine.WEAPONS[f.weapon] || Engine.WEAPONS.unarmed;
    const parts = getLegendParts(f.legendId, leg, f.flashTimer > 0);
    const drawX = f.x;
    const drawY = f.y;

    // Ground Shadow
    for (const p of stage.platforms) {
      if (drawX >= p.x && drawX <= p.x + p.w && p.y >= drawY + 24 && p.y - drawY < 160) {
        const dist = p.y - (drawY + 28);
        const sScale = Math.max(0.35, 1 - dist / 160);
        ctx.fillStyle = `rgba(0,0,0,${0.38 * sScale})`;
        ctx.beginPath();
        ctx.ellipse(drawX, p.y + 2, 20 * sScale, 5 * sScale, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    ctx.save();
    ctx.translate(drawX, drawY);

    if (f.invulnTimer > 0 && Math.floor(nowSec * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    if (f.dodgeTimer > 0) {
      ctx.strokeStyle = leg.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (Engine.canUseSpecial(f) && (!f.attack || !f.attack.moveName)) {
      ctx.save();
      ctx.strokeStyle = leg.secondary || "#fde047";
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.36 + Math.sin(nowSec * 7) * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, 26, 20 + Math.sin(nowSec * 6) * 2, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (f.invulnTimer > 1.2 && f.y < -140) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.45)";
      roundRect(ctx, -34, 28, 68, 8, 4);
      ctx.fill();
    }

    // Nameplate
    ctx.font = '800 12px "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    const isMe = activeMode === "online" ? f.id === myClientId : f.slot === 0;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(8, 22, 15, 0.85)";
    ctx.strokeText(f.name, 0, -47);
    ctx.fillStyle = isMe ? "#fde047" : "#ffffff";
    ctx.fillText(f.name, 0, -47);

    ctx.save();
    ctx.scale(f.facing, 1);

    const speedRatio = Math.min(1, Math.abs(f.vx) / 360);
    const runCycle = f.grounded && Math.abs(f.vx) > 35 ? Math.sin(nowSec * 22) : 0;
    const bob = f.grounded ? Math.abs(runCycle) * -2.5 : Math.sin(nowSec * 8) * 1.2;

    const pose = computeFighterPose(f, leg, nowSec, runCycle, bob);
    ctx.translate(pose.bodyX, pose.bodyY);
    ctx.rotate(pose.lean);
    ctx.scale(pose.squashX, pose.squashY);

    // Special Aura Flare or Saitama Cape
    const capeWave = Math.sin(nowSec * 14 + f.slot) * 4 + speedRatio * 10 + (pose.attackPhase === "active" ? 8 : 0);
    if (parts.cape) {
      ctx.fillStyle = parts.cape;
      ctx.beginPath();
      ctx.moveTo(-8, -10 + bob);
      ctx.quadraticCurveTo(-26 - speedRatio * 15, -2 + capeWave * 0.4, -30 - speedRatio * 19, 19 + capeWave * 0.6);
      ctx.lineTo(-10, 14 + bob);
      ctx.closePath();
      ctx.fill();
    } else if ((pose.move && pose.move.isSpecial) || f.dodgeTimer > 0) {
      ctx.strokeStyle = leg.secondary;
      ctx.lineWidth = pose.move && pose.move.isSpecial ? 3 : 2;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24 + Math.sin(nowSec * 42) * 3, 33 + Math.cos(nowSec * 36) * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Back Arm
    const backHand = getHandPos(-5, -4 + bob, pose.backArmAngle, pose.backArmReach);
    drawArmLimb(ctx, -5, -4 + bob, pose.backArmAngle, pose.backArmReach, parts.sleeve, parts.cuff);
    if (f.weapon === "katars" && (!pose.move || !pose.move.isSpecial)) {
      drawWeaponGlyph(ctx, "katars", wDef.color, 0.92, backHand.x, backHand.y, pose.backArmAngle + 1.55);
    }

    // Legs & Boots
    const lStride = f.grounded ? runCycle * 10 : -5;
    const rStride = f.grounded ? -runCycle * 10 : 7;
    ctx.strokeStyle = parts.pants;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(-5, 11 + bob);
    ctx.lineTo(-7 + lStride + pose.legShift, 25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(5, 11 + bob);
    ctx.lineTo(7 + rStride + pose.legShift, 25);
    ctx.stroke();

    ctx.fillStyle = parts.boots;
    roundRect(ctx, -11 + lStride + pose.legShift, 22, 10, 6, 3);
    ctx.fill();
    roundRect(ctx, 3 + rStride + pose.legShift, 22, 10, 6, 3);
    ctx.fill();

    // Outfit & Head
    drawLegendOutfit(ctx, f.legendId, leg, f.flashTimer > 0, bob, false);
    drawLegendHead(ctx, f.legendId, leg, f.flashTimer > 0, bob);

    // Front Arm & Gripped Weapon
    const shoulderX = 5;
    const shoulderY = -3 + bob;
    const handPos = getHandPos(shoulderX, shoulderY, pose.frontArmAngle, pose.frontArmReach);

    drawArmLimb(ctx, shoulderX, shoulderY, pose.frontArmAngle, pose.frontArmReach, parts.sleeve, parts.cuff);

    const hideWeaponForSpecial = Boolean(pose.move && pose.move.isSpecial);
    if (!hideWeaponForSpecial) {
      if (f.weapon === "katars") {
        drawWeaponGlyph(ctx, "katars", wDef.color, 1, handPos.x, handPos.y, pose.weaponRot);
      } else if (f.weapon !== "unarmed") {
        if (pose.attackPhase === "active") {
          ctx.save();
          ctx.globalAlpha = 0.34;
          drawWeaponGlyph(ctx, f.weapon, leg.secondary, 1.08, handPos.x, handPos.y, pose.weaponRot - pose.trailDelta);
          ctx.restore();
        }
        drawWeaponGlyph(ctx, f.weapon, wDef.color, 1.08, handPos.x, handPos.y, pose.weaponRot);
      } else {
        ctx.fillStyle = parts.cuff;
        ctx.beginPath();
        ctx.arc(handPos.x, handPos.y, pose.attackPhase === "active" ? 6.8 : 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Attack & Special Move VFX on Fighter
    if (pose.move) {
      const fxCol = pose.move.isSpecial ? leg.secondary : pose.move.heavy ? leg.secondary : wDef.color;
      if (pose.move.isSpecial) {
        drawSpecialFighterVfx(ctx, f, pose, handPos, backHand, nowSec, fxCol, leg.primary);
      } else if (pose.attackPhase === "startup") {
        const chargeR = 14 + (1 - pose.phaseProgress) * 14;
        ctx.strokeStyle = leg.secondary;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.4 + pose.phaseProgress * 0.5;
        ctx.beginPath();
        ctx.arc(handPos.x, handPos.y, chargeR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        drawAttackVfx(ctx, pose.move, fxCol, leg.primary, pose);
      }
    }

    ctx.restore();
    ctx.restore();
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  }

  function lerpNum(a, b, t) {
    return a + (b - a) * Math.max(0, Math.min(1, t));
  }

  function getHandPos(sx, sy, angle, reach) {
    return {
      x: sx + Math.cos(angle) * reach,
      y: sy + Math.sin(angle) * reach,
    };
  }

  function drawArmLimb(ctx, sx, sy, angle, reach, sleeveCol, cuffCol) {
    const hand = getHandPos(sx, sy, angle, reach);
    const midX = (sx + hand.x) * 0.5 - Math.sin(angle) * 3.5;
    const midY = (sy + hand.y) * 0.5 + Math.cos(angle) * 3.5;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = sleeveCol;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(midX, midY);
    ctx.lineTo(hand.x, hand.y);
    ctx.stroke();

    ctx.fillStyle = cuffCol;
    ctx.beginPath();
    ctx.arc(hand.x, hand.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function computeFighterPose(f, leg, nowSec, runCycle, bob) {
    const baseLean = f.hitstunTimer > 0 ? -0.36 : Math.max(-0.22, Math.min(0.22, (f.vx * f.facing) / 1700));
    const idleSway = Math.sin(nowSec * 4.5 + f.slot) * 0.08;
    const pose = {
      bodyX: 0,
      bodyY: 0,
      lean: baseLean,
      squashX: 1,
      squashY: 1,
      legShift: 0,
      frontArmAngle: f.grounded ? 0.35 + runCycle * -0.45 + idleSway : -0.35,
      frontArmReach: 13,
      backArmAngle: f.grounded ? 2.55 + runCycle * 0.45 - idleSway : 2.25,
      backArmReach: 12,
      weaponRot: -0.35 + idleSway,
      trailDelta: 0.45,
      attackPhase: null,
      phaseProgress: 0,
      move: null,
    };

    if (!f.attack) return pose;

    const m = Engine.getMoveDef(f.legendId, f.weapon, f.attack.moveName);
    if (!m) return pose;

    pose.move = m;
    const dexScale = m.isSpecial ? 1 : 1.08 - leg.dex * 0.015;
    const startup = Math.max(0.03, m.startup * dexScale);
    const active = Math.max(0.05, m.active);
    const recovery = Math.max(0.06, m.recovery * dexScale);
    const t = f.attack.elapsed;

    let phase = "recovery";
    let u = 1;
    if (t < startup) {
      phase = "startup";
      u = t / startup;
    } else if (t < startup + active) {
      phase = "active";
      u = (t - startup) / active;
    } else {
      phase = "recovery";
      u = Math.min(1, (t - startup - active) / recovery);
    }

    pose.attackPhase = phase;
    pose.phaseProgress = u;

    // Signature Character Special Poses
    if (m.vfx === "kamehameha") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(0, -8, e);
        pose.bodyY = lerpNum(0, 4, e);
        pose.lean = lerpNum(baseLean, -0.22, e);
        pose.frontArmAngle = lerpNum(0.4, 2.35, e);
        pose.frontArmReach = 15;
        pose.backArmAngle = lerpNum(2.4, 2.55, e);
        pose.backArmReach = 15;
      } else if (phase === "active") {
        const e = easeOutCubic(Math.min(1, u * 3));
        pose.bodyX = lerpNum(-6, 7, e);
        pose.lean = lerpNum(-0.15, 0.24, e);
        pose.frontArmAngle = 0.02;
        pose.frontArmReach = 22;
        pose.backArmAngle = -0.05;
        pose.backArmReach = 21;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(7, 0, e);
        pose.lean = lerpNum(0.24, baseLean, e);
        pose.frontArmAngle = lerpNum(0.02, 0.35, e);
        pose.frontArmReach = lerpNum(22, 13, e);
      }
      return pose;
    }

    if (m.vfx === "finalflash") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyY = lerpNum(0, -3, e);
        pose.lean = lerpNum(baseLean, -0.2, e);
        pose.frontArmAngle = lerpNum(0.3, -0.75, e);
        pose.frontArmReach = 18;
        pose.backArmAngle = lerpNum(2.4, 3.6, e);
        pose.backArmReach = 18;
      } else if (phase === "active") {
        pose.bodyX = 6;
        pose.lean = 0.22;
        pose.frontArmAngle = 0.04;
        pose.frontArmReach = 23;
        pose.backArmAngle = -0.06;
        pose.backArmReach = 22;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(6, 0, e);
        pose.lean = lerpNum(0.22, baseLean, e);
        pose.frontArmAngle = lerpNum(0.04, 0.35, e);
      }
      return pose;
    }

    if (m.vfx === "hakai") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.lean = lerpNum(baseLean, -0.1, e);
        pose.frontArmAngle = lerpNum(0.3, -0.15, e);
        pose.frontArmReach = lerpNum(13, 21, e);
        pose.backArmAngle = 2.6;
      } else if (phase === "active") {
        pose.lean = 0.08;
        pose.frontArmAngle = -0.05;
        pose.frontArmReach = 24;
        pose.backArmAngle = 2.75;
      } else {
        const e = easeOutCubic(u);
        pose.frontArmAngle = lerpNum(-0.05, 0.35, e);
        pose.frontArmReach = lerpNum(24, 13, e);
      }
      return pose;
    }

    if (m.vfx === "rasengan") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyY = 4 * e;
        pose.lean = -0.18 * e;
        pose.frontArmAngle = lerpNum(0.4, -0.95, e);
        pose.frontArmReach = 16;
        pose.backArmAngle = 2.1;
      } else if (phase === "active") {
        pose.bodyX = 10;
        pose.lean = 0.36;
        pose.squashX = 1.12;
        pose.squashY = 0.92;
        pose.frontArmAngle = -0.02;
        pose.frontArmReach = 24;
        pose.backArmAngle = 2.85;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(10, 0, e);
        pose.frontArmAngle = lerpNum(-0.02, 0.35, e);
      }
      return pose;
    }

    if (m.vfx === "chidori") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyY = 5 * e;
        pose.lean = 0.25 * e;
        pose.frontArmAngle = lerpNum(0.4, 2.25, e);
        pose.frontArmReach = 17;
        pose.backArmAngle = -0.6;
      } else if (phase === "active") {
        pose.bodyX = 13;
        pose.lean = 0.42;
        pose.squashX = 1.16;
        pose.squashY = 0.88;
        pose.frontArmAngle = 0.02;
        pose.frontArmReach = 25;
        pose.backArmAngle = 2.95;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(13, 0, e);
        pose.frontArmAngle = lerpNum(0.02, 0.35, e);
      }
      return pose;
    }

    if (m.vfx === "godspeed") {
      if (phase === "startup") {
        pose.bodyY = 4;
        pose.lean = 0.2;
        pose.frontArmAngle = 2.2;
      } else if (phase === "active") {
        const osc = Math.sin(u * Math.PI * 8);
        pose.bodyX = 9;
        pose.lean = 0.34;
        pose.frontArmAngle = osc * 0.42;
        pose.frontArmReach = 19 + Math.abs(osc) * 8;
        pose.backArmAngle = -osc * 0.42;
        pose.backArmReach = 18 + Math.abs(osc) * 8;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(9, 0, e);
        pose.frontArmAngle = lerpNum(0.1, 0.35, e);
      }
      return pose;
    }

    if (m.vfx === "jajanken" || m.vfx === "seriouspunch") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(0, -9, e);
        pose.lean = lerpNum(baseLean, -0.3, e);
        pose.frontArmAngle = lerpNum(0.3, 2.8, e);
        pose.frontArmReach = 14;
      } else if (phase === "active") {
        const e = easeOutCubic(Math.min(1, u * 2.5));
        pose.bodyX = lerpNum(-6, 13, e);
        pose.lean = lerpNum(-0.2, 0.38, e);
        pose.squashX = 1.14;
        pose.squashY = 0.9;
        pose.frontArmAngle = 0;
        pose.frontArmReach = 26;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(13, 0, e);
        pose.frontArmAngle = lerpNum(0, 0.35, e);
      }
      return pose;
    }

    if (m.vfx === "deathnote") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyY = -2 * e;
        pose.lean = lerpNum(baseLean, -0.08, e);
        pose.backArmAngle = 0.45;
        pose.backArmReach = 14;
        pose.frontArmAngle = -0.25 + Math.sin(u * Math.PI * 6) * 0.25;
        pose.frontArmReach = 15;
      } else if (phase === "active") {
        pose.lean = 0.14;
        pose.backArmAngle = 0.35;
        pose.backArmReach = 16;
        pose.frontArmAngle = -0.55;
        pose.frontArmReach = 20;
      } else {
        const e = easeOutCubic(u);
        pose.frontArmAngle = lerpNum(-0.55, 0.35, e);
      }
      return pose;
    }

    if (m.vfx === "gumgumpistol") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(0, -8, e);
        pose.lean = lerpNum(baseLean, 0.2, e);
        pose.frontArmAngle = lerpNum(0.3, Math.PI, e);
        pose.frontArmReach = lerpNum(13, 30, e);
        pose.backArmAngle = 0.4;
      } else if (phase === "active") {
        pose.bodyX = 8;
        pose.lean = 0.26;
        pose.frontArmAngle = 0;
        pose.frontArmReach = 12;
        pose.backArmAngle = 2.6;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(8, 0, e);
        pose.frontArmAngle = lerpNum(0, 0.35, e);
        pose.frontArmReach = 13;
      }
      return pose;
    }

    const isUppercut =
      f.attack.moveName === "nlight2" ||
      f.attack.moveName === "slight2" ||
      f.attack.moveName === "recovery";
    const isCombo3 =
      f.attack.moveName === "nlight3" ||
      f.attack.moveName === "slight3";

    if (m.vfx === "thrust") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(0, -7, e);
        pose.lean = lerpNum(baseLean, -0.22, e);
        pose.squashX = lerpNum(1, 0.92, e);
        pose.squashY = lerpNum(1, 1.07, e);
        pose.frontArmAngle = lerpNum(0.3, 2.75, e);
        pose.frontArmReach = lerpNum(13, 9, e);
        pose.backArmAngle = lerpNum(2.4, 0.5, e);
        pose.weaponRot = Math.PI * 0.52;
      } else if (phase === "active") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(-4, 12, e);
        pose.lean = lerpNum(-0.1, 0.32, e);
        pose.squashX = lerpNum(1.12, 1.04, e);
        pose.squashY = lerpNum(0.9, 0.96, e);
        pose.legShift = -4;
        pose.frontArmAngle = lerpNum(0.1, -0.04, e);
        pose.frontArmReach = lerpNum(18, 25, e);
        pose.backArmAngle = 2.8;
        pose.weaponRot = Math.PI * 0.5;
        pose.trailDelta = 0.22;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(10, 0, e);
        pose.lean = lerpNum(0.28, baseLean, e);
        pose.frontArmAngle = lerpNum(-0.04, 0.35, e);
        pose.frontArmReach = lerpNum(24, 13, e);
        pose.weaponRot = lerpNum(Math.PI * 0.5, -0.35, e);
      }
    } else if (m.vfx === "slam" || m.isGP) {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyY = lerpNum(0, -6, e);
        pose.lean = lerpNum(baseLean, -0.26, e);
        pose.squashX = lerpNum(1, 0.9, e);
        pose.squashY = lerpNum(1, 1.12, e);
        pose.frontArmAngle = lerpNum(0.2, -2.15, e);
        pose.frontArmReach = 17;
        pose.backArmAngle = lerpNum(2.3, -2.1, e);
        pose.weaponRot = lerpNum(-0.4, -1.65, e);
      } else if (phase === "active") {
        const e = easeOutCubic(u);
        pose.bodyY = lerpNum(-4, 5, e);
        pose.bodyX = lerpNum(0, 7, e);
        pose.lean = lerpNum(-0.15, 0.42, e);
        pose.squashX = lerpNum(0.95, 1.16, e);
        pose.squashY = lerpNum(1.06, 0.86, e);
        pose.frontArmAngle = lerpNum(-2.1, 0.85, e);
        pose.frontArmReach = 20;
        pose.backArmAngle = 2.6;
        pose.weaponRot = lerpNum(-1.6, 1.95, e);
        pose.trailDelta = 0.72;
      } else {
        const e = easeOutCubic(u);
        pose.bodyY = lerpNum(5, 0, e);
        pose.lean = lerpNum(0.38, baseLean, e);
        pose.frontArmAngle = lerpNum(0.85, 0.35, e);
        pose.frontArmReach = lerpNum(20, 13, e);
        pose.weaponRot = lerpNum(1.85, -0.35, e);
      }
    } else if (m.vfx === "spin") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.lean = lerpNum(baseLean, -0.25, e);
        pose.frontArmAngle = lerpNum(0.3, -1.5, e);
        pose.weaponRot = -1.2;
      } else if (phase === "active") {
        const spin = u * Math.PI * 3.8;
        pose.lean = Math.sin(spin) * 0.22;
        pose.frontArmAngle = spin;
        pose.frontArmReach = 18;
        pose.backArmAngle = spin + Math.PI;
        pose.weaponRot = spin + Math.PI * 0.5;
        pose.trailDelta = 0.85;
      } else {
        const e = easeOutCubic(u);
        pose.lean = lerpNum(0.18, baseLean, e);
        pose.frontArmAngle = lerpNum(0.9, 0.35, e);
        pose.weaponRot = lerpNum(1.1, -0.35, e);
      }
    } else if (m.vfx === "flurry") {
      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(0, -5, e);
        pose.lean = -0.18 * e;
        pose.frontArmAngle = -1.2;
        pose.backArmAngle = 2.6;
        pose.weaponRot = -0.9;
      } else if (phase === "active") {
        const osc = Math.sin(u * Math.PI * 3.5);
        pose.bodyX = 7;
        pose.lean = 0.24;
        pose.frontArmAngle = -0.3 + osc * 0.85;
        pose.frontArmReach = 17 + Math.abs(osc) * 5;
        pose.backArmAngle = -0.2 - osc * 0.85;
        pose.backArmReach = 16 + Math.abs(osc) * 5;
        pose.weaponRot = pose.frontArmAngle + 1.4;
        pose.trailDelta = 0.55;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(7, 0, e);
        pose.frontArmAngle = lerpNum(0.2, 0.35, e);
        pose.weaponRot = lerpNum(0.6, -0.35, e);
      }
    } else {
      const startAng = isUppercut ? 1.15 : isCombo3 ? -2.35 : -1.95;
      const endAng = isUppercut ? -1.45 : isCombo3 ? 1.18 : 0.92;
      const startWep = isUppercut ? 2.1 : isCombo3 ? -1.85 : -1.45;
      const endWep = isUppercut ? -1.1 : isCombo3 ? 2.15 : 1.75;

      if (phase === "startup") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(0, isCombo3 ? -9 : -6, e);
        pose.lean = lerpNum(baseLean, isUppercut ? 0.16 : isCombo3 ? -0.32 : -0.24, e);
        pose.squashX = lerpNum(1, 0.94, e);
        pose.squashY = lerpNum(1, 1.07, e);
        pose.frontArmAngle = lerpNum(0.25, startAng, e);
        pose.frontArmReach = lerpNum(13, isCombo3 ? 18 : 16, e);
        pose.backArmAngle = 2.55;
        pose.weaponRot = lerpNum(-0.35, startWep, e);
      } else if (phase === "active") {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(-4, isCombo3 ? 12 : 9, e);
        pose.lean = lerpNum(-0.1, isUppercut ? -0.18 : isCombo3 ? 0.4 : 0.32, e);
        pose.squashX = isCombo3 ? 1.13 : 1.08;
        pose.squashY = isCombo3 ? 0.9 : 0.94;
        pose.frontArmAngle = lerpNum(startAng, endAng, e);
        pose.frontArmReach = isCombo3 ? 23 : 20;
        pose.backArmAngle = 2.75;
        pose.weaponRot = lerpNum(startWep, endWep, e);
        pose.trailDelta = isUppercut ? -0.68 : isCombo3 ? 0.9 : 0.68;
      } else {
        const e = easeOutCubic(u);
        pose.bodyX = lerpNum(isCombo3 ? 12 : 9, 0, e);
        pose.lean = lerpNum(0.28, baseLean, e);
        pose.frontArmAngle = lerpNum(endAng, 0.35, e);
        pose.frontArmReach = lerpNum(isCombo3 ? 23 : 20, 13, e);
        pose.weaponRot = lerpNum(endWep, -0.35, e);
      }
    }

    return pose;
  }

  function drawSpecialFighterVfx(ctx, f, pose, handPos, backHand, nowSec, fxCol, primaryCol) {
    const m = pose.move;
    const u = pose.phaseProgress;
    ctx.save();

    if (m.vfx === "kamehameha" && pose.attackPhase === "startup") {
      // Glowing cyan Ki sphere charging between Goku's cupped hands at his hip
      const orbR = 6 + u * 15 + Math.sin(nowSec * 50) * 2;
      const g = ctx.createRadialGradient(handPos.x, handPos.y, 2, handPos.x, handPos.y, orbR * 1.9);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.4, "#38bdf8");
      g.addColorStop(1, "rgba(14, 165, 233, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(handPos.x, handPos.y, orbR * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = nowSec * 12 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(handPos.x + Math.cos(a) * orbR * 1.7, handPos.y + Math.sin(a) * orbR * 1.7);
        ctx.lineTo(handPos.x + Math.cos(a) * orbR * 0.6, handPos.y + Math.sin(a) * orbR * 0.6);
        ctx.stroke();
      }
    } else if (m.vfx === "finalflash" && pose.attackPhase === "startup") {
      // Golden Final Flash energy converging on both spread hands
      for (const h of [handPos, backHand]) {
        const r = 7 + u * 13;
        const g = ctx.createRadialGradient(h.x, h.y, 1, h.x, h.y, r * 1.8);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.45, "#facc15");
        g.addColorStop(1, "rgba(250, 204, 21, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(h.x, h.y, r * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(handPos.x, handPos.y);
      ctx.lineTo((handPos.x + backHand.x) * 0.5, (handPos.y + backHand.y) * 0.5 + Math.sin(nowSec * 60) * 8);
      ctx.lineTo(backHand.x, backHand.y);
      ctx.stroke();
    } else if (m.vfx === "hakai" && pose.attackPhase === "startup") {
      // Purple Hakai destruction orb forming on Beerus's extended fingertips
      const r = 6 + u * 16;
      const g = ctx.createRadialGradient(handPos.x + 12, handPos.y, 2, handPos.x + 12, handPos.y, r * 1.7);
      g.addColorStop(0, "#1e0536");
      g.addColorStop(0.45, "#a855f7");
      g.addColorStop(1, "rgba(168, 85, 247, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(handPos.x + 12, handPos.y, r * 1.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.vfx === "rasengan") {
      // Spinning blue spiral Rasengan orb in Naruto's palm
      const r = pose.attackPhase === "startup" ? 8 + u * 12 : 24 + Math.sin(nowSec * 45) * 2;
      const cx = handPos.x + (pose.attackPhase === "active" ? 8 : 0);
      const cy = handPos.y;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.45);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, "#38bdf8");
      g.addColorStop(0.85, "#0284c7");
      g.addColorStop(1, "rgba(2, 132, 199, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        const a0 = nowSec * 22 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.68, a0, a0 + Math.PI * 0.9);
        ctx.stroke();
      }
      if (pose.attackPhase === "active") {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(10, -4, 48, -1.2, 1.2);
        ctx.stroke();
      }
    } else if (m.vfx === "chidori") {
      // Crackling blue-white & purple Chidori lightning blade on Sasuke's hand
      const cx = handPos.x;
      const cy = handPos.y;
      const r = pose.attackPhase === "startup" ? 14 : 28;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.5);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.4, "#60a5fa");
      g.addColorStop(1, "rgba(147, 51, 234, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2);
      ctx.fill();

      for (let b = 0; b < 6; b++) {
        ctx.strokeStyle = b % 2 === 0 ? "#e0f2fe" : "#93c5fd";
        ctx.lineWidth = b % 2 === 0 ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        let px = cx;
        let py = cy;
        const baseA = (b * Math.PI) / 3 + nowSec * 14;
        for (let seg = 1; seg <= 3; seg++) {
          px += Math.cos(baseA + Math.sin(nowSec * 60 + seg + b) * 0.8) * (r * 0.55);
          py += Math.sin(baseA + Math.cos(nowSec * 55 + seg + b) * 0.8) * (r * 0.55);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      if (pose.attackPhase === "active") {
        ctx.strokeStyle = "rgba(147, 197, 253, 0.75)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-22, -26);
        ctx.lineTo(52, -4);
        ctx.lineTo(-22, 18);
        ctx.stroke();
      }
    } else if (m.vfx === "godspeed") {
      // Killua Godspeed electric blitz & rapid punch shock cones
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) {
        const a = nowSec * 30 + i * 1.3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 14);
        ctx.lineTo(Math.cos(a + 0.5) * 28, Math.sin(a + 0.5) * 32);
        ctx.stroke();
      }
      if (pose.attackPhase === "active") {
        for (let k = -1; k <= 1; k++) {
          const punchX = 28 + ((nowSec * 320 + k * 25) % 34);
          const punchY = k * 14 - 4;
          ctx.fillStyle = "rgba(125, 211, 252, 0.72)";
          ctx.beginPath();
          ctx.ellipse(punchX, punchY, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(punchX + 6, punchY, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (m.vfx === "jajanken" || m.vfx === "seriouspunch") {
      const col = m.vfx === "jajanken" ? "#f97316" : "#ef4444";
      const r = pose.attackPhase === "startup" ? 10 + u * 12 : 28;
      const g = ctx.createRadialGradient(handPos.x, handPos.y, 2, handPos.x, handPos.y, r * 1.6);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.5, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(handPos.x, handPos.y, r * 1.6, 0, Math.PI * 2);
      ctx.fill();
      if (m.vfx === "jajanken" && pose.attackPhase === "active") {
        ctx.strokeStyle = "rgba(251, 146, 60, 0.8)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(10, -4, 48, -1.25, 1.25);
        ctx.stroke();
      }
    } else if (m.vfx === "deathnote") {
      // Black Death Note notebook held open + crimson aura & floating runes
      ctx.save();
      ctx.translate(16, -2);
      ctx.rotate(-0.2);
      ctx.fillStyle = "#09090b";
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 1.8;
      roundRect(ctx, -7, -10, 14, 18, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-5, -8, 10, 14);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-3, -5, 6, 1.5);
      ctx.fillRect(-3, -1, 5, 1.5);
      ctx.restore();

      const auraR = 26 + Math.sin(nowSec * 24) * 4;
      ctx.strokeStyle = "rgba(220, 38, 38, 0.78)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -4, auraR, 0, Math.PI * 2);
      ctx.stroke();
    } else if (m.vfx === "gumgumpistol" && pose.attackPhase === "startup") {
      // Cocked-back rubber fist glow
      const g = ctx.createRadialGradient(handPos.x, handPos.y, 2, handPos.x, handPos.y, 22);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.5, "#ef4444");
      g.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(handPos.x, handPos.y, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawAttackVfx(ctx, m, fxCol, accentCol, pose) {
    const fade = pose.attackPhase === "active" ? 1 : Math.max(0, 1 - pose.phaseProgress * 1.35);
    if (fade <= 0.02) return;
    const sweep = pose.attackPhase === "active" ? easeOutCubic(pose.phaseProgress) : 1;

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = fxCol;
    ctx.fillStyle = fxCol + "44";
    ctx.lineCap = "round";

    if (m.vfx === "spin") {
      ctx.lineWidth = m.heavy ? 6 : 3.5;
      const rot = sweep * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(m.ox, m.oy, m.rw * 0.5, m.rh * 0.5, 0, rot, rot + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(m.ox, m.oy, m.rw * 0.38, m.rh * 0.38, 0, rot + 0.5, rot + Math.PI * 1.6);
      ctx.stroke();
    } else if (m.vfx === "thrust") {
      const tipX = lerpNum(m.ox - m.rw * 0.2, m.ox + m.rw * 0.55, sweep);
      ctx.lineWidth = m.heavy ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(m.ox - m.rw * 0.45, m.oy - m.rh * 0.34);
      ctx.lineTo(tipX, m.oy);
      ctx.lineTo(m.ox - m.rw * 0.45, m.oy + m.rh * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.ox - m.rw * 0.3, m.oy - 7);
      ctx.lineTo(tipX - 6, m.oy - 3);
      ctx.moveTo(m.ox - m.rw * 0.3, m.oy + 7);
      ctx.lineTo(tipX - 6, m.oy + 3);
      ctx.stroke();
    } else if (m.vfx === "slam") {
      const scale = 0.65 + sweep * 0.42;
      ctx.lineWidth = m.heavy ? 5 : 3;
      ctx.beginPath();
      ctx.ellipse(m.ox, m.oy + 4, m.rw * 0.52 * scale, m.rh * 0.46 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(m.ox, m.oy + 6, m.rw * 0.62 * scale, m.rh * 0.3 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (m.vfx === "flurry") {
      ctx.lineWidth = 3.5;
      for (let i = -1; i <= 1; i++) {
        const x1 = m.ox - m.rw * 0.38;
        const x2 = lerpNum(x1, m.ox + m.rw * 0.5, sweep);
        ctx.beginPath();
        ctx.moveTo(x1, m.oy + i * 11 - 7);
        ctx.lineTo(x2, m.oy + i * 11 + 7);
        ctx.stroke();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(m.ox - m.rw * 0.3, m.oy + 9);
      ctx.lineTo(lerpNum(m.ox - m.rw * 0.3, m.ox + m.rw * 0.45, sweep), m.oy - 10);
      ctx.stroke();
    } else if (m.vfx === "reap") {
      const rad = Math.max(m.rw, m.rh) * 0.48;
      const a0 = -Math.PI * 0.55;
      const a1 = lerpNum(a0 + 0.3, Math.PI * 0.52, sweep);
      ctx.lineWidth = m.heavy ? 11 : 7;
      ctx.beginPath();
      ctx.arc(m.ox - 10, m.oy, rad, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(m.ox - 10, m.oy, rad + 2, Math.max(a0, a1 - 0.8), a1);
      ctx.stroke();
    } else {
      const rad = Math.max(m.rw, m.rh) * 0.48;
      const a0 = -Math.PI * 0.55;
      const a1 = lerpNum(a0 + 0.35, Math.PI * 0.48, sweep);
      ctx.lineWidth = m.heavy ? 12 : 8;
      ctx.beginPath();
      ctx.arc(m.ox - m.rw * 0.14, m.oy, rad, a0, a1);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = m.heavy ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.arc(m.ox - m.rw * 0.14, m.oy, rad + 2, Math.max(a0, a1 - 0.9), a1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWeaponGlyph(ctx, weapon, color, scale = 1, ox = 0, oy = 0, rot = 0) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (weapon === "sword") {
      // Royal Broadsword: Glowing energy edge, beveled steel blade, gold crossguard & pommel
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -27);
      ctx.lineTo(4.2, -18);
      ctx.lineTo(3.6, 0);
      ctx.lineTo(-3.6, 0);
      ctx.lineTo(-4.2, -18);
      ctx.closePath();
      ctx.fill();

      // Inner bright steel bevel
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.lineTo(2.2, -17);
      ctx.lineTo(1.8, -1);
      ctx.lineTo(-0.5, -1);
      ctx.closePath();
      ctx.fill();

      // Ornate gold crossguard
      ctx.fillStyle = "#fbbf24";
      roundRect(ctx, -8.5, -1, 17, 4, 2);
      ctx.fill();
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(0, 1, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Leather grip & diamond pommel
      ctx.fillStyle = "#451a03";
      ctx.fillRect(-2, 3, 4, 7.5);
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(3.5, 11);
      ctx.lineTo(0, 8.5);
      ctx.lineTo(-3.5, 11);
      ctx.closePath();
      ctx.fill();
    } else if (weapon === "hammer") {
      // Titan Hammer: Reinforced shaft, beveled forged iron head, glowing molten vents
      ctx.fillStyle = "#78350f";
      roundRect(ctx, -2.2, -10, 4.4, 25, 2);
      ctx.fill();
      ctx.fillStyle = "#d97706";
      ctx.fillRect(-3, 12, 6, 3.5);

      // Beveled steel hammer head
      const hg = ctx.createLinearGradient(-13, -23, 13, -10);
      hg.addColorStop(0, "#475569");
      hg.addColorStop(0.5, "#1e293b");
      hg.addColorStop(1, "#334155");
      ctx.fillStyle = hg;
      roundRect(ctx, -13, -23, 26, 13.5, 3.5);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing magma energy core & impact plates
      ctx.fillStyle = color;
      roundRect(ctx, -7, -18.5, 14, 4.5, 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.fillRect(-3.5, -17.3, 7, 2);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-14, -22, 3, 11.5);
      ctx.fillRect(11, -22, 3, 11.5);
    } else if (weapon === "spear") {
      // Vortex Spear: Dark steel shaft, crimson/gold collar tassel, glowing jade crescent blade
      ctx.fillStyle = "#334155";
      roundRect(ctx, -1.8, -14, 3.6, 30, 1.8);
      ctx.fill();

      // Gold winged socket + energy ribbon
      ctx.fillStyle = "#fbbf24";
      roundRect(ctx, -4.5, -14, 9, 4, 2);
      ctx.fill();
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-2, -11);
      ctx.quadraticCurveTo(-9, -6, -6, 1);
      ctx.stroke();

      // Glowing spear tip
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(7, -14);
      ctx.lineTo(0, -17);
      ctx.lineTo(-7, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ecfdf5";
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(2.5, -16);
      ctx.lineTo(0, -17);
      ctx.closePath();
      ctx.fill();
    } else if (weapon === "katars") {
      // Shadow Katars: Twin curved assassin blades + dark knuckle guard
      ctx.fillStyle = "#1e293b";
      roundRect(ctx, -7.5, 0, 15, 5, 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.quadraticCurveTo(-7, -10, -3, -18);
      ctx.moveTo(4.5, 0);
      ctx.quadraticCurveTo(7, -11, 3, -20);
      ctx.stroke();

      ctx.strokeStyle = "#fff1f2";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-3.8, -4);
      ctx.lineTo(-3, -17);
      ctx.moveTo(3.8, -4);
      ctx.lineTo(3, -19);
      ctx.stroke();
    } else if (weapon === "scythe") {
      // Astral Scythe: Long dark shaft, golden crystal collar, wicked crescent starlight blade
      ctx.fillStyle = "#1e1b4b";
      roundRect(ctx, -2, -15, 4, 32, 2);
      ctx.fill();

      // Crescent reaper blade
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-2, -18);
      ctx.quadraticCurveTo(14, -27, 21, -8);
      ctx.quadraticCurveTo(12, -17, -2, -12);
      ctx.closePath();
      ctx.fill();

      // Bright astral cutting edge
      ctx.strokeStyle = "#f5d0fe";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-1, -18);
      ctx.quadraticCurveTo(14, -26, 20.5, -8.5);
      ctx.stroke();

      // Collar gem
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -15, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOffscreenIndicators(state) {
    const w = canvas.width;
    const h = canvas.height;
    for (const f of state.fighters) {
      if (f.eliminated || f.respawnTimer > 0) continue;
      const sx = (f.x - cam.x) * cam.zoom + w * 0.5;
      const sy = (f.y - cam.y) * cam.zoom + h * 0.5;
      if (sx >= 16 && sx <= w - 16 && sy >= 16 && sy <= h - 16) continue;

      const ix = Math.max(30, Math.min(w - 30, sx));
      const iy = Math.max(30, Math.min(h - 30, sy));
      const leg = Engine.LEGENDS[f.legendId] || Engine.LEGENDS.goku;

      ctx.save();
      ctx.translate(ix, iy);
      ctx.fillStyle = "rgba(13, 20, 38, 0.92)";
      ctx.strokeStyle = leg.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = damageColor(f.damage);
      ctx.font = '800 11px "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${f.damage}%`, 0, 0);
      ctx.restore();
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  populateSelectors();
})();
