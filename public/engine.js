(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.BrawlEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TICK_RATE = 60;
  const DT = 1 / TICK_RATE;

  const WORLD_BOUNDS = {
    left: -980,
    right: 980,
    top: -660,
    bottom: 580,
  };

  const LEGENDS = {
    goku: {
      id: "goku",
      name: "Goku",
      title: "Saiyan Warrior",
      lore: "Earth's cheerful Saiyan martial artist with balanced speed and explosive Kamehameha power.",
      specialName: "Kamehameha",
      specialDesc: "Charge cyan ki at the hip and unleash a sweeping high-power energy beam.",
      primary: "#f97316",
      secondary: "#38bdf8",
      accent: "#1d4ed8",
      cape: "#38bdf8",
      skin: "#f5cfa0",
      hair: "#0f172a",
      speed: 7,
      strength: 7,
      defense: 6,
      dex: 7,
    },
    vegeta: {
      id: "vegeta",
      name: "Vegeta",
      title: "Saiyan Prince",
      lore: "Proud royal Saiyan warrior in battle armor with relentless aggression and Final Flash beams.",
      specialName: "Final Flash",
      specialDesc: "Spread arms wide to gather golden energy, then fire a colossal Saiyan beam.",
      primary: "#1e40af",
      secondary: "#facc15",
      accent: "#f8fafc",
      cape: "#facc15",
      skin: "#f5cfa0",
      hair: "#0f172a",
      speed: 7,
      strength: 8,
      defense: 6,
      dex: 6,
    },
    beerus: {
      id: "beerus",
      name: "Beerus",
      title: "God of Destruction",
      lore: "Universe 7's feline Destroyer who erases rivals with purple Hakai energy.",
      specialName: "Hakai",
      specialDesc: "Conjure a purple Sphere of Destruction that detonates in a lethal finisher.",
      primary: "#a855f7",
      secondary: "#facc15",
      accent: "#0ea5e9",
      cape: "#9333ea",
      skin: "#b779e8",
      hair: "#a855f7",
      speed: 8,
      strength: 8,
      defense: 5,
      dex: 7,
    },
    naruto: {
      id: "naruto",
      name: "Naruto",
      title: "Nine-Tails Shinobi",
      lore: "Unpredictable orange-clad ninja of the Hidden Leaf who slams foes with Rasengan.",
      specialName: "Rasengan",
      specialDesc: "Form a spinning spiral chakra sphere and dash forward to slam rivals skyward.",
      primary: "#f97316",
      secondary: "#38bdf8",
      accent: "#18181b",
      cape: "#fb923c",
      skin: "#f6d2a2",
      hair: "#facc15",
      speed: 8,
      strength: 6,
      defense: 6,
      dex: 7,
    },
    sasuke: {
      id: "sasuke",
      name: "Sasuke",
      title: "Uchiha Avenger",
      lore: "Cold Sharingan prodigy wielding crisp spacing, sword mastery, and Chidori lightning.",
      specialName: "Chidori",
      specialDesc: "Channel crackling thousand-birds lightning in hand and blitz through targets.",
      primary: "#e2e8f0",
      secondary: "#60a5fa",
      accent: "#7e22ce",
      cape: "#7e22ce",
      skin: "#f7d9b8",
      hair: "#0f172a",
      speed: 8,
      strength: 6,
      defense: 5,
      dex: 8,
    },
    gon: {
      id: "gon",
      name: "Gon",
      title: "Jajanken Hunter",
      lore: "Fearless young Hunter with wild tenacity and bone-crushing Rock-Paper-Scissors punches.",
      specialName: "Jajanken: Rock",
      specialDesc: "Focus fierce golden-red Nen into a devastating forward haymaker.",
      primary: "#16a34a",
      secondary: "#ef4444",
      accent: "#14532d",
      cape: "#22c55e",
      skin: "#f5cfa0",
      hair: "#064e3b",
      speed: 7,
      strength: 7,
      defense: 6,
      dex: 6,
    },
    killua: {
      id: "killua",
      name: "Killua",
      title: "Godspeed Assassin",
      lore: "Silver-haired Zoldyck prodigy moving at lightning speed with electrified blitz punches.",
      specialName: "Godspeed Blitz",
      specialDesc: "Ignite in electric aura and flash forward with a lightning-fast punch flurry.",
      primary: "#e2e8f0",
      secondary: "#38bdf8",
      accent: "#1e293b",
      cape: "#38bdf8",
      skin: "#f8dcc0",
      hair: "#e2e8f0",
      speed: 9,
      strength: 5,
      defense: 4,
      dex: 9,
    },
    saitama: {
      id: "saitama",
      name: "Saitama",
      title: "One Punch Hero",
      lore: "A hero for fun in a yellow suit and white cape whose Serious Punch blasts shockwaves.",
      specialName: "Serious Punch",
      specialDesc: "Deliver a straight punch that unleashes a screen-clearing pressure shockwave.",
      primary: "#eab308",
      secondary: "#dc2626",
      accent: "#f8fafc",
      cape: "#f8fafc",
      skin: "#f5cfa0",
      hair: "#f5cfa0",
      speed: 7,
      strength: 9,
      defense: 8,
      dex: 6,
    },
    kira: {
      id: "kira",
      name: "Kira",
      title: "Death Note Master",
      lore: "Genius vigilante wielding the Death Note to pass sudden judgment on a random rival.",
      specialName: "Death Note",
      specialDesc: "Deal 160 DMG in one life to unlock the Death Note and claim a heart from a random alive foe.",
      primary: "#dc2626",
      secondary: "#f87171",
      accent: "#18181b",
      cape: "#dc2626",
      skin: "#f6d8bc",
      hair: "#5c3a21",
      speed: 6,
      strength: 6,
      defense: 6,
      dex: 8,
    },
    luffy: {
      id: "luffy",
      name: "Luffy",
      title: "Straw Hat Pirate",
      lore: "Rubber-bodied pirate captain whose stretching Gum-Gum Pistol strikes across the arena.",
      specialName: "Gum-Gum Pistol",
      specialDesc: "Deal 80 DMG in one life, then cock back and fire a long-range stretching rubber punch.",
      primary: "#dc2626",
      secondary: "#facc15",
      accent: "#2563eb",
      cape: "#facc15",
      skin: "#f4cca1",
      hair: "#0f172a",
      speed: 8,
      strength: 7,
      defense: 7,
      dex: 7,
    },
  };

  const STAGES = {
    tinybox: {
      id: "tinybox",
      name: "Bonsai Shrine",
      size: "SMALL",
      theme: "sakura",
      bounds: { left: -780, right: 780, top: -580, bottom: 500 },
      platforms: [
        { x: -220, y: 120, w: 440, h: 90, solid: true },
        { x: -85, y: -25, w: 170, h: 16, solid: false },
      ],
      spawns: [
        { x: -130, y: 40 },
        { x: 130, y: 40 },
        { x: -45, y: -110 },
        { x: 45, y: -110 },
        { x: -190, y: 40 },
        { x: 190, y: 40 },
      ],
    },
    skybridge: {
      id: "skybridge",
      name: "Sky Duel Bridge",
      size: "SMALL",
      theme: "sky",
      bounds: { left: -820, right: 820, top: -600, bottom: 520 },
      platforms: [
        { x: -250, y: 115, w: 500, h: 42, solid: true },
        { x: -340, y: 20, w: 115, h: 15, solid: false },
        { x: 225, y: 20, w: 115, h: 15, solid: false },
      ],
      spawns: [
        { x: -155, y: 35 },
        { x: 155, y: 35 },
        { x: -280, y: -60 },
        { x: 280, y: -60 },
        { x: -55, y: 35 },
        { x: 55, y: 35 },
      ],
    },
    skyhaven: {
      id: "skyhaven",
      name: "Emerald Meadow",
      size: "MEDIUM",
      theme: "meadow",
      platforms: [
        { x: -360, y: 120, w: 720, h: 95, solid: true },
        { x: -320, y: -15, w: 175, h: 16, solid: false },
        { x: 145, y: -15, w: 175, h: 16, solid: false },
        { x: -95, y: -135, w: 190, h: 16, solid: false },
      ],
      spawns: [
        { x: -210, y: 40 },
        { x: 210, y: 40 },
        { x: -90, y: -210 },
        { x: 90, y: -210 },
        { x: -260, y: -90 },
        { x: 260, y: -90 },
      ],
    },
    twinbridges: {
      id: "twinbridges",
      name: "Twin Cliffs",
      size: "MEDIUM",
      theme: "sunset",
      platforms: [
        { x: -435, y: 120, w: 300, h: 100, solid: true },
        { x: 135, y: 120, w: 300, h: 100, solid: true },
        { x: -130, y: 42, w: 260, h: 16, solid: false },
        { x: -100, y: -105, w: 200, h: 16, solid: false },
      ],
      spawns: [
        { x: -285, y: 40 },
        { x: 285, y: 40 },
        { x: -70, y: -180 },
        { x: 70, y: -180 },
        { x: -380, y: 40 },
        { x: 380, y: 40 },
      ],
    },
    titanforge: {
      id: "titanforge",
      name: "Sunridge Valley",
      size: "BIG",
      theme: "highlands",
      bounds: { left: -1060, right: 1060, top: -680, bottom: 600 },
      platforms: [
        { x: -430, y: 140, w: 860, h: 105, solid: true },
        { x: -130, y: 15, w: 260, h: 16, solid: false },
        { x: -365, y: -85, w: 175, h: 16, solid: false },
        { x: 190, y: -85, w: 175, h: 16, solid: false },
      ],
      spawns: [
        { x: -250, y: 60 },
        { x: 250, y: 60 },
        { x: -275, y: -160 },
        { x: 275, y: -160 },
        { x: -70, y: -60 },
        { x: 70, y: -60 },
      ],
    },
    colosseum: {
      id: "colosseum",
      name: "Grand Colosseum",
      size: "BIG",
      theme: "colosseum",
      bounds: { left: -1120, right: 1120, top: -720, bottom: 620 },
      platforms: [
        { x: -520, y: 150, w: 1040, h: 110, solid: true },
        { x: -450, y: 20, w: 200, h: 16, solid: false },
        { x: 250, y: 20, w: 200, h: 16, solid: false },
        { x: -165, y: -55, w: 330, h: 16, solid: false },
        { x: -110, y: -180, w: 220, h: 16, solid: false },
      ],
      spawns: [
        { x: -360, y: 65 },
        { x: 360, y: 65 },
        { x: -120, y: -130 },
        { x: 120, y: -130 },
        { x: -350, y: -60 },
        { x: 350, y: -60 },
      ],
    },
    skyfortress: {
      id: "skyfortress",
      name: "Astral Citadel",
      size: "BIG",
      theme: "citadel",
      bounds: { left: -1140, right: 1140, top: -720, bottom: 620 },
      platforms: [
        { x: -240, y: 135, w: 480, h: 95, solid: true },
        { x: -570, y: 75, w: 230, h: 75, solid: true },
        { x: 340, y: 75, w: 230, h: 75, solid: true },
        { x: -360, y: -55, w: 185, h: 16, solid: false },
        { x: 175, y: -55, w: 185, h: 16, solid: false },
        { x: -105, y: -155, w: 210, h: 16, solid: false },
      ],
      spawns: [
        { x: -455, y: -10 },
        { x: 455, y: -10 },
        { x: -120, y: 50 },
        { x: 120, y: 50 },
        { x: -270, y: -130 },
        { x: 270, y: -130 },
      ],
    },
  };

  const WEAPON_TYPES = ["sword", "hammer", "spear", "katars", "scythe"];

  const WEAPONS = {
    unarmed: {
      id: "unarmed",
      label: "Fists",
      tag: "BRAWLER",
      color: "#e2e8f0",
      combos: [
        "Light → Light → Light (Jab → Hook → Uppercut)",
        "Side+Light ×3 (Step Jab → Knee → Haymaker)",
        "Down+Light → Jump → Side+Air (Pop-Up Aerial)",
      ],
      moves: {
        nlight: { startup: 0.06, active: 0.1, recovery: 0.14, damage: 4, baseKB: 100, kbScale: 0.6, angle: -25, ox: 34, oy: -4, rw: 48, rh: 36, selfVx: 80, selfVy: 0, vfx: "thrust", chainTo: "nlight2", heavyChainTo: "nsig" },
        nlight2: { startup: 0.06, active: 0.1, recovery: 0.14, damage: 5, baseKB: 118, kbScale: 0.72, angle: -38, ox: 38, oy: -8, rw: 54, rh: 40, selfVx: 95, selfVy: -15, vfx: "slash", chainTo: "nlight3", heavyChainTo: "nsig" },
        nlight3: { startup: 0.07, active: 0.11, recovery: 0.17, damage: 6, baseKB: 210, kbScale: 1.55, angle: -58, ox: 40, oy: -14, rw: 58, rh: 46, selfVx: 115, selfVy: -45, vfx: "slam", heavyChainTo: "nsig" },
        slight: { startup: 0.08, active: 0.11, recovery: 0.15, damage: 4, baseKB: 125, kbScale: 0.75, angle: -22, ox: 42, oy: -2, rw: 58, rh: 34, selfVx: 230, selfVy: 0, vfx: "thrust", chainTo: "slight2", heavyChainTo: "ssig" },
        slight2: { startup: 0.07, active: 0.1, recovery: 0.15, damage: 5, baseKB: 145, kbScale: 0.88, angle: -26, ox: 46, oy: -6, rw: 62, rh: 38, selfVx: 175, selfVy: 0, vfx: "slash", chainTo: "slight3", heavyChainTo: "ssig" },
        slight3: { startup: 0.08, active: 0.12, recovery: 0.19, damage: 6, baseKB: 235, kbScale: 1.8, angle: -34, ox: 52, oy: -6, rw: 66, rh: 42, selfVx: 195, selfVy: 0, vfx: "slam", heavyChainTo: "ssig" },
        dlight: { startup: 0.08, active: 0.11, recovery: 0.15, damage: 5, baseKB: 215, kbScale: 1.2, angle: -78, ox: 32, oy: 12, rw: 54, rh: 30, selfVx: 60, selfVy: 0, vfx: "slam", heavyChainTo: "nsig" },
        nair: { startup: 0.07, active: 0.12, recovery: 0.14, damage: 5, baseKB: 195, kbScale: 1.45, angle: -50, ox: 12, oy: -6, rw: 64, rh: 56, selfVx: 0, selfVy: 0, vfx: "spin" },
        sair: { startup: 0.09, active: 0.12, recovery: 0.16, damage: 6, baseKB: 240, kbScale: 1.9, angle: -28, ox: 40, oy: 0, rw: 54, rh: 36, selfVx: 110, selfVy: -20, vfx: "thrust" },
        dair: { startup: 0.09, active: 0.13, recovery: 0.18, damage: 6, baseKB: 215, kbScale: 1.7, angle: 75, ox: 8, oy: 34, rw: 44, rh: 44, selfVx: 40, selfVy: 120, vfx: "slam" },
        nsig: { startup: 0.18, active: 0.15, recovery: 0.24, damage: 11, baseKB: 320, kbScale: 2.85, angle: -66, ox: 28, oy: -28, rw: 68, rh: 72, selfVx: 75, selfVy: -260, heavy: true, vfx: "slash" },
        ssig: { startup: 0.2, active: 0.15, recovery: 0.25, damage: 12, baseKB: 335, kbScale: 3.0, angle: -28, ox: 54, oy: -4, rw: 80, rh: 48, selfVx: 410, selfVy: 0, heavy: true, vfx: "thrust" },
        dsig: { startup: 0.19, active: 0.15, recovery: 0.24, damage: 11, baseKB: 305, kbScale: 2.75, angle: -52, ox: 0, oy: 10, rw: 118, rh: 42, selfVx: 0, selfVy: 0, heavy: true, vfx: "slam" },
        recovery: { startup: 0.09, active: 0.2, recovery: 0.22, damage: 9, baseKB: 280, kbScale: 2.35, angle: -72, ox: 10, oy: -22, rw: 68, rh: 66, selfVx: 60, selfVy: -525, heavy: true, isRecovery: true, vfx: "spin" },
        gp: { startup: 0.15, active: 0.34, recovery: 0.2, damage: 10, baseKB: 300, kbScale: 2.65, angle: 82, ox: 0, oy: 24, rw: 54, rh: 52, selfVx: 0, selfVy: 620, heavy: true, isGP: true, vfx: "slam" },
      },
    },
    sword: {
      id: "sword",
      label: "Royal Broadsword",
      tag: "BALANCED",
      color: "#38bdf8",
      combos: [
        "Light → Light → Side+Heavy (Twin Slash → Dash Finisher)",
        "Down+Light → Jump → Side+Air / Recovery (True Aerial)",
        "Light ×3 / Side+Light ×3 (3-Hit Blade Combo)",
      ],
      moves: {
        nlight: { startup: 0.06, active: 0.1, recovery: 0.13, damage: 8, baseKB: 105, kbScale: 0.6, angle: -22, ox: 46, oy: -6, rw: 68, rh: 42, selfVx: 90, selfVy: 0, vfx: "thrust", chainTo: "nlight2", heavyChainTo: "ssig" },
        nlight2: { startup: 0.06, active: 0.1, recovery: 0.13, damage: 9, baseKB: 125, kbScale: 0.72, angle: -34, ox: 50, oy: -8, rw: 74, rh: 46, selfVx: 115, selfVy: -12, vfx: "slash", chainTo: "nlight3", heavyChainTo: "nsig" },
        nlight3: { startup: 0.07, active: 0.12, recovery: 0.16, damage: 12, baseKB: 230, kbScale: 1.8, angle: -52, ox: 54, oy: -12, rw: 80, rh: 54, selfVx: 135, selfVy: -25, vfx: "spin", heavyChainTo: "nsig" },
        slight: { startup: 0.08, active: 0.11, recovery: 0.14, damage: 9, baseKB: 130, kbScale: 0.75, angle: -24, ox: 52, oy: -4, rw: 78, rh: 40, selfVx: 245, selfVy: 0, vfx: "thrust", chainTo: "slight2", heavyChainTo: "ssig" },
        slight2: { startup: 0.07, active: 0.11, recovery: 0.14, damage: 10, baseKB: 150, kbScale: 0.9, angle: -30, ox: 56, oy: -6, rw: 82, rh: 46, selfVx: 165, selfVy: -12, vfx: "slash", chainTo: "slight3", heavyChainTo: "ssig" },
        slight3: { startup: 0.08, active: 0.13, recovery: 0.17, damage: 13, baseKB: 250, kbScale: 2.0, angle: -40, ox: 60, oy: -10, rw: 88, rh: 52, selfVx: 185, selfVy: -25, vfx: "slam", heavyChainTo: "ssig" },
        dlight: { startup: 0.07, active: 0.12, recovery: 0.15, damage: 11, baseKB: 240, kbScale: 1.35, angle: -78, ox: 42, oy: 12, rw: 70, rh: 32, selfVx: 115, selfVy: 0, vfx: "slash", heavyChainTo: "nsig" },
        nair: { startup: 0.08, active: 0.14, recovery: 0.14, damage: 12, baseKB: 220, kbScale: 1.75, angle: -56, ox: 0, oy: -12, rw: 94, rh: 72, selfVx: 0, selfVy: 0, vfx: "spin" },
        sair: { startup: 0.08, active: 0.13, recovery: 0.16, damage: 15, baseKB: 270, kbScale: 2.25, angle: -26, ox: 52, oy: -2, rw: 76, rh: 44, selfVx: 120, selfVy: -15, vfx: "slash" },
        dair: { startup: 0.09, active: 0.14, recovery: 0.17, damage: 14, baseKB: 250, kbScale: 2.0, angle: 78, ox: 6, oy: 38, rw: 56, rh: 54, selfVx: 0, selfVy: 90, vfx: "slash" },
        nsig: { startup: 0.17, active: 0.16, recovery: 0.24, damage: 25, baseKB: 355, kbScale: 3.3, angle: -66, ox: 34, oy: -32, rw: 84, rh: 84, selfVx: 85, selfVy: -260, heavy: true, vfx: "slash" },
        ssig: { startup: 0.19, active: 0.16, recovery: 0.25, damage: 27, baseKB: 375, kbScale: 3.45, angle: -28, ox: 62, oy: -4, rw: 100, rh: 52, selfVx: 455, selfVy: 0, heavy: true, vfx: "thrust" },
        dsig: { startup: 0.18, active: 0.16, recovery: 0.24, damage: 24, baseKB: 340, kbScale: 3.15, angle: -46, ox: 0, oy: 4, rw: 140, rh: 46, selfVx: 0, selfVy: 0, heavy: true, vfx: "spin" },
        recovery: { startup: 0.09, active: 0.22, recovery: 0.2, damage: 19, baseKB: 320, kbScale: 2.7, angle: -72, ox: 8, oy: -26, rw: 84, rh: 78, selfVx: 70, selfVy: -560, heavy: true, isRecovery: true, vfx: "spin" },
        gp: { startup: 0.14, active: 0.36, recovery: 0.2, damage: 23, baseKB: 340, kbScale: 3.0, angle: 85, ox: 0, oy: 28, rw: 62, rh: 62, selfVx: 0, selfVy: 660, heavy: true, isGP: true, vfx: "slam" },
      },
    },
    hammer: {
      id: "hammer",
      label: "Titan Hammer",
      tag: "HEAVY KO",
      color: "#fb923c",
      combos: [
        "Light ×3 (Side Bash → Rising Arc → Earthshaker)",
        "Side+Light ×3 (Shoulder Check → Swing → Crusher)",
        "Down+Light → Jump → Side+Air (Pop-Up KO)",
      ],
      moves: {
        nlight: { startup: 0.1, active: 0.11, recovery: 0.16, damage: 11, baseKB: 130, kbScale: 0.72, angle: -24, ox: 48, oy: -6, rw: 72, rh: 46, selfVx: 75, selfVy: 0, vfx: "thrust", chainTo: "nlight2", heavyChainTo: "nsig" },
        nlight2: { startup: 0.09, active: 0.11, recovery: 0.16, damage: 13, baseKB: 155, kbScale: 0.88, angle: -38, ox: 52, oy: -10, rw: 76, rh: 54, selfVx: 90, selfVy: -12, vfx: "slash", chainTo: "nlight3", heavyChainTo: "nsig" },
        nlight3: { startup: 0.11, active: 0.13, recovery: 0.2, damage: 17, baseKB: 285, kbScale: 2.35, angle: -52, ox: 56, oy: -14, rw: 84, rh: 60, selfVx: 110, selfVy: 0, vfx: "slam", heavyChainTo: "nsig" },
        slight: { startup: 0.11, active: 0.12, recovery: 0.17, damage: 12, baseKB: 145, kbScale: 0.8, angle: -24, ox: 54, oy: -2, rw: 80, rh: 46, selfVx: 215, selfVy: 0, vfx: "thrust", chainTo: "slight2", heavyChainTo: "ssig" },
        slight2: { startup: 0.1, active: 0.12, recovery: 0.17, damage: 14, baseKB: 170, kbScale: 0.95, angle: -32, ox: 58, oy: -6, rw: 84, rh: 52, selfVx: 150, selfVy: -10, vfx: "slash", chainTo: "slight3", heavyChainTo: "ssig" },
        slight3: { startup: 0.12, active: 0.14, recovery: 0.21, damage: 19, baseKB: 295, kbScale: 2.45, angle: -30, ox: 62, oy: -4, rw: 90, rh: 56, selfVx: 195, selfVy: 0, vfx: "slam", heavyChainTo: "ssig" },
        dlight: { startup: 0.1, active: 0.12, recovery: 0.18, damage: 13, baseKB: 260, kbScale: 1.35, angle: -82, ox: 42, oy: 12, rw: 70, rh: 36, selfVx: 45, selfVy: 0, vfx: "slam", heavyChainTo: "nsig" },
        nair: { startup: 0.11, active: 0.15, recovery: 0.19, damage: 16, baseKB: 275, kbScale: 2.25, angle: -60, ox: 0, oy: -18, rw: 98, rh: 78, selfVx: 0, selfVy: 0, vfx: "spin" },
        sair: { startup: 0.13, active: 0.14, recovery: 0.2, damage: 19, baseKB: 325, kbScale: 2.85, angle: -25, ox: 56, oy: -2, rw: 82, rh: 52, selfVx: 90, selfVy: 0, vfx: "slam" },
        dair: { startup: 0.13, active: 0.14, recovery: 0.22, damage: 18, baseKB: 300, kbScale: 2.5, angle: 82, ox: 6, oy: 40, rw: 62, rh: 58, selfVx: 0, selfVy: 110, vfx: "slam" },
        nsig: { startup: 0.22, active: 0.16, recovery: 0.28, damage: 30, baseKB: 405, kbScale: 3.75, angle: -62, ox: 36, oy: -30, rw: 90, rh: 90, selfVx: 60, selfVy: -220, heavy: true, vfx: "slam" },
        ssig: { startup: 0.24, active: 0.16, recovery: 0.3, damage: 32, baseKB: 425, kbScale: 3.9, angle: -24, ox: 64, oy: 0, rw: 98, rh: 58, selfVx: 370, selfVy: 0, heavy: true, vfx: "slam" },
        dsig: { startup: 0.22, active: 0.16, recovery: 0.28, damage: 28, baseKB: 385, kbScale: 3.55, angle: -48, ox: 0, oy: 8, rw: 150, rh: 52, selfVx: 0, selfVy: 0, heavy: true, vfx: "slam" },
        recovery: { startup: 0.11, active: 0.22, recovery: 0.24, damage: 22, baseKB: 360, kbScale: 3.05, angle: -70, ox: 12, oy: -28, rw: 82, rh: 80, selfVx: 60, selfVy: -545, heavy: true, isRecovery: true, vfx: "spin" },
        gp: { startup: 0.17, active: 0.4, recovery: 0.24, damage: 28, baseKB: 390, kbScale: 3.5, angle: 86, ox: 0, oy: 30, rw: 72, rh: 64, selfVx: 0, selfVy: 700, heavy: true, isGP: true, vfx: "slam" },
      },
    },
    spear: {
      id: "spear",
      label: "Vortex Spear",
      tag: "LONG REACH",
      color: "#34d399",
      combos: [
        "Light ×3 (Quick Poke → Rapid Flurry → Vortex Slam)",
        "Side+Light ×3 (Lunge → Sweep → Piercing Lance)",
        "Down+Light → Jump → Recovery (Anti-Air Helicopter)",
      ],
      moves: {
        nlight: { startup: 0.07, active: 0.11, recovery: 0.13, damage: 8, baseKB: 112, kbScale: 0.62, angle: -20, ox: 56, oy: -4, rw: 86, rh: 32, selfVx: 70, selfVy: 0, vfx: "thrust", chainTo: "nlight2", heavyChainTo: "ssig" },
        nlight2: { startup: 0.06, active: 0.12, recovery: 0.14, damage: 10, baseKB: 135, kbScale: 0.78, angle: -32, ox: 62, oy: -6, rw: 92, rh: 38, selfVx: 110, selfVy: 0, vfx: "flurry", chainTo: "nlight3", heavyChainTo: "nsig" },
        nlight3: { startup: 0.07, active: 0.13, recovery: 0.17, damage: 14, baseKB: 245, kbScale: 1.9, angle: -44, ox: 66, oy: -10, rw: 98, rh: 46, selfVx: 140, selfVy: -15, vfx: "slash", heavyChainTo: "ssig" },
        slight: { startup: 0.09, active: 0.11, recovery: 0.14, damage: 10, baseKB: 138, kbScale: 0.78, angle: -28, ox: 58, oy: -4, rw: 90, rh: 36, selfVx: 235, selfVy: 0, vfx: "thrust", chainTo: "slight2", heavyChainTo: "ssig" },
        slight2: { startup: 0.08, active: 0.11, recovery: 0.14, damage: 11, baseKB: 158, kbScale: 0.92, angle: -38, ox: 62, oy: -10, rw: 92, rh: 42, selfVx: 145, selfVy: -18, vfx: "slash", chainTo: "slight3", heavyChainTo: "ssig" },
        slight3: { startup: 0.08, active: 0.13, recovery: 0.17, damage: 14, baseKB: 255, kbScale: 2.0, angle: -46, ox: 68, oy: -10, rw: 100, rh: 46, selfVx: 185, selfVy: -25, vfx: "spin", heavyChainTo: "ssig" },
        dlight: { startup: 0.08, active: 0.13, recovery: 0.16, damage: 13, baseKB: 260, kbScale: 1.4, angle: -80, ox: 42, oy: -10, rw: 76, rh: 52, selfVx: 60, selfVy: -40, vfx: "slash", heavyChainTo: "nsig" },
        nair: { startup: 0.08, active: 0.16, recovery: 0.15, damage: 13, baseKB: 230, kbScale: 1.85, angle: -52, ox: 0, oy: -4, rw: 112, rh: 64, selfVx: 0, selfVy: 0, vfx: "spin" },
        sair: { startup: 0.09, active: 0.13, recovery: 0.16, damage: 15, baseKB: 275, kbScale: 2.35, angle: -26, ox: 60, oy: -2, rw: 92, rh: 34, selfVx: 100, selfVy: -10, vfx: "thrust" },
        dair: { startup: 0.09, active: 0.14, recovery: 0.18, damage: 15, baseKB: 255, kbScale: 2.1, angle: 82, ox: 0, oy: 44, rw: 44, rh: 68, selfVx: 0, selfVy: 80, vfx: "thrust" },
        nsig: { startup: 0.18, active: 0.16, recovery: 0.24, damage: 25, baseKB: 355, kbScale: 3.3, angle: -66, ox: 34, oy: -36, rw: 86, rh: 92, selfVx: 80, selfVy: -270, heavy: true, vfx: "thrust" },
        ssig: { startup: 0.19, active: 0.16, recovery: 0.25, damage: 27, baseKB: 375, kbScale: 3.45, angle: -26, ox: 68, oy: -4, rw: 110, rh: 42, selfVx: 440, selfVy: 0, heavy: true, vfx: "thrust" },
        dsig: { startup: 0.18, active: 0.16, recovery: 0.24, damage: 24, baseKB: 345, kbScale: 3.15, angle: -50, ox: 0, oy: 2, rw: 148, rh: 46, selfVx: 0, selfVy: -90, heavy: true, vfx: "spin" },
        recovery: { startup: 0.08, active: 0.26, recovery: 0.2, damage: 18, baseKB: 325, kbScale: 2.65, angle: -74, ox: 0, oy: -32, rw: 114, rh: 54, selfVx: 50, selfVy: -575, heavy: true, isRecovery: true, vfx: "spin" },
        gp: { startup: 0.14, active: 0.36, recovery: 0.2, damage: 22, baseKB: 340, kbScale: 2.95, angle: 86, ox: 0, oy: 34, rw: 58, rh: 72, selfVx: 0, selfVy: 670, heavy: true, isGP: true, vfx: "thrust" },
      },
    },
    katars: {
      id: "katars",
      label: "Shadow Katars",
      tag: "RUSHDOWN",
      color: "#f43f5e",
      combos: [
        "Light ×3 (Cross Slash → Flurry → Twin-Fang Finish)",
        "Side+Light ×3 (Dash Rip → Upper Slash → Spin Rend)",
        "Down+Air → Light ×3 (Dive Claw Loop)",
      ],
      moves: {
        nlight: { startup: 0.05, active: 0.09, recovery: 0.12, damage: 6, baseKB: 95, kbScale: 0.55, angle: -18, ox: 36, oy: -4, rw: 54, rh: 36, selfVx: 100, selfVy: 0, vfx: "thrust", chainTo: "nlight2", heavyChainTo: "nsig" },
        nlight2: { startup: 0.05, active: 0.09, recovery: 0.12, damage: 7, baseKB: 110, kbScale: 0.65, angle: -28, ox: 40, oy: -6, rw: 58, rh: 40, selfVx: 120, selfVy: 0, vfx: "flurry", chainTo: "nlight3", heavyChainTo: "ssig" },
        nlight3: { startup: 0.06, active: 0.11, recovery: 0.15, damage: 10, baseKB: 230, kbScale: 1.8, angle: -42, ox: 44, oy: -8, rw: 64, rh: 44, selfVx: 145, selfVy: -20, vfx: "slash", heavyChainTo: "nsig" },
        slight: { startup: 0.06, active: 0.1, recovery: 0.13, damage: 7, baseKB: 115, kbScale: 0.68, angle: -22, ox: 44, oy: -2, rw: 62, rh: 36, selfVx: 265, selfVy: 0, vfx: "thrust", chainTo: "slight2", heavyChainTo: "ssig" },
        slight2: { startup: 0.06, active: 0.1, recovery: 0.13, damage: 8, baseKB: 135, kbScale: 0.82, angle: -30, ox: 48, oy: -6, rw: 66, rh: 40, selfVx: 175, selfVy: -15, vfx: "flurry", chainTo: "slight3", heavyChainTo: "ssig" },
        slight3: { startup: 0.06, active: 0.12, recovery: 0.15, damage: 11, baseKB: 235, kbScale: 1.85, angle: -40, ox: 52, oy: -8, rw: 72, rh: 46, selfVx: 195, selfVy: -25, vfx: "spin", heavyChainTo: "ssig" },
        dlight: { startup: 0.06, active: 0.1, recovery: 0.14, damage: 9, baseKB: 235, kbScale: 1.25, angle: -76, ox: 34, oy: -8, rw: 58, rh: 48, selfVx: 90, selfVy: -60, vfx: "slash", heavyChainTo: "nsig" },
        nair: { startup: 0.06, active: 0.13, recovery: 0.13, damage: 11, baseKB: 205, kbScale: 1.65, angle: -48, ox: 0, oy: -6, rw: 76, rh: 68, selfVx: 0, selfVy: 0, vfx: "spin" },
        sair: { startup: 0.07, active: 0.12, recovery: 0.14, damage: 13, baseKB: 250, kbScale: 2.1, angle: -28, ox: 44, oy: 0, rw: 62, rh: 40, selfVx: 160, selfVy: -15, vfx: "flurry" },
        dair: { startup: 0.07, active: 0.14, recovery: 0.14, damage: 11, baseKB: 165, kbScale: 1.25, angle: 42, ox: 26, oy: 26, rw: 56, rh: 48, selfVx: 230, selfVy: 250, vfx: "thrust" },
        nsig: { startup: 0.16, active: 0.15, recovery: 0.22, damage: 23, baseKB: 345, kbScale: 3.15, angle: -64, ox: 30, oy: -28, rw: 76, rh: 78, selfVx: 110, selfVy: -275, heavy: true, vfx: "flurry" },
        ssig: { startup: 0.17, active: 0.15, recovery: 0.23, damage: 24, baseKB: 360, kbScale: 3.25, angle: -26, ox: 58, oy: -4, rw: 90, rh: 48, selfVx: 485, selfVy: 0, heavy: true, vfx: "thrust" },
        dsig: { startup: 0.16, active: 0.15, recovery: 0.22, damage: 22, baseKB: 335, kbScale: 3.0, angle: -48, ox: 0, oy: 4, rw: 126, rh: 46, selfVx: -110, selfVy: 0, heavy: true, vfx: "flurry" },
        recovery: { startup: 0.07, active: 0.22, recovery: 0.19, damage: 18, baseKB: 310, kbScale: 2.6, angle: -70, ox: 14, oy: -24, rw: 74, rh: 74, selfVx: 90, selfVy: -555, heavy: true, isRecovery: true, vfx: "flurry" },
        gp: { startup: 0.12, active: 0.36, recovery: 0.19, damage: 21, baseKB: 330, kbScale: 2.9, angle: 84, ox: 0, oy: 26, rw: 58, rh: 58, selfVx: 0, selfVy: 675, heavy: true, isGP: true, vfx: "slam" },
      },
    },
    scythe: {
      id: "scythe",
      label: "Astral Scythe",
      tag: "REAPER",
      color: "#c084fc",
      combos: [
        "Light ×3 (Hook Reap → Upward Slash → Reaper Whirl)",
        "Side+Light ×3 (Drag Hook → Arc Cut → Soul Finisher)",
        "Down+Light → Jump → Side+Air (Snare Aerial)",
      ],
      moves: {
        nlight: { startup: 0.08, active: 0.11, recovery: 0.13, damage: 8, baseKB: 112, kbScale: 0.58, angle: -155, ox: 56, oy: -4, rw: 82, rh: 42, selfVx: 60, selfVy: 0, vfx: "reap", chainTo: "nlight2", heavyChainTo: "nsig" },
        nlight2: { startup: 0.07, active: 0.11, recovery: 0.14, damage: 10, baseKB: 138, kbScale: 0.82, angle: -34, ox: 50, oy: -8, rw: 80, rh: 48, selfVx: 100, selfVy: -10, vfx: "slash", chainTo: "nlight3", heavyChainTo: "nsig" },
        nlight3: { startup: 0.08, active: 0.13, recovery: 0.17, damage: 14, baseKB: 255, kbScale: 2.05, angle: -48, ox: 54, oy: -12, rw: 88, rh: 58, selfVx: 125, selfVy: -18, vfx: "spin", heavyChainTo: "nsig" },
        slight: { startup: 0.08, active: 0.11, recovery: 0.14, damage: 9, baseKB: 132, kbScale: 0.75, angle: -32, ox: 58, oy: -4, rw: 84, rh: 42, selfVx: 220, selfVy: 0, vfx: "reap", chainTo: "slight2", heavyChainTo: "ssig" },
        slight2: { startup: 0.08, active: 0.11, recovery: 0.14, damage: 11, baseKB: 158, kbScale: 0.92, angle: -36, ox: 60, oy: -6, rw: 86, rh: 46, selfVx: 155, selfVy: -12, vfx: "slash", chainTo: "slight3", heavyChainTo: "ssig" },
        slight3: { startup: 0.08, active: 0.13, recovery: 0.17, damage: 14, baseKB: 265, kbScale: 2.1, angle: -34, ox: 64, oy: -8, rw: 94, rh: 52, selfVx: 185, selfVy: -20, vfx: "slam", heavyChainTo: "ssig" },
        dlight: { startup: 0.08, active: 0.12, recovery: 0.15, damage: 12, baseKB: 240, kbScale: 1.4, angle: -72, ox: 48, oy: 10, rw: 78, rh: 36, selfVx: 80, selfVy: 0, vfx: "reap", heavyChainTo: "nsig" },
        nair: { startup: 0.08, active: 0.15, recovery: 0.15, damage: 13, baseKB: 230, kbScale: 1.85, angle: -54, ox: 0, oy: -10, rw: 102, rh: 74, selfVx: 0, selfVy: 0, vfx: "spin" },
        sair: { startup: 0.09, active: 0.13, recovery: 0.16, damage: 15, baseKB: 270, kbScale: 2.25, angle: -24, ox: 58, oy: -2, rw: 84, rh: 46, selfVx: 115, selfVy: -10, vfx: "reap" },
        dair: { startup: 0.1, active: 0.14, recovery: 0.17, damage: 14, baseKB: 245, kbScale: 2.0, angle: 62, ox: 20, oy: 38, rw: 66, rh: 58, selfVx: 40, selfVy: 80, vfx: "reap" },
        nsig: { startup: 0.19, active: 0.16, recovery: 0.24, damage: 26, baseKB: 360, kbScale: 3.35, angle: -64, ox: 36, oy: -32, rw: 90, rh: 88, selfVx: 75, selfVy: -250, heavy: true, vfx: "reap" },
        ssig: { startup: 0.2, active: 0.16, recovery: 0.25, damage: 28, baseKB: 380, kbScale: 3.5, angle: -26, ox: 64, oy: -4, rw: 104, rh: 52, selfVx: 430, selfVy: 0, heavy: true, vfx: "reap" },
        dsig: { startup: 0.19, active: 0.16, recovery: 0.24, damage: 25, baseKB: 350, kbScale: 3.2, angle: -50, ox: 0, oy: 6, rw: 146, rh: 48, selfVx: 0, selfVy: 0, heavy: true, vfx: "spin" },
        recovery: { startup: 0.09, active: 0.24, recovery: 0.21, damage: 19, baseKB: 325, kbScale: 2.7, angle: -72, ox: 8, oy: -28, rw: 92, rh: 78, selfVx: 60, selfVy: -560, heavy: true, isRecovery: true, vfx: "spin" },
        gp: { startup: 0.15, active: 0.36, recovery: 0.2, damage: 24, baseKB: 350, kbScale: 3.1, angle: 84, ox: 0, oy: 30, rw: 68, rh: 64, selfVx: 0, selfVy: 665, heavy: true, isGP: true, vfx: "reap" },
      },
    },
  };

  const SPECIAL_MOVES = {
    goku: {
      name: "kamehameha",
      label: "Kamehameha",
      damageReq: 80,
      startup: 0.30,
      active: 0.44,
      recovery: 0.22,
      damage: 27,
      baseKB: 355,
      kbScale: 3.35,
      angle: -24,
      selfVx: 0,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "kamehameha",
      spawnKind: "beam",
      beamColor: "#0ea5e9",
      coreColor: "#e0f2fe",
      range: 780,
      thickness: 58,
      cooldown: 1.5,
    },
    vegeta: {
      name: "finalflash",
      label: "Final Flash",
      damageReq: 80,
      startup: 0.32,
      active: 0.44,
      recovery: 0.24,
      damage: 29,
      baseKB: 370,
      kbScale: 3.5,
      angle: -24,
      selfVx: 0,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "finalflash",
      spawnKind: "beam",
      beamColor: "#facc15",
      coreColor: "#fef9c3",
      range: 800,
      thickness: 62,
      cooldown: 1.5,
    },
    beerus: {
      name: "hakai",
      label: "Hakai",
      damageReq: 80,
      startup: 0.26,
      active: 0.24,
      recovery: 0.22,
      damage: 28,
      baseKB: 380,
      kbScale: 3.65,
      angle: -34,
      selfVx: 0,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "hakai",
      spawnKind: "orb",
      beamColor: "#9333ea",
      coreColor: "#f5d0fe",
      range: 500,
      thickness: 70,
      cooldown: 1.5,
    },
    naruto: {
      name: "rasengan",
      label: "Rasengan",
      damageReq: 80,
      startup: 0.18,
      active: 0.30,
      recovery: 0.20,
      damage: 26,
      baseKB: 365,
      kbScale: 3.4,
      angle: -34,
      ox: 24,
      oy: -4,
      rw: 122,
      rh: 82,
      selfVx: 660,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "rasengan",
      cooldown: 1.5,
    },
    sasuke: {
      name: "chidori",
      label: "Chidori",
      damageReq: 80,
      startup: 0.18,
      active: 0.28,
      recovery: 0.20,
      damage: 27,
      baseKB: 370,
      kbScale: 3.45,
      angle: -26,
      ox: 28,
      oy: -4,
      rw: 124,
      rh: 76,
      selfVx: 750,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "chidori",
      cooldown: 1.5,
    },
    gon: {
      name: "jajanken",
      label: "Jajanken: Rock",
      damageReq: 80,
      startup: 0.20,
      active: 0.30,
      recovery: 0.20,
      damage: 27,
      baseKB: 370,
      kbScale: 3.45,
      angle: -34,
      ox: 24,
      oy: -4,
      rw: 122,
      rh: 82,
      selfVx: 650,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "jajanken",
      cooldown: 1.5,
    },
    killua: {
      name: "godspeed",
      label: "Godspeed Blitz",
      damageReq: 75,
      startup: 0.12,
      active: 0.32,
      recovery: 0.18,
      damage: 8,
      finalDamage: 12,
      baseKB: 345,
      kbScale: 3.2,
      angle: -28,
      ox: 48,
      oy: -4,
      rw: 86,
      rh: 60,
      selfVx: 680,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      multiHit: 3,
      vfx: "godspeed",
      cooldown: 1.5,
    },
    saitama: {
      name: "seriouspunch",
      label: "Serious Punch",
      damageReq: 85,
      startup: 0.24,
      active: 0.22,
      recovery: 0.22,
      damage: 32,
      baseKB: 420,
      kbScale: 3.9,
      angle: -22,
      selfVx: 240,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "seriouspunch",
      spawnKind: "shockwave",
      beamColor: "#ef4444",
      coreColor: "#ffffff",
      range: 560,
      thickness: 92,
      cooldown: 1.5,
    },
    kira: {
      name: "deathnote",
      label: "Death Note",
      damageReq: 160,
      startup: 0.50,
      active: 0.28,
      recovery: 0.24,
      damage: 0,
      baseKB: 0,
      kbScale: 0,
      angle: -90,
      selfVx: 0,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      isDeathNote: true,
      vfx: "deathnote",
      cooldown: 1.5,
    },
    luffy: {
      name: "gumgumpistol",
      label: "Gum-Gum Pistol",
      damageReq: 80,
      startup: 0.22,
      active: 0.30,
      recovery: 0.20,
      damage: 27,
      baseKB: 370,
      kbScale: 3.45,
      angle: -24,
      selfVx: 0,
      selfVy: 0,
      heavy: true,
      isSpecial: true,
      vfx: "gumgumpistol",
      spawnKind: "rubberpunch",
      beamColor: "#dc2626",
      coreColor: "#f4cca1",
      range: 335,
      thickness: 52,
      cooldown: 1.5,
    },
  };

  function canUseSpecial(f) {
    const spec = SPECIAL_MOVES[f.legendId];
    if (!spec || f.specialUsedThisLife || (f.specialCooldown || 0) > 0) return false;
    return (f.lifeDamageDealt || 0) >= (spec.damageReq || 80);
  }

  function getMoveDef(legendId, weaponId, moveName) {
    const spec = SPECIAL_MOVES[legendId];
    if (spec && spec.name === moveName) return spec;
    const weaponMoves = (WEAPONS[weaponId] || WEAPONS.unarmed).moves;
    return weaponMoves[moveName] || null;
  }

  function emptyInput() {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      jump: false,
      jumpAlt: false,
      light: false,
      heavy: false,
      special: false,
      dodge: false,
      pickup: false,
    };
  }

  function createFighter(config) {
    const legend = LEGENDS[config.legend] || LEGENDS.goku;
    const spawn = config.spawn || { x: 0, y: 0 };
    return {
      id: config.id,
      slot: config.slot || 0,
      name: config.name || legend.name,
      legendId: legend.id,
      isBot: Boolean(config.isBot),
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      w: 38,
      h: 56,
      facing: spawn.x <= 0 ? 1 : -1,
      grounded: false,
      wallDir: 0,
      jumpsLeft: 3,
      hasRecovery: true,
      dropThroughTimer: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      damage: 0,
      stocks: config.stocks || 3,
      kos: 0,
      deaths: 0,
      damageDealt: 0,
      lifeDamageDealt: 0,
      specialUsedThisLife: false,
      comboCount: 0,
      comboTimer: 0,
      maxCombo: 0,
      weapon: "unarmed",
      invulnTimer: 1.5,
      respawnTimer: 0,
      hitstunTimer: 0,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      specialCooldown: 0,
      attack: null,
      flashTimer: 0,
      lastHitBy: null,
      lastHitTimer: 0,
      eliminated: false,
      input: emptyInput(),
      prevInput: emptyInput(),
      pendingEdges: null,
      bufferedAction: null,
      aiMemory: { timer: 0, strafe: 1 },
    };
  }

  function createGameState(options) {
    const stageId = (options && options.stageId) || "skyhaven";
    const stage = STAGES[stageId] || STAGES.skyhaven;
    const stocks = (options && options.stocks) || 3;
    const players = (options && options.players) || [];

    const fighters = players.map((p, idx) =>
      createFighter({
        id: p.id,
        slot: idx,
        name: p.name,
        legend: p.legend,
        isBot: p.isBot,
        stocks,
        spawn: stage.spawns[idx % stage.spawns.length],
      })
    );

    return {
      tick: 0,
      stageId: stage.id,
      stocks,
      countdown: 1.5,
      matchOver: false,
      winnerId: null,
      hitstop: 0,
      weaponSpawnTimer: 0.9,
      nextEntityId: 1,
      fighters,
      weaponDrops: [],
      thrownWeapons: [],
      specials: [],
      events: [],
    };
  }

  function rectOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function chooseAttack(f, isHeavy) {
    const weaponDef = WEAPONS[f.weapon] || WEAPONS.unarmed;
    const moves = weaponDef.moves;
    const inp = f.input;

    if (f.grounded) {
      if (isHeavy) {
        // Unarmed neutral/side heavy triggers signature special ONLY when unlocked in this life
        if (f.weapon === "unarmed" && !inp.down && canUseSpecial(f)) {
          const spec = SPECIAL_MOVES[f.legendId];
          return { name: spec.name, move: spec };
        }
        if (inp.down) return { name: "dsig", move: moves.dsig };
        if (inp.left || inp.right) return { name: "ssig", move: moves.ssig };
        return { name: "nsig", move: moves.nsig };
      } else {
        if (inp.down) return { name: "dlight", move: moves.dlight };
        if (inp.left || inp.right) return { name: "slight", move: moves.slight };
        return { name: "nlight", move: moves.nlight };
      }
    } else {
      if (isHeavy) {
        if (inp.down) return { name: "gp", move: moves.gp };
        if (f.hasRecovery) {
          f.hasRecovery = false;
          return { name: "recovery", move: moves.recovery };
        }
        return { name: "sair", move: moves.sair };
      } else {
        if (inp.down) return { name: "dair", move: moves.dair };
        if (inp.left || inp.right) return { name: "sair", move: moves.sair };
        return { name: "nair", move: moves.nair };
      }
    }
  }

  function startFighterMove(f, moveName, move, state) {
    f.attack = {
      moveName,
      move,
      elapsed: 0,
      hitTargets: [],
      spawned: false,
      multiStep: 0,
    };
    if (move.isSpecial) {
      f.specialCooldown = move.cooldown || 1.5;
      f.specialUsedThisLife = true;
      if (state && state.events) {
        state.events.push({
          type: "specialCharge",
          legendId: f.legendId,
          moveName,
          x: f.x,
          y: f.y,
          facing: f.facing,
        });
      }
    }
    if (move.selfVx && !move.isSpecial) {
      f.vx = f.facing * move.selfVx;
    }
    if (move.selfVy && !move.isSpecial) {
      f.vy = move.selfVy;
      if (move.selfVy < 0) f.grounded = false;
    }
  }

  function updateBotInput(f, state, stage) {
    const opponents = state.fighters.filter((o) => o.id !== f.id && !o.eliminated && o.respawnTimer <= 0);
    const inp = emptyInput();
    if (opponents.length === 0) {
      f.input = inp;
      return;
    }

    let target = opponents[0];
    let bestDist = Infinity;
    for (const o of opponents) {
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < bestDist) {
        bestDist = d;
        target = o;
      }
    }

    f.aiMemory.timer -= DT;
    if (f.aiMemory.timer <= 0) {
      f.aiMemory.timer = 0.35 + Math.random() * 0.45;
      f.aiMemory.strafe = Math.random() < 0.5 ? -1 : 1;
    }

    const safeLeft = -330;
    const safeRight = 330;
    const offStage = f.x < safeLeft || f.x > safeRight || f.y > 190;

    if (offStage) {
      if (f.x < 0) inp.right = true;
      else inp.left = true;

      if (f.y > 40 && f.vy > -40) {
        if (f.jumpsLeft > 0 && state.tick % 14 === 0) {
          inp.jump = true;
        } else if (f.jumpsLeft === 0 && f.hasRecovery && f.y > 80) {
          inp.up = true;
          inp.heavy = true;
        }
      }
      f.input = inp;
      return;
    }

    let goalX = target.x;
    let goalY = target.y;
    let chasingDrop = false;
    if (f.weapon === "unarmed" && state.weaponDrops.length > 0) {
      let nearestDrop = null;
      let nd = 9999;
      for (const drop of state.weaponDrops) {
        if (drop.grounded) {
          const d = Math.hypot(drop.x - f.x, drop.y - f.y);
          if (d < nd) {
            nd = d;
            nearestDrop = drop;
          }
        }
      }
      if (nearestDrop && nd < bestDist + 160) {
        goalX = nearestDrop.x;
        goalY = nearestDrop.y;
        chasingDrop = true;
        if (nd < 54 && state.tick % 8 === 0) {
          inp.pickup = true;
        }
      }
    }

    const dx = goalX - f.x;
    const dy = goalY - f.y;

    if (Math.abs(dx) > (chasingDrop ? 16 : 64)) {
      if (dx > 0) inp.right = true;
      else inp.left = true;
    }

    if (dy < -75 && (f.grounded || (f.vy > 60 && f.jumpsLeft > 0)) && state.tick % 16 === 0) {
      inp.jump = true;
    } else if (dy > 85 && f.grounded && state.tick % 25 === 0) {
      const standingPlat = stage.platforms.find(
        (p) => !p.solid && f.x + f.w * 0.5 > p.x && f.x - f.w * 0.5 < p.x + p.w && Math.abs(f.y + f.h * 0.5 - p.y) < 10
      );
      if (standingPlat) inp.down = true;
    }

    if (!chasingDrop && f.hitstunTimer <= 0) {
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      // Bot combo follow-ups & special moves!
      if (f.attack && f.attack.hitTargets.length > 0 && state.tick % 5 === 0) {
        if (f.attack.move.chainTo) inp.light = true;
        else if (target.damage > 70 && f.attack.move.heavyChainTo) inp.heavy = true;
      } else if (!f.attack) {
        if (target.attack && absDx < 110 && absDy < 80 && f.dodgeCooldown <= 0 && Math.random() < 0.08) {
          inp.dodge = true;
          if (dx > 0) inp.left = true;
          else inp.right = true;
        } else if (
          canUseSpecial(f) &&
          (f.legendId === "kira" || (absDy < 46 && absDx > 80 && absDx < 420)) &&
          Math.random() < 0.03
        ) {
          if (dx > 0) inp.right = true;
          else inp.left = true;
          inp.special = true;
        } else if (absDx < 96 && absDy < 68) {
          if (dx > 0) inp.right = true;
          else inp.left = true;

          const r = Math.random();
          if (canUseSpecial(f) && target.damage > 60 && r < 0.08) {
            inp.special = true;
          } else if (target.damage > 85 && r < 0.14) {
            inp.heavy = true;
          } else if (r < 0.26) {
            inp.light = true;
          }
        }
      }
    }

    f.input = inp;
  }

  function spawnWeaponDrop(state, stage) {
    const plat = stage.platforms[Math.floor(Math.random() * stage.platforms.length)];
    const margin = 45;
    const x = plat.x + margin + Math.random() * Math.max(20, plat.w - margin * 2);
    const weaponType = WEAPON_TYPES[Math.floor(Math.random() * WEAPON_TYPES.length)];
    state.weaponDrops.push({
      id: state.nextEntityId++,
      x,
      y: -360,
      vy: 0,
      weapon: weaponType,
      grounded: false,
      life: 16,
    });
  }

  function applyHit(state, attacker, defender, attackDef, moveName, facingOverride) {
    if (defender.invulnTimer > 0 || defender.respawnTimer > 0 || defender.eliminated) return;

    const defLegend = LEGENDS[defender.legendId] || LEGENDS.goku;
    const atkLegend = LEGENDS[attacker.legendId] || LEGENDS.goku;

    const strMult = 0.88 + atkLegend.strength * 0.024;
    const defMult = 1.15 - defLegend.defense * 0.026;

    const dmg = Math.round(attackDef.damage * strMult);
    defender.damage = Math.min(999, defender.damage + dmg);

    if (typeof attacker.damageDealt === "number") {
      attacker.damageDealt += dmg;
    }
    if (!attackDef.isSpecial && typeof attacker.lifeDamageDealt === "number") {
      const prevReady = canUseSpecial(attacker);
      attacker.lifeDamageDealt += dmg;
      if (!prevReady && canUseSpecial(attacker)) {
        state.events.push({
          type: "specialReady",
          fighterId: attacker.id,
          legendId: attacker.legendId,
          x: attacker.x,
          y: attacker.y - 44,
        });
      }
    }

    // Track attacker combo chain
    if (typeof attacker.comboCount === "number") {
      if (attacker.comboTimer > 0 || defender.hitstunTimer > 0) {
        attacker.comboCount++;
      } else {
        attacker.comboCount = 1;
      }
      attacker.comboTimer = 1.45;
      if (attacker.comboCount > attacker.maxCombo) {
        attacker.maxCombo = attacker.comboCount;
      }
      if (attacker.comboCount >= 2) {
        state.events.push({
          type: "combo",
          attackerId: attacker.id,
          count: attacker.comboCount,
          x: defender.x,
          y: defender.y - 46,
          color: (WEAPONS[attacker.weapon] || WEAPONS.unarmed).color,
        });
      }
    }

    const dmgVal = defender.damage;
    const dmgScale = dmgVal * 1.38 + (dmgVal * dmgVal) * 0.0085 + 10;
    const kbMag =
      (attackDef.baseKB + dmgScale * attackDef.kbScale) *
      strMult *
      defMult *
      0.5;

    const hitFacing = facingOverride || attacker.facing;
    const angleRad = (attackDef.angle * Math.PI) / 180;
    const dirX = Math.cos(angleRad) * hitFacing;
    const dirY = Math.sin(angleRad);

    defender.vx = dirX * kbMag;
    defender.vy = dirY * kbMag;
    defender.grounded = false;
    defender.coyoteTimer = 0;
    defender.attack = null;
    defender.hitstunTimer = Math.min(0.88, 0.22 + kbMag / 1500);
    defender.flashTimer = 0.16;
    defender.lastHitBy = attacker.id;
    defender.lastHitTimer = 4.5;

    const isHeavy = Boolean(attackDef.heavy) || kbMag > 540;
    state.hitstop = Math.max(state.hitstop, isHeavy ? 4 : 2);

    state.events.push({
      type: isHeavy ? "heavyHit" : "hit",
      x: (attacker.x + defender.x) * 0.5,
      y: (attacker.y + defender.y) * 0.5,
      dmg,
      kbMag,
      moveName,
      color: (WEAPONS[attacker.weapon] || WEAPONS.unarmed).color,
    });
  }

  function spawnSpecialEntity(state, f, m) {
    const leg = LEGENDS[f.legendId] || LEGENDS.goku;
    const isBeam = m.spawnKind === "beam";
    const isOrb = m.spawnKind === "orb";
    const isShockwave = m.spawnKind === "shockwave";
    const isRubber = m.spawnKind === "rubberpunch";
    state.specials.push({
      id: state.nextEntityId++,
      ownerId: f.id,
      legendId: f.legendId,
      moveName: m.name,
      kind: m.spawnKind,
      x: f.x + f.facing * (isBeam ? 26 : isRubber ? 10 : 34),
      y: f.y - 4,
      dir: f.facing,
      vx: isOrb ? f.facing * 350 : isShockwave ? f.facing * 1280 : 0,
      range: isBeam ? 70 : isRubber ? 34 : m.thickness,
      maxRange: m.range || 760,
      thickness: m.thickness || 58,
      life: isBeam || isRubber ? m.active : isOrb ? 1.35 : 0.44,
      maxLife: isBeam || isRubber ? m.active : isOrb ? 1.35 : 0.44,
      color: m.beamColor || leg.secondary,
      coreColor: m.coreColor || "#ffffff",
      damage: m.damage,
      baseKB: m.baseKB,
      kbScale: m.kbScale,
      angle: m.angle,
      pulseTimer: 0,
      pulsesDone: 0,
      hitIds: [],
    });
  }

  function canJumpCancelAttack(f) {
    if (!f.attack) return true;
    const m = f.attack.move;
    if (m.isSpecial) return false;
    if (!m.heavy) return true;
    const leg = LEGENDS[f.legendId] || LEGENDS.goku;
    const dexScale = 1.08 - leg.dex * 0.015;
    const activeEnd = m.startup * dexScale + m.active;
    return f.attack.elapsed >= activeEnd;
  }

  function stepFighter(f, state, stage, predictOnly = false) {
    if (f.eliminated) return;

    if (f.respawnTimer > 0) {
      f.respawnTimer -= DT;
      if (f.respawnTimer <= 0 && !predictOnly) {
        const spawn = stage.spawns[f.slot % stage.spawns.length];
        f.x = spawn.x;
        f.y = -240;
        f.vx = 0;
        f.vy = 0;
        f.damage = 0;
        f.lifeDamageDealt = 0;
        f.specialUsedThisLife = false;
        f.comboCount = 0;
        f.comboTimer = 0;
        f.weapon = "unarmed";
        f.jumpsLeft = 3;
        f.hasRecovery = true;
        f.invulnTimer = 2.0;
        f.hitstunTimer = 0;
        f.specialCooldown = 0;
        f.jumpBufferTimer = 0;
        f.attack = null;
      }
      return;
    }

    if (f.isBot && !predictOnly) {
      updateBotInput(f, state, stage);
    }

    const inp = f.input;
    const prev = f.prevInput;
    const edges = f.pendingEdges;
    const justJump =
      (inp.jump && !prev.jump) ||
      (Boolean(inp.jumpAlt) && !Boolean(prev.jumpAlt)) ||
      Boolean(edges && edges.jump);
    const justLight = (inp.light && !prev.light) || Boolean(edges && edges.light);
    const justHeavy = (inp.heavy && !prev.heavy) || Boolean(edges && edges.heavy);
    const justSpecial = (inp.special && !prev.special) || Boolean(edges && edges.special);
    const justDodge = (inp.dodge && !prev.dodge) || Boolean(edges && edges.dodge);
    const justPickup = (inp.pickup && !prev.pickup) || Boolean(edges && edges.pickup);
    const justDown = (inp.down && !prev.down) || Boolean(edges && edges.down);
    f.pendingEdges = null;

    f.invulnTimer = Math.max(0, f.invulnTimer - DT);
    f.hitstunTimer = Math.max(0, f.hitstunTimer - DT);
    f.dodgeTimer = Math.max(0, f.dodgeTimer - DT);
    f.dodgeCooldown = Math.max(0, f.dodgeCooldown - DT);
    f.specialCooldown = Math.max(0, f.specialCooldown - DT);
    f.dropThroughTimer = Math.max(0, f.dropThroughTimer - DT);
    f.coyoteTimer = f.grounded ? 0.11 : Math.max(0, (f.coyoteTimer || 0) - DT);
    f.jumpBufferTimer = justJump ? 0.14 : Math.max(0, (f.jumpBufferTimer || 0) - DT);
    f.flashTimer = Math.max(0, f.flashTimer - DT);
    if (f.comboTimer > 0) {
      f.comboTimer = Math.max(0, f.comboTimer - DT);
      if (f.comboTimer <= 0) f.comboCount = 0;
    }
    if (f.lastHitTimer > 0) {
      f.lastHitTimer -= DT;
      if (f.lastHitTimer <= 0) f.lastHitBy = null;
    }

    // Input buffering (makes rapid combat & combos super responsive)
    if (f.bufferedAction) {
      f.bufferedAction.timer -= DT;
      if (f.bufferedAction.timer <= 0) f.bufferedAction = null;
    }
    if (justSpecial) f.bufferedAction = { type: "special", timer: 0.14 };
    else if (justHeavy) f.bufferedAction = { type: "heavy", timer: 0.12 };
    else if (justLight) f.bufferedAction = { type: "light", timer: 0.12 };
    else if (justDodge) f.bufferedAction = { type: "dodge", timer: 0.10 };

    const legend = LEGENDS[f.legendId] || LEGENDS.goku;
    const maxRunSpeed = 305 + legend.speed * 18;

    // Pickup / Throw weapon
    if (justPickup && f.hitstunTimer <= 0 && f.dodgeTimer <= 0 && !f.attack && !predictOnly) {
      let picked = false;
      for (let i = state.weaponDrops.length - 1; i >= 0; i--) {
        const d = state.weaponDrops[i];
        if (Math.hypot(d.x - f.x, d.y - f.y) < 62) {
          f.weapon = d.weapon;
          state.weaponDrops.splice(i, 1);
          picked = true;
          state.events.push({ type: "pickup", x: f.x, y: f.y, weapon: f.weapon });
          break;
        }
      }
      if (!picked && f.weapon !== "unarmed") {
        const aimX = inp.left ? -1 : inp.right ? 1 : f.facing;
        const aimY = inp.up ? -0.65 : inp.down ? 0.55 : -0.1;
        const len = Math.hypot(aimX, aimY) || 1;
        state.thrownWeapons.push({
          id: state.nextEntityId++,
          ownerId: f.id,
          weapon: f.weapon,
          x: f.x + aimX * 26,
          y: f.y - 4,
          vx: (aimX / len) * 760,
          vy: (aimY / len) * 760,
          rot: 0,
          life: 1.4,
        });
        f.weapon = "unarmed";
        state.events.push({ type: "throw", x: f.x, y: f.y });
      }
    }

    // Auto-pickup on Light if standing directly on orb while unarmed
    if (justLight && f.weapon === "unarmed" && f.hitstunTimer <= 0 && !f.attack && !predictOnly) {
      for (let i = state.weaponDrops.length - 1; i >= 0; i--) {
        const d = state.weaponDrops[i];
        if (Math.hypot(d.x - f.x, d.y - f.y) < 42) {
          f.weapon = d.weapon;
          state.weaponDrops.splice(i, 1);
          state.events.push({ type: "pickup", x: f.x, y: f.y, weapon: f.weapon });
          break;
        }
      }
    }

    // Combo cancel if current attack connected
    if (f.attack && f.hitstunTimer <= 0 && (justLight || justHeavy || justSpecial)) {
      const weaponDef = WEAPONS[f.weapon] || WEAPONS.unarmed;
      const dexScale = 1.08 - legend.dex * 0.015;
      const curMove = f.attack.move;
      if (f.attack.hitTargets.length > 0 && f.attack.elapsed >= curMove.startup * dexScale) {
        if (justSpecial && canUseSpecial(f) && !curMove.isSpecial) {
          if (inp.left && !inp.right) f.facing = -1;
          else if (inp.right && !inp.left) f.facing = 1;
          const spec = SPECIAL_MOVES[f.legendId];
          startFighterMove(f, spec.name, spec, predictOnly ? null : state);
          f.bufferedAction = null;
        } else if (justLight && curMove.chainTo && weaponDef.moves[curMove.chainTo]) {
          if (inp.left && !inp.right) f.facing = -1;
          else if (inp.right && !inp.left) f.facing = 1;
          startFighterMove(f, curMove.chainTo, weaponDef.moves[curMove.chainTo], predictOnly ? null : state);
          f.bufferedAction = null;
        } else if (justHeavy && curMove.heavyChainTo && weaponDef.moves[curMove.heavyChainTo]) {
          if (inp.left && !inp.right) f.facing = -1;
          else if (inp.right && !inp.left) f.facing = 1;
          startFighterMove(f, curMove.heavyChainTo, weaponDef.moves[curMove.heavyChainTo], predictOnly ? null : state);
          f.bufferedAction = null;
        }
      }
    }

    // Dodge / Dash (supports buffer)
    const wantDodge = justDodge || (f.bufferedAction && f.bufferedAction.type === "dodge");
    if (wantDodge && f.hitstunTimer <= 0 && f.dodgeCooldown <= 0 && !f.attack) {
      f.bufferedAction = null;
      f.dodgeTimer = 0.2;
      f.invulnTimer = Math.max(f.invulnTimer, 0.2);
      f.dodgeCooldown = f.grounded ? 0.65 : 1.0;
      let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      let dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
      if (dx === 0 && dy === 0) dx = f.facing;
      const len = Math.hypot(dx, dy) || 1;
      f.vx = (dx / len) * 635;
      f.vy = (dy / len) * 530;
      if (!predictOnly) {
        state.events.push({ type: "dodge", x: f.x, y: f.y, facing: f.facing, legendId: f.legendId, color: legend.primary });
      }
    }

    // Start fresh Special or Attack (supports buffer)
    if (f.hitstunTimer <= 0 && f.dodgeTimer <= 0 && !f.attack) {
      const wantSpecial = justSpecial || (f.bufferedAction && f.bufferedAction.type === "special");
      const wantHeavy = justHeavy || (f.bufferedAction && f.bufferedAction.type === "heavy");
      const wantLight = justLight || (f.bufferedAction && f.bufferedAction.type === "light");

      if (wantSpecial) {
        f.bufferedAction = null;
        if (canUseSpecial(f)) {
          if (inp.left && !inp.right) f.facing = -1;
          else if (inp.right && !inp.left) f.facing = 1;
          const spec = SPECIAL_MOVES[f.legendId];
          startFighterMove(f, spec.name, spec, predictOnly ? null : state);
        } else if (!predictOnly) {
          const spec = SPECIAL_MOVES[f.legendId];
          const req = spec ? spec.damageReq : 80;
          state.events.push({
            type: "specialLocked",
            fighterId: f.id,
            x: f.x,
            y: f.y - 42,
            used: Boolean(f.specialUsedThisLife),
            remaining: Math.max(0, req - Math.floor(f.lifeDamageDealt || 0)),
          });
        }
      } else if (wantLight || wantHeavy) {
        f.bufferedAction = null;
        if (inp.left && !inp.right) f.facing = -1;
        else if (inp.right && !inp.left) f.facing = 1;
        const chosen = chooseAttack(f, Boolean(wantHeavy));
        startFighterMove(f, chosen.name, chosen.move, predictOnly ? null : state);
      }
    }

    // Active attack update
    if (f.attack) {
      const atk = f.attack;
      atk.elapsed += DT;
      const m = atk.move;
      const dexScale = 1.08 - legend.dex * 0.015;
      const startup = m.startup * (m.isSpecial ? 1 : dexScale);
      const activeEnd = startup + m.active;
      const total = activeEnd + m.recovery * (m.isSpecial ? 1 : dexScale);

      if (m.isGP && f.grounded) {
        f.attack = null;
      } else if (atk.elapsed >= startup && atk.elapsed <= activeEnd) {
        if (!atk.spawned) {
          atk.spawned = true;
          if (m.isSpecial) {
            if (m.selfVx) f.vx = f.facing * m.selfVx;
            if (m.selfVy) {
              f.vy = m.selfVy;
              if (m.selfVy < 0) f.grounded = false;
            }
            if (!predictOnly) {
              state.events.push({
                type: "specialFire",
                legendId: f.legendId,
                moveName: atk.moveName,
                x: f.x,
                y: f.y,
                facing: f.facing,
              });
              if (m.isDeathNote) {
                const alivePool = state.fighters.filter(
                  (o) => o.id !== f.id && !o.eliminated && o.respawnTimer <= 0
                );
                const pool = alivePool.length
                  ? alivePool
                  : state.fighters.filter((o) => o.id !== f.id && !o.eliminated);
                if (pool.length > 0) {
                  const victim = pool[Math.floor(Math.random() * pool.length)];
                  victim.stocks = Math.max(0, victim.stocks - 1);
                  victim.deaths++;
                  victim.attack = null;
                  f.kos++;
                  state.hitstop = Math.max(state.hitstop, 5);
                  state.events.push({
                    type: "deathnoteKill",
                    attackerId: f.id,
                    victimId: victim.id,
                    victimName: victim.name,
                    x: victim.x,
                    y: victim.y,
                  });
                  const koBounds = stage.bounds || WORLD_BOUNDS;
                  const koX = Math.max(koBounds.left + 30, Math.min(koBounds.right - 30, victim.x));
                  const koY = Math.max(koBounds.top + 30, Math.min(koBounds.bottom - 30, victim.y));
                  state.events.push({
                    type: "ko",
                    victimId: victim.id,
                    x: koX,
                    y: koY,
                    color: "#dc2626",
                  });
                  if (victim.stocks <= 0) {
                    victim.eliminated = true;
                  } else {
                    victim.respawnTimer = 1.25;
                  }
                }
              } else if (m.spawnKind) {
                spawnSpecialEntity(state, f, m);
              }
            }
          }
        }

        if (!predictOnly && !m.spawnKind && !m.isDeathNote) {
          if (m.multiHit) {
            const beat = Math.min(m.multiHit - 1, Math.floor(((atk.elapsed - startup) / m.active) * m.multiHit));
            if (beat > atk.multiStep) {
              atk.multiStep = beat;
              atk.hitTargets = [];
            }
            const isFinalBeat = beat === m.multiHit - 1;
            const stepMove = isFinalBeat
              ? { ...m, damage: m.finalDamage || m.damage, heavy: true }
              : { ...m, baseKB: 105, kbScale: 0.45, angle: -18, heavy: false };
            const hb = {
              x: f.x + m.ox * f.facing - m.rw * 0.5,
              y: f.y + m.oy - m.rh * 0.5,
              w: m.rw,
              h: m.rh,
            };
            for (const other of state.fighters) {
              if (other.id === f.id || atk.hitTargets.includes(other.id)) continue;
              const ob = {
                x: other.x - other.w * 0.5,
                y: other.y - other.h * 0.5,
                w: other.w,
                h: other.h,
              };
              if (rectOverlap(hb, ob)) {
                atk.hitTargets.push(other.id);
                applyHit(state, f, other, stepMove, atk.moveName);
              }
            }
          } else {
            const hb = {
              x: f.x + m.ox * f.facing - m.rw * 0.5,
              y: f.y + m.oy - m.rh * 0.5,
              w: m.rw,
              h: m.rh,
            };
            for (const other of state.fighters) {
              if (other.id === f.id || atk.hitTargets.includes(other.id)) continue;
              const ob = {
                x: other.x - other.w * 0.5,
                y: other.y - other.h * 0.5,
                w: other.w,
                h: other.h,
              };
              if (rectOverlap(hb, ob)) {
                atk.hitTargets.push(other.id);
                applyHit(state, f, other, m, atk.moveName);
              }
            }
          }
        }
      } else if (atk.elapsed >= total) {
        f.attack = null;
      }
    }

    // Movement & Jump (buffered jump + separate Space/W edge + reliable ground/coyote jump)
    if (f.dodgeTimer <= 0 && f.hitstunTimer <= 0) {
      const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (!f.attack) {
        if (moveDir !== 0) {
          f.facing = moveDir;
          const accel = f.grounded ? 2600 : 1750;
          f.vx += moveDir * accel * DT;
          if (Math.abs(f.vx) > maxRunSpeed) {
            f.vx = Math.sign(f.vx) * maxRunSpeed;
          }
        } else {
          const friction = f.grounded ? 2250 : 520;
          if (Math.abs(f.vx) <= friction * DT) f.vx = 0;
          else f.vx -= Math.sign(f.vx) * friction * DT;
        }
      } else if (f.attack.move.isSpecial && (f.attack.move.spawnKind || f.attack.move.isDeathNote)) {
        f.vx *= 0.84;
      } else if (
        f.attack.move.isSpecial &&
        f.attack.spawned &&
        f.attack.elapsed <= f.attack.move.startup + f.attack.move.active
      ) {
        f.vx *= 0.985;
      } else {
        f.vx *= f.grounded ? 0.88 : 0.97;
      }

      if (f.grounded && justDown) {
        const onSoft = stage.platforms.some(
          (p) => !p.solid && f.x + f.w * 0.45 > p.x && f.x - f.w * 0.45 < p.x + p.w && Math.abs(f.y + f.h * 0.5 - p.y) < 8
        );
        if (onSoft) {
          f.dropThroughTimer = 0.22;
          f.grounded = false;
          f.coyoteTimer = 0;
          f.y += 4;
        }
      }

      if (f.jumpBufferTimer > 0 && canJumpCancelAttack(f)) {
        if (f.grounded || f.coyoteTimer > 0) {
          f.vy = -590;
          f.grounded = false;
          f.coyoteTimer = 0;
          f.jumpBufferTimer = 0;
          f.jumpsLeft = 2;
          f.attack = null;
          if (!predictOnly) state.events.push({ type: "jump", x: f.x, y: f.y + f.h * 0.5 });
        } else if (f.wallDir !== 0) {
          f.vy = -560;
          f.vx = -f.wallDir * 330;
          f.facing = -f.wallDir;
          f.jumpBufferTimer = 0;
          f.jumpsLeft = 2;
          f.hasRecovery = true;
          f.attack = null;
          if (!predictOnly) state.events.push({ type: "jump", x: f.x, y: f.y });
        } else if (f.jumpsLeft > 0) {
          f.vy = -545;
          f.jumpBufferTimer = 0;
          f.jumpsLeft--;
          f.attack = null;
          if (!predictOnly) state.events.push({ type: "jump", x: f.x, y: f.y + f.h * 0.5 });
        }
      }
    } else if (f.hitstunTimer > 0) {
      f.vx *= 0.985;
    }

    if (f.dodgeTimer <= 0) {
      if (f.attack && f.attack.move.isSpecial && (f.attack.move.spawnKind || f.attack.move.isDeathNote)) {
        f.vy *= 0.72;
      } else {
        const fastFall = inp.down && f.vy > 0 && f.hitstunTimer <= 0 && !f.attack ? 1.55 : 1;
        f.vy += 1550 * fastFall * DT;
        if (f.wallDir !== 0 && f.vy > 130 && f.hitstunTimer <= 0) {
          f.vy = 130;
        } else if (f.vy > 860 && (!f.attack || !f.attack.move.isGP)) {
          f.vy = 860;
        }
      }
    }

    const wasGrounded = f.grounded;
    const prevX = f.x;
    const prevY = f.y;
    const preLandVy = f.vy;
    f.x += f.vx * DT;
    f.y += f.vy * DT;
    f.grounded = false;
    f.wallDir = 0;

    const halfW = f.w * 0.5;
    const halfH = f.h * 0.5;

    for (const p of stage.platforms) {
      if (p.solid) {
        const overlapY = f.y + halfH > p.y + 6 && f.y - halfH < p.y + p.h - 4;
        if (overlapY) {
          if (prevX + halfW <= p.x + 2 && f.x + halfW > p.x) {
            f.x = p.x - halfW;
            if (f.hitstunTimer > 0 && Math.abs(f.vx) > 260) {
              f.vx = -f.vx * 0.55;
            } else {
              f.vx = 0;
              f.wallDir = 1;
              f.jumpsLeft = Math.max(f.jumpsLeft, 2);
              f.hasRecovery = true;
            }
          } else if (prevX - halfW >= p.x + p.w - 2 && f.x - halfW < p.x + p.w) {
            f.x = p.x + p.w + halfW;
            if (f.hitstunTimer > 0 && Math.abs(f.vx) > 260) {
              f.vx = -f.vx * 0.55;
            } else {
              f.vx = 0;
              f.wallDir = -1;
              f.jumpsLeft = Math.max(f.jumpsLeft, 2);
              f.hasRecovery = true;
            }
          }
        }

        const overlapX = f.x + halfW > p.x + 2 && f.x - halfW < p.x + p.w - 2;
        if (overlapX) {
          if (f.vy >= 0 && prevY + halfH <= p.y + 10 && f.y + halfH >= p.y) {
            f.y = p.y - halfH;
            if (f.hitstunTimer > 0 && f.vy > 340) {
              f.vy = -f.vy * 0.45;
            } else {
              f.vy = 0;
              f.grounded = true;
              f.jumpsLeft = 3;
              f.hasRecovery = true;
            }
          } else if (f.vy < 0 && prevY - halfH >= p.y + p.h - 8 && f.y - halfH <= p.y + p.h) {
            f.y = p.y + p.h + halfH;
            f.vy = 60;
          }
        }
      } else {
        if (f.dropThroughTimer <= 0 && f.vy >= 0 && f.hitstunTimer <= 0.15) {
          const overlapX = f.x + halfW > p.x + 2 && f.x - halfW < p.x + p.w - 2;
          if (overlapX && prevY + halfH <= p.y + 8 && f.y + halfH >= p.y) {
            f.y = p.y - halfH;
            f.vy = 0;
            f.grounded = true;
            f.jumpsLeft = 3;
            f.hasRecovery = true;
          }
        }
      }
    }

    if (!predictOnly && !wasGrounded && f.grounded && preLandVy > 220) {
      state.events.push({ type: "land", x: f.x, y: f.y + halfH });
    }

    if (!predictOnly) {
      const bounds = stage.bounds || WORLD_BOUNDS;
      const outLeft = f.x < bounds.left;
      const outRight = f.x > bounds.right;
      const outTop = f.y < bounds.top && f.hitstunTimer > 0;
      const outBottom = f.y > bounds.bottom;

      if (outLeft || outRight || outTop || outBottom) {
        f.stocks = Math.max(0, f.stocks - 1);
        f.deaths++;
        f.attack = null;
        if (f.lastHitBy) {
          const killer = state.fighters.find((k) => k.id === f.lastHitBy);
          if (killer && killer.id !== f.id) killer.kos++;
        }

        const koX = Math.max(bounds.left + 30, Math.min(bounds.right - 30, f.x));
        const koY = Math.max(bounds.top + 30, Math.min(bounds.bottom - 30, f.y));
        state.events.push({
          type: "ko",
          victimId: f.id,
          x: koX,
          y: koY,
          color: legend.primary,
        });

        if (f.stocks <= 0) {
          f.eliminated = true;
        } else {
          f.respawnTimer = 1.1;
        }
      }
    }

    f.prevInput = { ...inp };
  }

  function stepSpecials(state) {
    for (let i = state.specials.length - 1; i >= 0; i--) {
      const s = state.specials[i];
      s.life -= DT;
      const owner = state.fighters.find((o) => o.id === s.ownerId);

      if (s.kind === "beam") {
        if (owner && !owner.eliminated && owner.respawnTimer <= 0 && owner.hitstunTimer <= 0) {
          s.x = owner.x + s.dir * 28;
          s.y = owner.y - 4;
        }
        s.range = Math.min(s.maxRange, s.range + s.maxRange * 12 * DT);
        s.pulseTimer -= DT;

        const isFinalPulse = s.life <= DT * 2 || s.pulsesDone >= 2;
        if (s.pulseTimer <= 0) {
          s.pulseTimer = 0.14;
          s.pulsesDone++;
          const hb = {
            x: s.dir > 0 ? s.x : s.x - s.range,
            y: s.y - s.thickness * 0.5,
            w: s.range,
            h: s.thickness,
          };
          for (const f of state.fighters) {
            if (f.id === s.ownerId || f.invulnTimer > 0 || f.respawnTimer > 0 || f.eliminated) continue;
            const ob = { x: f.x - f.w * 0.5, y: f.y - f.h * 0.5, w: f.w, h: f.h };
            if (rectOverlap(hb, ob)) {
              if (owner) {
                const tickDef = isFinalPulse
                  ? { damage: 15, baseKB: s.baseKB, kbScale: s.kbScale, angle: s.angle, heavy: true, isSpecial: true }
                  : { damage: 6, baseKB: 135, kbScale: 0.3, angle: -10, heavy: false, isSpecial: true };
                applyHit(state, owner, f, tickDef, s.moveName, s.dir);
              }
            }
          }
        }
      } else if (s.kind === "orb") {
        s.x += s.vx * DT;
        s.thickness = Math.min(92, s.thickness + 18 * DT);
        let detonate = s.life <= 0;
        const rad = s.thickness * 0.52;
        for (const f of state.fighters) {
          if (f.id === s.ownerId || f.invulnTimer > 0 || f.respawnTimer > 0 || f.eliminated) continue;
          if (Math.hypot(f.x - s.x, f.y - s.y) < rad + 22) {
            detonate = true;
            break;
          }
        }
        if (detonate) {
          state.events.push({ type: "hakaiBurst", x: s.x, y: s.y, color: s.color });
          if (owner) {
            for (const f of state.fighters) {
              if (f.id === s.ownerId || f.invulnTimer > 0 || f.respawnTimer > 0 || f.eliminated) continue;
              if (Math.hypot(f.x - s.x, f.y - s.y) < 115) {
                const finisherScale = f.damage >= 90 ? s.kbScale * 1.16 : s.kbScale;
                applyHit(
                  state,
                  owner,
                  f,
                  { damage: s.damage, baseKB: s.baseKB, kbScale: finisherScale, angle: s.angle, heavy: true, isSpecial: true },
                  s.moveName,
                  s.dir
                );
              }
            }
          }
          state.specials.splice(i, 1);
          continue;
        }
      } else if (s.kind === "shockwave") {
        s.x += s.vx * DT;
        const hb = {
          x: s.x - 36,
          y: s.y - s.thickness * 0.55,
          w: 72,
          h: s.thickness * 1.1,
        };
        for (const f of state.fighters) {
          if (f.id === s.ownerId || s.hitIds.includes(f.id) || f.invulnTimer > 0 || f.respawnTimer > 0 || f.eliminated) continue;
          const ob = { x: f.x - f.w * 0.5, y: f.y - f.h * 0.5, w: f.w, h: f.h };
          if (rectOverlap(hb, ob) && owner) {
            s.hitIds.push(f.id);
            applyHit(
              state,
              owner,
              f,
              { damage: s.damage, baseKB: s.baseKB, kbScale: s.kbScale, angle: s.angle, heavy: true, isSpecial: true },
              s.moveName,
              s.dir
            );
          }
        }
      } else if (s.kind === "rubberpunch") {
        if (owner && !owner.eliminated && owner.respawnTimer <= 0) {
          s.x = owner.x + s.dir * 10;
          s.y = owner.y - 4;
        }
        const p = Math.max(0, Math.min(1, 1 - s.life / Math.max(0.05, s.maxLife)));
        const ext = p < 0.4 ? p / 0.4 : Math.max(0.08, 1 - (p - 0.4) / 0.6);
        s.range = s.maxRange * ext;
        const hb = {
          x: s.dir > 0 ? s.x : s.x - s.range,
          y: s.y - s.thickness * 0.5,
          w: s.range + 22,
          h: s.thickness,
        };
        for (const f of state.fighters) {
          if (f.id === s.ownerId || s.hitIds.includes(f.id) || f.invulnTimer > 0 || f.respawnTimer > 0 || f.eliminated) continue;
          const ob = { x: f.x - f.w * 0.5, y: f.y - f.h * 0.5, w: f.w, h: f.h };
          if (rectOverlap(hb, ob) && owner) {
            s.hitIds.push(f.id);
            applyHit(
              state,
              owner,
              f,
              { damage: s.damage, baseKB: s.baseKB, kbScale: s.kbScale, angle: s.angle, heavy: true, isSpecial: true },
              s.moveName,
              s.dir
            );
          }
        }
      }

      if (s.life <= 0) {
        state.specials.splice(i, 1);
      }
    }
  }

  function stepFighterPrediction(fighter, stageId) {
    const stage = STAGES[stageId] || STAGES.skyhaven;
    stepFighter(fighter, { stageId, fighters: [fighter], events: [], weaponDrops: [], thrownWeapons: [], specials: [] }, stage, true);
    return fighter;
  }

  function stepGame(state) {
    state.events = [];
    const stage = STAGES[state.stageId] || STAGES.skyhaven;

    if (state.matchOver) {
      return state;
    }

    if (state.countdown > 0) {
      state.countdown = Math.max(0, state.countdown - DT);
      state.tick++;
      return state;
    }

    if (state.hitstop > 0) {
      state.hitstop--;
      return state;
    }

    state.tick++;

    // Weapon drops
    state.weaponSpawnTimer -= DT;
    if (state.weaponSpawnTimer <= 0) {
      state.weaponSpawnTimer = 3.6 + Math.random() * 2.0;
      if (state.weaponDrops.length < 3) {
        spawnWeaponDrop(state, stage);
      }
    }

    for (let i = state.weaponDrops.length - 1; i >= 0; i--) {
      const drop = state.weaponDrops[i];
      drop.life -= DT;
      if (drop.life <= 0) {
        state.weaponDrops.splice(i, 1);
        continue;
      }
      if (!drop.grounded) {
        drop.vy = Math.min(520, drop.vy + 900 * DT);
        const prevY = drop.y;
        drop.y += drop.vy * DT;
        for (const p of stage.platforms) {
          if (drop.x >= p.x && drop.x <= p.x + p.w && prevY + 14 <= p.y && drop.y + 14 >= p.y) {
            drop.y = p.y - 14;
            drop.vy = 0;
            drop.grounded = true;
            break;
          }
        }
      }
    }

    // Update fighters
    for (const f of state.fighters) {
      stepFighter(f, state, stage, false);
    }

    // Special Beams / Orbs / Shockwaves
    stepSpecials(state);

    // Thrown weapon projectiles
    for (let i = state.thrownWeapons.length - 1; i >= 0; i--) {
      const tw = state.thrownWeapons[i];
      tw.life -= DT;
      tw.vy += 420 * DT;
      tw.x += tw.vx * DT;
      tw.y += tw.vy * DT;
      tw.rot += 14 * DT;

      let removed = tw.life <= 0 || tw.y > (stage.bounds || WORLD_BOUNDS).bottom;
      if (!removed) {
        for (const f of state.fighters) {
          if (f.id === tw.ownerId || f.invulnTimer > 0 || f.respawnTimer > 0 || f.eliminated) continue;
          if (Math.abs(tw.x - f.x) < 28 && Math.abs(tw.y - f.y) < 34) {
            const owner = state.fighters.find((o) => o.id === tw.ownerId);
            if (owner) {
              applyHit(
                state,
                owner,
                f,
                { damage: 12, baseKB: 230, kbScale: 1.5, angle: -38, heavy: false },
                "throw",
                tw.vx >= 0 ? 1 : -1
              );
            }
            removed = true;
            break;
          }
        }
      }
      if (removed) state.thrownWeapons.splice(i, 1);
    }

    const alive = state.fighters.filter((f) => !f.eliminated);
    if (state.fighters.length > 1 && alive.length <= 1) {
      state.matchOver = true;
      state.winnerId = alive.length === 1 ? alive[0].id : null;
      state.events.push({ type: "matchOver", winnerId: state.winnerId });
    }

    return state;
  }

  function compactSnapshot(state, pendingEvents, acksObj) {
    return {
      type: "snapshot",
      tick: state.tick,
      serverTime: Date.now(),
      acks: acksObj || {},
      stageId: state.stageId,
      countdown: Number(state.countdown.toFixed(2)),
      matchOver: state.matchOver,
      winnerId: state.winnerId,
      fighters: state.fighters.map((f) => ({
        id: f.id,
        slot: f.slot,
        name: f.name,
        legendId: f.legendId,
        isBot: f.isBot,
        x: Math.round(f.x * 10) / 10,
        y: Math.round(f.y * 10) / 10,
        vx: Math.round(f.vx),
        vy: Math.round(f.vy),
        facing: f.facing,
        grounded: f.grounded,
        wallDir: f.wallDir,
        jumpsLeft: f.jumpsLeft,
        hasRecovery: f.hasRecovery,
        damage: f.damage,
        stocks: f.stocks,
        kos: f.kos,
        deaths: f.deaths,
        damageDealt: f.damageDealt,
        lifeDamageDealt: Math.round(f.lifeDamageDealt || 0),
        specialUsedThisLife: Boolean(f.specialUsedThisLife),
        comboCount: f.comboCount,
        maxCombo: f.maxCombo,
        weapon: f.weapon,
        invulnTimer: Number(f.invulnTimer.toFixed(2)),
        respawnTimer: Number(f.respawnTimer.toFixed(2)),
        hitstunTimer: Number(f.hitstunTimer.toFixed(2)),
        dodgeTimer: Number(f.dodgeTimer.toFixed(2)),
        dodgeCooldown: Number(f.dodgeCooldown.toFixed(2)),
        specialCooldown: Number((f.specialCooldown || 0).toFixed(2)),
        flashTimer: Number(f.flashTimer.toFixed(2)),
        eliminated: f.eliminated,
        attack: f.attack
          ? {
              moveName: f.attack.moveName,
              elapsed: Number(f.attack.elapsed.toFixed(3)),
            }
          : null,
      })),
      weaponDrops: state.weaponDrops.map((d) => ({
        id: d.id,
        x: Math.round(d.x),
        y: Math.round(d.y),
        weapon: d.weapon,
        grounded: d.grounded,
      })),
      thrownWeapons: state.thrownWeapons.map((t) => ({
        id: t.id,
        x: Math.round(t.x),
        y: Math.round(t.y),
        weapon: t.weapon,
        rot: Number(t.rot.toFixed(2)),
      })),
      specials: (state.specials || []).map((s) => ({
        id: s.id,
        ownerId: s.ownerId,
        legendId: s.legendId,
        kind: s.kind,
        x: Math.round(s.x),
        y: Math.round(s.y),
        dir: s.dir,
        range: Math.round(s.range),
        thickness: Math.round(s.thickness),
        life: Number(s.life.toFixed(2)),
        maxLife: Number(s.maxLife.toFixed(2)),
        color: s.color,
        coreColor: s.coreColor,
      })),
      events: pendingEvents || [],
    };
  }

  return {
    TICK_RATE,
    DT,
    WORLD_BOUNDS,
    LEGENDS,
    STAGES,
    WEAPON_TYPES,
    WEAPONS,
    SPECIAL_MOVES,
    canUseSpecial,
    getMoveDef,
    emptyInput,
    createGameState,
    stepFighterPrediction,
    stepGame,
    compactSnapshot,
  };
});
