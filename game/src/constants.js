/**
 * Bullethell — Core constants, leader definitions, 3-Stage Campaign metadata
 * (each stage 4x larger with escalating difficulty), and strict escape-gap invariants.
 */

export const ARENA_W = 1280;
export const ARENA_H = 720;
export const FIXED_DT = 1 / 60;

export const PLAYER_HITBOX_R = 11.5; // Honest fuselage/cockpit hitbox (23px diameter — hits to your body register reliably!)
export const PLAYER_GRAZE_R = 32;
export const PLAYER_MARGIN_X = 36;
export const PLAYER_MARGIN_Y = 36;

// Hard safety invariant: EVERY bullet curtain/ring/wall across ALL 3 stages MUST leave a continuous
// clear corridor at least MIN_ESCAPE_GAP_PX wide (>10x the player hitbox radius).
export const MIN_ESCAPE_GAP_PX = 56;
export const LASER_TELEGRAPH_SEC = 0.95;

export const MAX_POWER_LEVEL = 4;

export const LEADERS = {
  marx: {
    id: "marx",
    name: "KARL MARX",
    shipName: "DAS KAPITAL MK-II",
    accent: "#ef4444",
    glow: "#38f2ff",
    thrusterColor: "#38f2ff",
    thrusterCore: "#e0fcff",
    planeSpeed: 365,
    robotSpeed: 245,
    focusSpeed: 155,
    planeFireRate: 0.145,
    robotFireRate: 0.12,
    bombName: "SURPLUS VALUE OVERDRIVE",
    planeDesc: "Starts lean twin-pulse → upgrades to quad rotary plasma",
    robotDesc: "Concentrated heavy cyan piercing beams",
    planeJets: [[-44, -18], [-44, 18]],
    robotJets: [[-22, 46], [6, 46]],
  },
  lenin: {
    id: "lenin",
    name: "VLADIMIR LENIN",
    shipName: "ISKRA-17 MK-II",
    accent: "#f59e0b",
    glow: "#fbbf24",
    thrusterColor: "#fb923c",
    thrusterCore: "#fef3c7",
    planeSpeed: 430,
    robotSpeed: 290,
    focusSpeed: 185,
    planeFireRate: 0.125,
    robotFireRate: 0.135,
    bombName: "ALL POWER TO THE SOVIETS",
    planeDesc: "Starts single dart bolt → upgrades to rapid amber railgun",
    robotDesc: "Piercing orator railgun lance + flank bolts",
    planeJets: [[-46, -8], [-46, 8]],
    robotJets: [[-24, 42], [-4, 44], [-34, -14]],
  },
  mao: {
    id: "mao",
    name: "MAO ZEDONG",
    shipName: "LONG MARCH-49 MK-II",
    accent: "#22c55e",
    glow: "#34d399",
    thrusterColor: "#22ff99",
    thrusterCore: "#ecfdf5",
    planeSpeed: 390,
    robotSpeed: 265,
    focusSpeed: 165,
    planeFireRate: 0.15,
    robotFireRate: 0.13,
    bombName: "SUNBURST BARRAGE",
    planeDesc: "Starts narrow twin emerald → upgrades to 5-way fan",
    robotDesc: "Emerald beam carbine + homing golden sunburst funnels",
    planeJets: [[-44, -12], [-44, 12]],
    robotJets: [[-20, 44], [6, 44]],
  },
  rosa: {
    id: "rosa",
    name: "ROSA LUXEMBURG",
    shipName: "SPARTAKUS-19 MK-II",
    unlockable: true,
    accent: "#f43f5e",
    glow: "#fda4af",
    thrusterColor: "#fb7185",
    thrusterCore: "#fff1f2",
    planeSpeed: 420,
    robotSpeed: 285,
    focusSpeed: 180,
    planeFireRate: 0.13,
    robotFireRate: 0.12,
    bombName: "SPARTAKUS GENERAL STRIKE",
    planeDesc: "High-agility Sickle sweep + rapid rose-crescent fire",
    robotDesc: "Precision Hammer halberd strikes + propaganda boost",
    planeJets: [[-44, -10], [-44, 10]],
    robotJets: [[-22, 44], [6, 44]],
  },
  camus: {
    id: "camus",
    name: "ALBERT CAMUS",
    shipName: "SISYPHUS-42 MK-II",
    unlockable: true,
    accent: "#3b82f6",
    glow: "#fbbf24",
    thrusterColor: "#60a5fa",
    thrusterCore: "#fef3c7",
    planeSpeed: 395,
    robotSpeed: 270,
    focusSpeed: 168,
    planeFireRate: 0.135,
    robotFireRate: 0.125,
    bombName: "THE ABSURD REVOLT",
    planeDesc: "Balanced Mediterranean Sickle arcs + calm precision",
    robotDesc: "Heavy golden revolver Hammer blows + solar recoil",
    planeJets: [[-44, -14], [-44, 14]],
    robotJets: [[-22, 46], [8, 46]],
  },
  trotsky: {
    id: "trotsky",
    name: "LEON TROTSKY",
    shipName: "PERMANENT-40 MK-II",
    unlockable: true,
    accent: "#dc2626",
    glow: "#f87171",
    thrusterColor: "#ef4444",
    thrusterCore: "#fee2e2",
    planeSpeed: 405,
    robotSpeed: 275,
    focusSpeed: 172,
    planeFireRate: 0.135,
    robotFireRate: 0.125,
    bombName: "THE REVOLUTION BETRAYED",
    planeDesc: "Armoured-train Sickle volleys + red-star spread",
    robotDesc: "Heavy Red Army Hammer cannon + permanent barrage",
    planeJets: [[-44, -12], [-44, 12]],
    robotJets: [[-22, 46], [8, 46]],
  },
};

// Crimsonland-style dynamic weapon roster:
// SICKLE MODE (Plane) = wide spread / sweeping firepower
// HAMMER MODE (Mecha) = targeted, high-impact power blows
export const HAMMER_WEAPONS = {
  rail_lance: {
    id: "rail_lance",
    name: "RAIL LANCE",
    short: "PIERCING STRIKE",
    color: "#fbbf24",
    desc: "Targeted piercing electromagnetic power-lance",
  },
  forge_piledriver: {
    id: "forge_piledriver",
    name: "FORGE PILEDRIVER",
    short: "EXPLOSIVE BLOW",
    color: "#f97316",
    desc: "Massive plasma hammer slugs with shockwave splash",
  },
  dialectic_sniper: {
    id: "dialectic_sniper",
    name: "DIALECTIC SNIPER",
    short: "AUTO-LOCK BEAM",
    color: "#38f2ff",
    desc: "Targeted lock-on heavy strikes snapping onto toughest foes",
  },
};

export const SICKLE_WEAPONS = {
  crescent_fan: {
    id: "crescent_fan",
    name: "CRESCENT FAN",
    short: "WIDE SWEEP",
    color: "#38f2ff",
    desc: "Broad sweeping crescent blade spread across the lane",
  },
  scythe_wave: {
    id: "scythe_wave",
    name: "SCYTHE WAVE",
    short: "SINE CLEAVE",
    color: "#34d399",
    desc: "Undulating wide plasma scythes that slice enemy ribbons",
  },
  swarm_reaper: {
    id: "swarm_reaper",
    name: "SWARM REAPER",
    short: "HOMING SCYTHES",
    color: "#f43f5e",
    desc: "Sweeping spread + autonomous homing golden mini-scythes",
  },
};

// Crimsonland-style Perks with REAL Tradeoffs & countdown timers (apart from weapon swaps!)
/** Comrade tokens the player can hold (a run starts with 3; uniting costs 3). */
export const MAX_COMRADES = 4;

export const CRIMSON_PERKS = {
  heavy_anvil: {
    id: "heavy_anvil",
    name: "HEAVY ANVIL",
    buff: "+25% Hammer Power",
    penalty: "-10% Sickle Speed",
    duration: 22,
    color: "#f97316",
  },
  overclock_sickle: {
    id: "overclock_sickle",
    name: "OVERCLOCKED SICKLE",
    buff: "+22% Sickle Fire Rate",
    penalty: "+15% Mash Energy Cost",
    duration: 22,
    color: "#38f2ff",
  },
  magnet_collective: {
    id: "magnet_collective",
    name: "MAGNETIC COLLECTIVE",
    buff: "2.4x Pickup Magnet",
    penalty: "-8% Max Energy Bar",
    duration: 25,
    color: "#a78bfa",
  },
  autotarget_optics: {
    id: "autotarget_optics",
    name: "AUTOTARGET OPTICS",
    buff: "Homing Smart Shots",
    penalty: "-12% Base Shot Damage",
    duration: 20,
    color: "#34d399",
  },
  vanguard_armor: {
    id: "vanguard_armor",
    name: "VANGUARD ARMOR",
    buff: "+1 Life & Full Energy",
    penalty: "+15% Iron Curtain Drain",
    duration: 25,
    color: "#fb7185",
  },
  aegis_surge: {
    id: "aegis_surge",
    name: "AEGIS SURGE",
    buff: "6s Invincibility Surge",
    penalty: "Resets Score Chain",
    duration: 6,
    color: "#fde047",
  },
};

export const STAGES = {
  1: {
    index: 1,
    code: "STAGE 01",
    title: "ORBITAL EXPROPRIATION",
    difficultyLabel: "★☆☆ NORMAL",
    duration: 245, // ~4x bigger than v3's 68.5s!
    speedMul: 1.0,
    rateMul: 1.0,
    hpMul: 1.0,
    enemyCountMul: 1.0,
    zoneTimes: [0, 82, 178],
    zoneNames: ["ZONE 1: ORBIT", "ZONE 2: WALL ST.", "ZONE 3: BANK VAULT"],
    zoneBgs: ["bg_orbit", "bg_skyline", "bg_vault"],
    introScene: "s1_launch",
    bossScene: "s1_boss_intro",
    victoryScene: "s1_victory",
    mid1Name: "THE COMPANY TILL",
    mid2Name: "THE INVISIBLE HAND",
    bossName: "MONOPOLY BARON",
  },
  2: {
    index: 2,
    code: "STAGE 02",
    title: "OFFSHORE TAX FORTRESS",
    difficultyLabel: "★★☆ HARD",
    duration: 256,
    speedMul: 1.13,
    rateMul: 1.14,
    hpMul: 1.24,
    enemyCountMul: 1.2,
    zoneTimes: [0, 86, 186],
    zoneNames: ["ZONE 1: OFFSHORE SEA", "ZONE 2: SERVER CITADEL", "ZONE 3: QUANTUM CORE"],
    zoneBgs: ["bg_s2_ocean", "bg_s2_fortress", "bg_vault"],
    introScene: "s2_intro",
    bossScene: "s2_boss_intro",
    victoryScene: null,
    mid1Name: "SHELL-CO MEGA-YACHT",
    mid2Name: "CRYPTO-MINING MONOLITH",
    bossName: "ALGORITHMIC HYDRA",
  },
  3: {
    index: 3,
    code: "STAGE 03",
    title: "THE GOLDEN RESERVE LEVIATHAN",
    difficultyLabel: "★★★ EXTREME",
    duration: 268,
    speedMul: 1.22,
    rateMul: 1.24,
    hpMul: 1.42,
    enemyCountMul: 1.4,
    zoneTimes: [0, 92, 196],
    zoneNames: ["ZONE 1: STRATOSPHERE", "ZONE 2: BULLION FLEET", "ZONE 3: GOLDEN SANCTUM"],
    zoneBgs: ["bg_s3_stratosphere", "bg_s3_fleet", "bg_s3_throne"],
    introScene: "s3_intro",
    bossScene: "s3_boss_intro",
    victoryScene: null, // Leads straight into the Chapter 4 Counter-Revolution twist!
    mid1Name: "CREDIT-RATING SPHINX",
    mid2Name: "BULLION SERAPH-GUARD",
    bossName: "RESERVE LEVIATHAN",
  },
  4: {
    index: 4,
    code: "STAGE 04",
    title: "THE COUNTER-REVOLUTION",
    difficultyLabel: "★★★★ TRUE FINAL",
    duration: 278,
    speedMul: 1.30,
    rateMul: 1.30,
    hpMul: 1.56,
    enemyCountMul: 1.55,
    zoneTimes: [0, 96, 204],
    zoneNames: ["ZONE 1: RED SQUARE MALL", "ZONE 2: FRANCHISE BLVD", "ZONE 3: PRIVATIZATION DOME"],
    counterZoneNames: ["ZONE 1: GARDEN VALLEY", "ZONE 2: RED RAMPARTS", "ZONE 3: PALACE OF LABOUR"],
    zoneBgs: ["bg_s4_plaza", "bg_s4_plaza", "bg_s4_palace"],
    introScene: "s4_intro",
    bossScene: "s4_boss_intro",
    victoryScene: "outro_story",
    mid1Name: "VOUCHER SHREDDER",
    mid2Name: "RED-ROOF FRANCHISE CRUISER",
    bossName: "THE GRAND REFORMIST",
  },
};

export const STAGE1_ZONES = STAGES[1].zoneNames;

/** Intermediate (mid-boss) global base health multiplier (+30% across all difficulties). */
export const MIDBOSS_HP_MUL = 1.3;

export const DIFFICULTY_ORDER = ["easy", "medium", "hard"];

export const DIFFICULTIES = {
  easy: {
    id: "easy",
    label: "Easy",
    badge: "EASY",
    summary: "Baseline balance",
    enemyHpMul: 1.0,
    playerShotSpeedMul: 1.0,
    enemyShotSpeedMul: 1.0,
  },
  medium: {
    id: "medium",
    label: "Medium",
    badge: "MEDIUM",
    summary: "-15% your shots · +15% enemy shots",
    enemyHpMul: 1.0,
    playerShotSpeedMul: 0.85,
    enemyShotSpeedMul: 1.15,
  },
  hard: {
    id: "hard",
    label: "Hard",
    badge: "HARD",
    summary: "1.5x enemy HP · +30% enemy shots · -15% your shots",
    enemyHpMul: 1.5,
    playerShotSpeedMul: 0.85,
    enemyShotSpeedMul: 1.3,
  },
};
