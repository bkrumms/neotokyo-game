'use strict';

/**
 * NeoTokyo: Depth Protocol — Fate (WildTangent)-style loot dungeon crawler
 * Town hub ↔ infinite Rift floors, gear power/speed/accuracy, stat requirements.
 */

var CONFIG = {
  CANVAS_W: 960,
  CANVAS_H: 540,
  TILE: 48,
  PLAYER_FRAME: 48,

  // 3D view: how many logic pixels make one world unit (one tile = 2 units)
  PX_PER_UNIT: 24,

  // Base movement / body
  PLAYER_SPEED: 155,
  SPRINT_MULTIPLIER: 1.6,
  PLAYER_RADIUS: 14,
  PLAYER_IFRAMES: 0.45,

  // Starting stats (Fate-like: invest to wear better gear)
  START_STR: 10,
  START_DEX: 10,
  START_VIT: 10,
  START_MAG: 8,
  START_LCK: 5,

  // Derived from stats
  HP_PER_VIT: 8,
  HP_BASE: 40,
  ATK_PER_STR: 1.2,
  DEF_PER_VIT: 0.6,
  ACC_PER_DEX: 1.5, // added to weapon accuracy
  DODGE_PER_DEX: 0.4,
  CRIT_PER_LCK: 0.35,
  MAG_PER_MAG: 1.1,

  XP_BASE: 30,
  XP_GROWTH: 1.28,
  STAT_POINTS_PER_LEVEL: 3,

  // Unarmed fallback
  FIST_POWER: 6,
  FIST_SPEED: 1.35, // attacks per second
  FIST_ACCURACY: 85,
  FIST_RANGE: 36,
  FIST_ARC: Math.PI * 0.7,

  // Fractions of a weapon cycle shared by melee contact, pose and trail.
  MELEE_START: 0.30,
  MELEE_END: 0.62,
  // One base can cover different grips (e.g. Energy Sword and Charge Blade).
  // Use the equipped art so the attack clock and even a fallback mesh agree.
  SWORD_STYLES: {
    'weapon/5-0': 'sword', 'weapon/9-0': 'katana', 'weapon/16-0': 'light',
    'weapon/20-0': 'master', 'weapon/21': 'fork', 'weapon/25-0': 'hook',
  },

  // Prana (mana) + the Prana Burst spell
  MANA_BASE: 24,
  MANA_PER_MAG: 3,
  MANA_REGEN: 2.5, // per second
  SPELL_COST: 20,
  SPELL_RADIUS: 118,
  SPELL_COOLDOWN: 0.9,

  // Ranged (guns use DEX; still weapon-driven)
  DEFAULT_PROJ_SPEED: 380,
  DEFAULT_PROJ_LIFE: 0.9,
  DEFAULT_PROJ_RADIUS: 5,

  // Map
  MAP_COLS: 40,
  MAP_ROWS: 28,
  ROOM_MIN: 5,
  ROOM_MAX: 9,
  CAM_LERP: 0.14,

  // Economy
  // Ascending effect counts drive both the background and the Lore Master's base fee.
  EFFECT_BANDS: [
    { min: 1,  name: 'Green',  color: '#188452', fee: 100 },
    { min: 4,  name: 'Blue',   color: '#246aca', fee: 200 },
    { min: 7,  name: 'Purple', color: '#9143cf', fee: 600 },
    { min: 10, name: 'Yellow', color: '#edc632', fee: 2000 },
  ],
  IDENTIFY_RATES: { Common: 1, Rare: 2, Epic: 3, Legendary: 5 },
  // Add this share of the original gear quote per level above 1.
  GEAR_PRICE_PER_LEVEL: 0.20,
  // WhiteCoco quotes against the unmodified equipment value, in whole Bytes.
  GAMBLE: { minFactor: 3, maxFactor: 5, budgetLimit: 200 },
  RECALL_COST: 25, // buy town portal scroll in town / find in dungeon

  // Each Citizen traces one breach. Ordinary Gatekeepers still guard every fifth floor.
  TRACE_DEPTH: 30,
  BREACH_FLOORS: 9,
  MERCHANT_CHANCE: 0.25, // Per ordinary floor, independent of loot rolls

  SAVE_KEY: 'nt_fate_rift_v1',
  // Grid storage (cells)
  BAG_COLS: 10,
  BAG_ROWS: 6,
  STASH_COLS: 10,
  STASH_ROWS: 8,
  STASH_PAGES: 3,
};

var FLAGS = { DEBUG: false };

var BIOMES = [
  { id: 'alley', name: 'Outer Alleycode', minD: 1, maxD: 5, floorA: '#1a2330', floorB: '#151c28', wall: '#2a3a4e', accent: '#00e6e6', void: '#05060a' },
  { id: 'speakeasy', name: 'Speakeasy Underbelly', minD: 6, maxD: 12, floorA: '#1c1828', floorB: '#14101c', wall: '#3e2a4e', accent: '#b5689c', void: '#08050c' },
  { id: 'vault', name: 'Cryopod Vaults', minD: 13, maxD: 19, floorA: '#102028', floorB: '#0c181e', wall: '#2a4858', accent: '#91b4db', void: '#040810' },
  { id: 'core', name: 'Core Rift', minD: 20, maxD: 9999, floorA: '#201018', floorB: '#160c12', wall: '#5a2840', accent: '#c93d2e', void: '#0a0408' },
];

var ENEMY_DEFS = {
  data_mite: {
    name: 'Data Mite', hp: 28, damage: 7, speed: 78, radius: 11,
    xp: 12, bytes: 3, color: '#00ff41', eye: '#c93d2e', aggro: 230, weight: 12,
  },
  pixel_wraith: {
    name: 'Pixel Wraith', hp: 24, damage: 11, speed: 100, radius: 12,
    xp: 18, bytes: 5, color: '#7866e4', eye: '#e0dbe7', aggro: 270, weight: 7, phase: true,
  },
  static_crawler: {
    name: 'Static Crawler', hp: 44, damage: 9, speed: 52, radius: 14,
    xp: 22, bytes: 6, color: '#9ed5e5', eye: '#00e6e6', aggro: 200, weight: 6, shoot: true,
  },
  relay_manta: {
    name:'Relay Manta', hp:40, damage:10, speed:78, radius:15,
    xp:24, bytes:7, color:'#38e9d3', eye:'#d7ed61', aggro:282, weight:4, shoot:true,
    tell:'Slip between its paired shots',
  },
  prism_widow: {
    name:'Prism Widow', hp:65, damage:13, speed:69, radius:17,
    xp:32, bytes:9, color:'#ec77ff', eye:'#ffe091', aggro:248, weight:4,
    tell:'Sidestep its pounce',
  },
  corrupted_sentinel: {
    name: 'Corrupted Sentinel', hp: 85, damage: 15, speed: 46, radius: 18,
    xp: 40, bytes: 12, color: '#86475e', eye: '#c93d2e', aggro: 290, weight: 2, elite: true,
  },
  gatekeeper_null: {
    name: 'Gatekeeper Null', hp: 500, damage: 20, speed: 50, radius: 28,
    xp: 250, bytes: 80, color: '#c93d2e', eye: '#00e6e6', aggro: 9999, boss: true,
  },
  uaec_probe: {
    name: 'UAEC Probe', hp: 36, damage: 10, speed: 70, radius: 13,
    xp: 20, bytes: 7, color: '#4482b6', eye: '#cfac6a', aggro: 250, weight: 5, shoot: true,
  },
  uaec_scout: {
    name:'UAEC Scout', hp:25, damage:7, speed:104, radius:12,
    xp:16, bytes:5, color:'#72fcb5', eye:'#71ffc5', aggro:275, weight:5, shoot:true,
    tell:'Alerts nearby patrols',
  },
  uaec_bulwark: {
    name:'UAEC Bulwark', hp:81, damage:17, speed:54, radius:19,
    xp:45, bytes:14, color:'#ffb53c', eye:'#ffc847', aggro:264, elite:true,
    tell:'Flank the shield or punish a missed swing',
  },
  uaec_marksman: {
    name:'UAEC Marksman', hp:42, damage:19, speed:56, radius:14,
    xp:35, bytes:11, color:'#ff4158', eye:'#ff5246', aggro:356, weight:3, shoot:true,
    tell:'Step out of the red sight line',
  },
  uaec_guard: {
    name: 'UAEC Vanguard', hp: 68, damage: 16, speed: 86, radius: 17,
    xp: 32, bytes: 10, color: '#ff9348', eye: '#ffc160', aggro: 292, elite: true,
  },
  uaec_commander: {
    name: 'UAEC Commander Voss', hp: 1100, damage: 26, speed: 61, radius: 27,
    xp: 600, bytes: 350, color: '#ff4738', eye: '#ffe794', aggro: 390, boss: true, shoot: true,
  },
};

function biomeForDepth(depth) {
  for (var i = 0; i < BIOMES.length; i++) {
    var b = BIOMES[i];
    if (depth >= b.minD && depth <= b.maxD) return b;
  }
  return BIOMES[BIOMES.length - 1];
}

function depthScale(depth) {
  return 1 + (depth - 1) * 0.12;
}

function xpToNext(level) {
  return Math.round(CONFIG.XP_BASE * Math.pow(CONFIG.XP_GROWTH, level - 1));
}

if (typeof window !== 'undefined') {
  window.CONFIG = CONFIG;
  window.FLAGS = FLAGS;
  window.BIOMES = BIOMES;
  window.ENEMY_DEFS = ENEMY_DEFS;
  window.biomeForDepth = biomeForDepth;
  window.depthScale = depthScale;
  window.xpToNext = xpToNext;
}
