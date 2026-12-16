/* ============================================================
 * 裂廊 3D · 白盒原型
 * Three.js 竖屏 3D 闸门射击 + 肉鸽 + 局外成长
 * 数值全部来自 js/data.js（window.KD）
 * ============================================================ */
import * as THREE from '../vendor/three.module.js';

const KD = window.KD;
const W = () => window.innerWidth, H = () => window.innerHeight;
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const $ = id => document.getElementById(id);
const now = () => performance.now();

function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
function deepMerge(base, over) {
  if (Array.isArray(base)) return Array.isArray(over) ? over.slice() : base.slice();
  if (base && typeof base === 'object') {
    const out = {};
    new Set([...Object.keys(base), ...Object.keys(over || {})]).forEach(k => {
      if (over && k in over && over[k] !== undefined) out[k] = (base[k] && typeof base[k] === 'object') ? deepMerge(base[k], over[k]) : over[k];
      else out[k] = base[k];
    });
    return out;
  }
  return over === undefined ? base : over;
}

const DEFAULT = deepClone(KD);
const KEY_OV = 'rift3d_overrides_v1';
const KEY_META = 'rift3d_meta_v1';
let OVER = {};
try { OVER = JSON.parse(localStorage.getItem(KEY_OV) || '{}') || {}; } catch (e) {}
let cfg = deepMerge(deepClone(DEFAULT), OVER);
cfg.tune = Object.assign({}, cfg.tuneDefaults, cfg.tune || {});

/* ---------------- 局外存档 ---------------- */
let META = { ember: 0, teeth: 0, levels: {}, runs: 0, bestZone: 0, bestKills: 0 };
try { META = Object.assign(META, JSON.parse(localStorage.getItem(KEY_META) || '{}')); } catch (e) {}
META.levels = META.levels || {};
const saveMeta = () => { try { localStorage.setItem(KEY_META, JSON.stringify(META)); } catch (e) {} };

/* ---------------- Three 初始化 ---------------- */
const canvas = $('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  const el = document.getElementById('boot');
  if (el) { el.style.display = 'flex'; el.textContent = '需要支持 WebGL2 的浏览器'; }
  throw e;
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); });
renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
renderer.setClearColor(0x05070d, 1);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x05070d, 42, 150);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 240);
camera.position.set(0, 7.6, 23);
camera.lookAt(0, 1.6, -8);

function resize() {
  const w = W(), h = H();
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 竖屏收窄视野，保证走廊两侧可见
  camera.fov = w / h < 0.75 ? 62 : 55;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
$('boot').style.display = 'none';

/* ---------------- 场景搭建 ---------------- */
const ZONE_LEN = 240;
const CORRIDOR_HALF = 6.2;
const LANES = 6;

(function buildWorld() {
  scene.add(new THREE.HemisphereLight(0x5b7ec0, 0x0a0f18, 1.0));
  const dir = new THREE.DirectionalLight(0xcfe3ff, 1.3);
  dir.position.set(6, 20, 12); scene.add(dir);
  const p1 = new THREE.PointLight(0x67e8ff, 18, 45, 2); p1.position.set(0, 5, 8); scene.add(p1);
  const p2 = new THREE.PointLight(0x7a5cff, 14, 60, 2); p2.position.set(0, 5, -30); scene.add(p2);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a1322, roughness: 0.95, metalness: 0.1 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, ZONE_LEN), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -ZONE_LEN / 2 + 10); scene.add(floor);

  const grid = new THREE.GridHelper(ZONE_LEN, ZONE_LEN / 2, 0x1d3a5c, 0x122338);
  grid.position.set(0, 0.02, -ZONE_LEN / 2 + 10); scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0d1726, roughness: 0.9, metalness: 0.15 });
  [-1, 1].forEach(s => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8, ZONE_LEN), wallMat);
    wall.position.set(s * 7.2, 4, -ZONE_LEN / 2 + 10); scene.add(wall);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, ZONE_LEN),
      new THREE.MeshBasicMaterial({ color: s < 0 ? 0x2f7bff : 0x7a5cff }));
    strip.position.set(s * 6.78, 3.4, -ZONE_LEN / 2 + 10); scene.add(strip);
  });

  // 间隔拱门，提供纵深感
  const archMat = new THREE.MeshStandardMaterial({ color: 0x14243c, roughness: 0.8, metalness: 0.25 });
  const archGlow = new THREE.MeshBasicMaterial({ color: 0x2f7bff });
  for (let z = 4; z > -ZONE_LEN + 10; z -= 16) {
    [-1, 1].forEach(s => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.4, 0.5), archMat);
      pillar.position.set(s * (CORRIDOR_HALF + 0.35), 3.2, z); scene.add(pillar);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(CORRIDOR_HALF * 2 + 0.9, 0.4, 0.5), archMat);
    beam.position.set(0, 6.4, z); scene.add(beam);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(CORRIDOR_HALF * 2 - 0.6, 0.07, 0.12), archGlow);
    glow.position.set(0, 6.16, z); scene.add(glow);
  }
})();

/* ---------------- 玩家 ---------------- */
const playerGroup = new THREE.Group();
(function buildPlayer() {
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x67e8ff, emissive: 0x1d6f8f, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.4 }));
  body.position.y = 0.95; playerGroup.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xe9fbff, emissive: 0x2a7f9f, emissiveIntensity: 0.5 }));
  head.position.y = 1.95; playerGroup.add(head);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xdff2ff, emissive: 0x2f7bff, emissiveIntensity: 0.4, metalness: 0.7, roughness: 0.3 }));
  gun.position.set(0.42, 1.25, -0.95); playerGroup.add(gun);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x67e8ff, transparent: true, opacity: 0.55 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; playerGroup.add(ring);
  playerGroup.position.set(0, 0, cfg.player.z);
  scene.add(playerGroup);
})();

/* ---------------- 武器/子弹/特效池 ---------------- */
const bulletGeo = new THREE.BoxGeometry(0.22, 0.22, 1.1);
const bulletMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff });
const holyBulletMat = new THREE.MeshBasicMaterial({ color: 0xffe6a8 });
const projGeo = new THREE.SphereGeometry(0.36, 8, 8);
const projMat = new THREE.MeshBasicMaterial({ color: 0xff9f6b });
const bossProjMat = new THREE.MeshBasicMaterial({ color: 0xff7bd0 });
const partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

/* ---------------- 状态 ---------------- */
const G = {
  state: 'title',          // title | run | dead
  overlayOpen: false,
  time: 0, frame: 0, errors: [],
  zone: 0, zoneTime: 0, zoneLimit: 0,
  boss: null, bossSpawned: false,
  enemies: [], bullets: [], projectiles: [], gates: [], parts: [], texts: [],
  bulletsFired: 0, kills: 0, gold: 0, goldEarned: 0, dice: 0, scrolls: 0,
  mods: { meta: [], gate: [], items: [], carried: [], stage: [] },
  stageRunes: [], carriedRunes: [], banned: [],
  player: { x: 0, hp: 500, iframes: 0, fireTimer: 0, regenTimer: 0, invuln: 0 },
  targetX: 0, dragging: false,
  stats: null, agg: null,
  gateTimer: 0, gateCount: 0, activeGate: null,
  holyCd: 0, holyBuff: 0, blood: 0,
  endless: false, cycle: 0,
  runTime: 0, bossesKilled: 0, seenZones: 0,
  deathStats: null,
  shopStock: [],
  tunerOpen: false,
  mode: 'normal',
  shake: 0, flash: 0
};
window.__GAME__ = G;

/* ---------------- 属性聚合 ---------------- */
const ACC_NUM = ['dmgFlat','dmgPct','frPct','armor','armorPct','regen','hpFlat','movePct','weight','pierce','burst','side',
  'frontDmg','silverDmg','silverPierce','healOnKill','echoPct','burnDmg','poisonDmg','scarDmg','holyDmg','holyCd',
  'holyBuffFr','holyBuffDur','holyBashDmg','holyCleanseDmg','holyLaserDmg','dice','dmgPerGold','goldPct','enemyHpPct',
  'shadow','damocles','frOsc','frOscPeriod','bulletSpeedPct','revive','burnTicks','poisonTicks','goldGrow','holyDurPct',
  'lowHpDmg','lowHpArmor','scarHits','silverEvery','burnInterval','poisonInterval','holyBashRadius','holyCleanseRadius',
  'echoDelay','startGold','ban','startRune','unlockDescent'];
const ACC_MULT = ['holyCdMult'];
const ACC_BOOL = ['aura','portal','weightIgnoresMove','dotImmune','ccImmune','gemDouble','execute'];
const ACC_MAX = ['pierce','burst','side'];

function recompute() {
  const b = cfg.player;
  const agg = { holyCdMult: 1 };
  ACC_NUM.forEach(k => agg[k] = 0); ACC_MULT.forEach(k => agg[k] = 1); ACC_BOOL.forEach(k => agg[k] = false);
  const apply = fx => {
    if (!fx) return;
    for (const k in fx) {
      const v = fx[k];
      if (typeof v === 'number') {
        if (ACC_MULT.indexOf(k) >= 0) agg[k] *= v;
        else if (ACC_MAX.indexOf(k) >= 0) agg[k] = Math.max(agg[k], v);
        else if (ACC_NUM.indexOf(k) >= 0 || !(k in agg)) agg[k] = (agg[k] || 0) + v;
      } else if (typeof v === 'boolean') agg[k] = agg[k] || v;
    }
  };
  ['meta','gate','items','carried','stage'].forEach(m => G.mods[m].forEach(md => apply(md.fx)));
  const teethHp = META.teeth * cfg.metaProg.teethHp;
  const hpMax = Math.max(50, b.hp + agg.hpFlat + teethHp);
  let armor = (b.armor + agg.armor) * (1 + agg.armorPct);
  const weight = agg.weight;
  const wPen = weight >= 0 ? Math.min(0.45, weight * 0.006) : Math.max(-0.2, weight * 0.006);
  const movePen = agg.weightIgnoresMove ? 1 : (weight >= 0 ? (1 - Math.min(0.4, weight * 0.004)) : 1);
  let dmg = (b.dmg + agg.dmgFlat + (agg.dmgPerGold > 0 ? Math.floor(G.goldEarned / agg.dmgPerGold) : 0)) * (1 + agg.dmgPct);
  let fr = b.fr * (1 + agg.frPct) * (1 - wPen);
  if (G.blood > 0) fr *= 1 + agg.bloodFr;
  if (G.holyBuff > 0) fr *= 1 + agg.holyBuffFr;
  if (agg.frOsc > 0) {
    const p = agg.frOscPeriod || 4;
    fr *= 1 + agg.frOsc * Math.sin((G.time / p) * Math.PI * 2) * 0.5;
  }
  if (G.player.hp > 0 && G.player.hp / hpMax < 0.3) { dmg *= 1 + agg.lowHpDmg; armor += agg.lowHpArmor; }
  G.agg = agg;
  G.stats = {
    hpMax, armor, regen: b.regen + agg.regen, dmg, fr,
    move: b.moveSpeed * (1 + agg.movePct) * movePen,
    pierce: agg.pierce, burst: agg.burst, side: agg.side, frontDmg: agg.frontDmg,
    silverEvery: agg.silverEvery, silverDmg: agg.silverDmg, silverPierce: agg.silverPierce,
    healOnKill: agg.healOnKill, echoPct: agg.echoPct, echoDelay: agg.echoDelay * (agg.echoDelayMult || 1),
    burnDmg: agg.burnDmg, burnTicks: agg.burnTicks, burnInterval: agg.burnInterval,
    poisonDmg: agg.poisonDmg, poisonTicks: agg.poisonTicks, poisonInterval: agg.poisonInterval,
    scarDmg: agg.scarDmg, scarHits: agg.scarHits,
    holy: { dmg: agg.holyDmg, cd: agg.holyCd, buffFr: agg.holyBuffFr, buffDur: agg.holyBuffDur,
      bash: agg.holyBashDmg, bashR: agg.holyBashRadius, cleanse: agg.holyCleanseDmg, cleanseR: agg.holyCleanseRadius,
      laser: agg.holyLaserDmg },
    holyCdMult: agg.holyCdMult,
    aura: agg.aura, portal: agg.portal, shadow: agg.shadow, damocles: agg.damocles,
    bulletSpeedPct: agg.bulletSpeedPct, revive: agg.revive, gemDouble: agg.gemDouble, dotImmune: agg.dotImmune,
    enemyHpPct: agg.enemyHpPct, goldPct: agg.goldPct, weight
  };
  if (G.player.hp > hpMax) G.player.hp = hpMax;
}

/* ---------------- 运行流程 ---------------- */
function startRun(mode) {
  G.state = 'run';
  G.mode = mode || 'normal';
  G.endless = false; G.cycle = 0;
  G.zone = 0; G.zoneTime = 0; G.gateTimer = 0; G.gateCount = 0;
  G.kills = 0; G.gold = 0; G.goldEarned = 0; G.scrolls = 0; G.bossesKilled = 0;
  G.enemies.forEach(e => removeEnemy(e)); G.enemies = [];
  G.bullets.forEach(b => { b.mesh.visible = false; }); G.bullets = [];
  G.projectiles.forEach(p => { p.mesh.visible = false; }); G.projectiles = [];
  if (G.activeGate) removeGate(G.activeGate);
  G.activeGate = null;
  G.parts.forEach(p => scene.remove(p.mesh)); G.parts = [];
  G.mods = { meta: [], gate: [], items: [], carried: [], stage: [] };
  G.stageRunes = []; G.carriedRunes = [];
  G.banned = [];
  G.player = { x: 0, hp: 1, iframes: 0, fireTimer: 0, regenTimer: 0, invuln: 0 };
  G.player.hp = cfg.player.hp;
  G.holyCd = 0; G.holyBuff = 0; G.blood = 0;
  G.boss = null; G.bossSpawned = false;
  G.runTime = 0; G.seenZones = 0;
  G.dragging = false; G.targetX = 0;

  // 局外：已购升级
  cfg.metaProg.upgrades.forEach(u => {
    const lv = META.levels[u.id] || 0;
    for (let i = 0; i < lv; i++) G.mods.meta.push({ fx: u.fx, name: u.name });
  });
  recompute();
  G.dice = cfg.gate.diceStart + (G.agg.dice || 0);
  G.gold = G.agg.startGold || 0;
  // Ban 符文
  const banN = G.agg.ban || 0;
  if (banN > 0) {
    const pool = cfg.runes.slice();
    for (let i = 0; i < banN && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      G.banned.push(pool[idx].id); pool.splice(idx, 1);
    }
  }
  // 起手符文
  const sr = G.agg.startRune || 0;
  for (let i = 0; i < sr; i++) {
    const pool = cfg.runes.filter(r => G.banned.indexOf(r.id) < 0);
    if (pool.length) {
      const r = pick(pool);
      G.mods.carried.push({ id: r.id, name: r.name, fx: r.fx, desc: r.desc });
      G.carriedRunes.push(r.name);
    }
  }
  let startZone = 0;
  if (G.mode === 'descent') {
    startZone = 2;
    const pool2 = cfg.runes.filter(r => G.banned.indexOf(r.id) < 0);
    if (pool2.length) {
      const r = pick(pool2);
      G.mods.carried.push({ id: r.id, name: r.name, fx: r.fx, desc: r.desc });
      G.carriedRunes.push(r.name);
    }
  }
  G.settled = false;
  recompute();
  G.player.hp = G.stats.hpMax;
  setZone(startZone);
  hideOverlay();
}

function setZone(i) {
  G.zone = i; G.seenZones = Math.max(G.seenZones, i + 1);
  const z = cfg.zones[i];
  G.zoneLimit = z.duration * cfg.tune.durationMult;
  G.zoneTime = 0; G.spawnTimer = 0.6; G.gateTimer = 0;
  G.boss = null; G.bossSpawned = false;
  if (G.activeGate) { removeGate(G.activeGate); G.activeGate = null; }
  G.mods.stage = []; G.stageRunes = [];
  recompute();
  G.player.hp = Math.min(G.player.hp, G.stats.hpMax);
  updateHud(true);
}

function modeHpMul() { return G.mode === 'descent' ? 1.2 : 1; }
function modeGoldMul() { return G.mode === 'descent' ? 1.3 : 1; }
function zoneThreat() {
  const z = cfg.zones[G.zone];
  const cyc = G.endless ? Math.pow(cfg.endless.hpScale, G.cycle) : 1;
  return z.threat * cyc * cfg.tune.enemyHpMult * modeHpMul();
}

/* ---------------- 敌人 ---------------- */
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  octa: new THREE.OctahedronGeometry(0.7, 0),
  icosa: new THREE.IcosahedronGeometry(0.8, 0),
  cone: new THREE.ConeGeometry(0.6, 1.4, 8),
  sphere: new THREE.SphereGeometry(0.65, 10, 8)
};
const enemyMatCache = {};

function enemySize(type) {
  if (type.id === 'troll') return 2.2;
  if (type.id === 'shield') return 1.8;
  if (type.id === 'centaur') return 1.7;
  if (type.id === 'summoner') return 1.5;
  return 1.1;
}

function spawnEnemy(typeId, x, z) {
  const t = cfg.enemies.types.find(e => e.id === typeId);
  if (!t) return;
  const hpMax = cfg.enemies.baseHp * t.hpMult * zoneThreat() * (1 + (G.stats ? G.stats.enemyHpPct : 0));
  const size = enemySize(t);
  const mat = new THREE.MeshStandardMaterial({
    color: t.color, emissive: t.color, emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.2
  });
  const mesh = new THREE.Mesh(GEO[t.shape] || GEO.box, mat);
  mesh.scale.setScalar(size);
  mesh.position.set(x === undefined ? rnd(-4.6, 4.6) : x, size * 0.55, z === undefined ? -55 : z);
  scene.add(mesh);
  // HP bar
  const barBg = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
  const barFg = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.16), new THREE.MeshBasicMaterial({ color: 0xff5d6c }));
  barBg.position.y = size + 0.8; barFg.position.y = size + 0.8; barFg.position.z = 0.01;
  mesh.add(barBg); mesh.add(barFg);
  const e = {
    id: G.enemies.length + Math.random(), type: t, mesh, barFg, x: mesh.position.x, z: mesh.position.z,
    size, hp: hpMax, hpMax, speed: t.speed, gold: t.gold, goldGrow: t.goldGrow || 0,
    shield: t.shieldHits || 0, dots: [], hitCount: 0, revived: false, dead: false,
    rangedTimer: rnd(0.8, 1.6), summonTimer: rnd(1.5, 2.5), shootTimer: rnd(1.0, 2.0), flash: 0
  };
  G.enemies.push(e);
  return e;
}

function removeEnemy(e) {
  if (!e.mesh) return;
  scene.remove(e.mesh);
  e.mesh.traverse(o => { if (o.material) o.material.dispose(); });
  e.mesh = null; e.dead = true;
}

function enemyPos(e) { return e.mesh ? e.mesh.position : null; }

function killEnemy(e) {
  if (!e || e.dead) return;
  if (e === G.boss) { bossDie(); return; }
  if (e.type.id === 'reviver' && !e.revived) {
    e.revived = true; e.hp = e.hpMax * 0.5;
    if (e.mesh) e.mesh.scale.multiplyScalar(1.08);
    addToast(e.type.name + ' 复活!', '#ff9f6b');
    return;
  }
  e.dead = true; G.kills++;
  const p = enemyPos(e);
  let gold = e.gold * (1 + G.stats.goldPct) * cfg.tune.goldMult * modeGoldMul();
  G.gold += gold; G.goldEarned += gold;
  if (G.stats.healOnKill > 0) G.player.hp = Math.min(G.stats.hpMax, G.player.hp + G.stats.healOnKill);
  if (G.stats.bloodFr > 0 && p && dist2(p.x, p.z, G.player.x, cfg.player.z) < 10) G.blood = G.stats.bloodDur || 4;
  if (e.type.behavior === 'exploder' && p) {
    G.enemies.forEach(o => {
      if (o !== e && !o.dead && o.mesh && dist2(o.mesh.position.x, o.mesh.position.z, p.x, p.z) < (e.type.explRadius || 4)) damageEnemy(o, 9999, { noEcho: true });
    });
    if (dist2(G.player.x, cfg.player.z, p.x, p.z) < (e.type.explRadius || 4)) hurtPlayer(e.type.explDmg || 30, false);
  }
  if (e.type.dropGem && p) {
    for (let i = 0; i < (G.stats.gemDouble ? 2 : 1); i++) {
      const gem = pick(cfg.gems);
      G.mods.items.push({ fx: gem.fx, name: gem.name });
      if (gem.heal) G.player.hp = Math.min(G.stats.hpMax, G.player.hp + G.stats.hpMax * gem.heal);
      addToast('拾取 ' + gem.name, '#a8ff9f');
    }
    recompute();
  }
  if (e.goldGrow) G.eliteKills = (G.eliteKills || 0) + 1;
  burstParts(p ? p.x : 0, 1.2, p ? p.z : 0, e.type.color || 0x7fb4ff, 8);
  removeEnemy(e);
}

function damageEnemy(e, dmg, opts) {
  if (!e || e.dead) return;
  opts = opts || {};
  let d = dmg;
  if (e.shield > 0) { e.shield--; d = 1; }
  if (e === G.boss && G.stats.damocles > 0) d += G.stats.armor * G.stats.damocles * 0.3;
  if (!opts.noScar && G.stats.scarDmg > 0 && G.stats.scarHits > 0) {
    e.hitCount = (e.hitCount || 0) + 1;
    if (e.hitCount % G.stats.scarHits === 0) d += G.stats.scarDmg;
  }
  if (G.stats.frontDmg > 0 && Math.abs(e.x - G.player.x) < 1.1) d += G.stats.frontDmg;
  if (cfg.tune.onehit) d = e.hp;
  e.hp -= d; e.flash = 0.09;
  if (e.mesh && e.mesh.material && 'emissiveIntensity' in e.mesh.material) e.mesh.material.emissiveIntensity = 1.2;
  if (G.stats.echoPct > 0 && !opts.noEcho) G.echoes.push({ e, dmg: d * G.stats.echoPct, t: G.stats.echoDelay });
  if (G.stats.burnDmg > 0) e.dots.push({ dmg: G.stats.burnDmg, ticks: G.stats.burnTicks, interval: G.stats.burnInterval, t: 0, color: 'burn' });
  if (G.stats.poisonDmg > 0) e.dots.push({ dmg: G.stats.poisonDmg, ticks: G.stats.poisonTicks, interval: G.stats.poisonInterval, t: 0, color: 'poison' });
  if (e.hp <= 0) killEnemy(e);
}

/* ---------------- 子弹 ---------------- */
function fireBullet(x, z, dmg, pierce, opts) {
  opts = opts || {};
  let mesh = G.bullets.find(b => !b.active);
  if (!mesh) {
    if (G.bullets.length > 260) return;
    const m = new THREE.Mesh(bulletGeo, bulletMat);
    scene.add(m);
    mesh = { mesh: m, active: false };
    G.bullets.push(mesh);
  }
  mesh.active = true; mesh.mesh.visible = true;
  mesh.mesh.position.set(x, 1.35, z);
  mesh.mesh.scale.set(opts.width || 1, 1, 1);
  mesh.mesh.material = opts.holy ? holyBulletMat : bulletMat;
  mesh.dmg = dmg; mesh.pierce = pierce; mesh.hit = []; mesh.hitBoss = false; mesh.holy = !!opts.holy;
  mesh.prevZ = z; mesh.z = z;
  mesh.speed = 80 * (1 + (G.stats.bulletSpeedPct || 0));
}

function fire() {
  const s = G.stats;
  const z = cfg.player.z - 1.2;
  G.player.shotIndex = (G.player.shotIndex || 0) + 1;
  let dmg = s.dmg, pierce = s.pierce;
  let silver = false;
  if (s.silverEvery > 0 && G.player.shotIndex % s.silverEvery === 0) { dmg += s.silverDmg; pierce += s.silverPierce; silver = true; }
  const x = s.portal ? rnd(-5, 5) : G.player.x;
  fireBullet(x, z, dmg, pierce, { width: silver ? 2 : 1 });
  for (let i = 1; i <= s.burst; i++) fireBullet(x + rnd(-0.15, 0.15), z - i * 0.4, dmg, pierce, {});
  for (let i = 1; i <= s.side; i++) {
    const off = 0.9 + i * 0.5;
    fireBullet(clamp(G.player.x - off, -5.6, 5.6), z + 0.3, dmg * 0.5, Math.max(0, pierce - 1), {});
    fireBullet(clamp(G.player.x + off, -5.6, 5.6), z + 0.3, dmg * 0.5, Math.max(0, pierce - 1), {});
  }
  if (s.shadow > 0) fireBullet(-G.player.x, z, dmg * s.shadow, 0, {});
}

/* ---------------- 门（3D 实体二选一） ---------------- */
function makeGateLabel(name, desc, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(6,12,22,0.92)';
  g.strokeStyle = color; g.lineWidth = 6;
  g.beginPath(); g.roundRect(6, 6, 500, 148, 18); g.fill(); g.stroke();
  g.fillStyle = '#eaf6ff'; g.font = 'bold 54px "Noto Sans SC",sans-serif'; g.textAlign = 'center';
  g.fillText(name, 256, 70);
  g.fillStyle = '#9fb6d8'; g.font = '26px "Noto Sans SC",sans-serif';
  g.fillText(desc, 256, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function buildGateOptions(kind) {
  if (kind === 'stat') {
    const pool = cfg.gate.stats.slice().sort(() => Math.random() - 0.5);
    return [Object.assign({ kind: 'stat' }, pool[0]), Object.assign({ kind: 'stat' }, pool[1])];
  }
  const z = cfg.zones[G.zone];
  const pool = cfg.runes.filter(r => z.pool.indexOf(r.pool) >= 0 && G.banned.indexOf(r.id) < 0);
  const shuffled = pool.slice().sort(() => Math.random() - 0.5);
  return [Object.assign({ kind: 'rune' }, shuffled[0]), Object.assign({ kind: 'rune' }, shuffled[1])].filter(o => o && o.name);
}

function createGate(kind) {
  const group = new THREE.Group();
  const opts = buildGateOptions(kind);
  const colors = [0x2f7bff, 0xff5fa8];
  const panels = [];
  opts.forEach((o, i) => {
    const side = i === 0 ? -1 : 1;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 3.8),
      new THREE.MeshBasicMaterial({ color: colors[i], transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
    panel.position.set(side * 3.1, 2.0, 0); group.add(panel);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(5.7, 3.8)),
      new THREE.LineBasicMaterial({ color: colors[i], transparent: true, opacity: 0.9 }));
    edge.position.copy(panel.position); group.add(edge);
    const tex = makeGateLabel(o.name, o.desc, i === 0 ? '#67e8ff' : '#ff9fd0');
    const label = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.7),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
    label.position.set(side * 3.1, 4.9, 0.05); group.add(label);
    panels.push({ panel, edge, label, tex, opt: o, side });
  });
  group.position.set(0, 0, -cfg.gate.approach);
  scene.add(group);
  G.activeGate = { group, panels, kind, z: -cfg.gate.approach };
  $('rerollBtn').classList.remove('hidden');
  updateRerollBtn();
}

function updateRerollBtn() {
  const btn = $('rerollBtn');
  if (!G.activeGate) { btn.classList.add('hidden'); return; }
  btn.classList.remove('hidden');
  btn.textContent = '重随门 (骰 ' + G.dice + ')';
  btn.style.opacity = G.dice > 0 ? '1' : '.35';
}

function removeGate(g) {
  scene.remove(g.group);
  g.panels.forEach(p => { p.tex.dispose(); p.panel.material.dispose(); p.edge.material.dispose(); p.label.material.dispose(); });
  G.activeGate = null;
  $('rerollBtn').classList.add('hidden');
}

function rerollGate() {
  if (!G.activeGate) return;
  if (G.dice <= 0) { addToast('骰子不足', '#ff8f8f'); return; }
  G.dice--;
  const g = G.activeGate;
  const opts = buildGateOptions(g.kind);
  g.panels.forEach((p, i) => {
    const o = opts[i];
    p.opt = o;
    p.tex.dispose();
    p.tex = makeGateLabel(o.name, o.desc, i === 0 ? '#67e8ff' : '#ff9fd0');
    p.label.material.map = p.tex;
    p.label.material.needsUpdate = true;
  });
  addToast('已重随', '#9fd0ff');
  updateRerollBtn();
}

function applyGateOption(opt) {
  if (!opt) return;
  if (opt.kind === 'stat') G.mods.gate.push({ fx: opt.fx, name: opt.name });
  else {
    const r = { id: opt.id, name: opt.name, fx: opt.fx, desc: opt.desc };
    G.mods.stage.push(r); G.stageRunes.push(r);
  }
  recompute();
  addToast((opt.kind === 'rune' ? '获得符文 · ' : '强化 · ') + opt.name, opt.kind === 'rune' ? '#9fd0ff' : '#ffd36b');
}

/* ---------------- 特效 ---------------- */
function burstParts(x, y, z, color, n) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.set(x, y, z); scene.add(m);
    G.parts.push({ mesh: m, vx: rnd(-4, 4), vy: rnd(1, 6), vz: rnd(-4, 4), life: rnd(0.3, 0.6), max: 0.6 });
  }
  if (G.parts.length > 120) {
    const extra = G.parts.splice(0, G.parts.length - 120);
    extra.forEach(p => scene.remove(p.mesh));
  }
}

let toastTimer = 0;
function addToast(text, color) {
  const el = $('toast');
  el.textContent = text; el.style.color = color || '#ffe6a8';
  el.classList.add('show'); toastTimer = 1.2;
}

/* ---------------- Boss ---------------- */
function spawnBoss() {
  const b = cfg.zones[G.zone].boss;
  const scale = G.endless ? Math.pow(cfg.endless.hpScale, G.cycle) : 1;
  const hpMax = b.hp * scale * cfg.tune.enemyHpMult * (1 + (G.stats ? G.stats.enemyHpPct : 0));
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1),
    new THREE.MeshStandardMaterial({ color: 0xb06bff, emissive: 0x5b2a8f, emissiveIntensity: 0.6, roughness: 0.4, metalness: 0.4 }));
  body.position.y = 4.2; group.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.14, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0xff7bd0, transparent: true, opacity: 0.7 }));
  ring.position.y = 4.2; ring.rotation.x = Math.PI / 2; group.add(ring);
  group.position.set(0, 0, -52);
  scene.add(group);
  G.boss = { mesh: group, body, ring, name: b.name, hp: hpMax, hpMax, contact: b.contact,
    attackCd: b.attackCd, attackTimer: 2.0, patterns: b.patterns, pi: 0, phase: 0, sway: 0, x: 0, z: -52 };
  G.bossSpawned = true;
  addToast(b.name + ' 出现！', '#ff8f6b');
}

function updateBoss(dt) {
  const b = G.boss; if (!b) return;
  b.sway += dt;
  b.x = Math.sin(b.sway * 0.6) * 4.2;
  b.mesh.position.x = b.x;
  b.mesh.position.z = b.z;
  b.ring.rotation.z += dt * 1.6;
  if (b.hp < b.hpMax * 0.5 && b.phase === 0) { b.phase = 1; b.attackCd *= 0.85; addToast('Boss 二阶段', '#ff8f6b'); }
  b.attackTimer -= dt;
  if (b.attackTimer <= 0) {
    b.attackTimer = b.attackCd;
    const p = b.patterns[b.pi % b.patterns.length]; b.pi++;
    if (p.kind === 'radial') {
      for (let i = 0; i < p.n; i++) {
        const a = (i / Math.max(1, p.n - 1) - 0.5) * 1.1;
        spawnProjectile(b.x, 4.2, b.z + 2, Math.sin(a) * p.speed, p.speed, p.dmg, true);
      }
    } else if (p.kind === 'aimed') {
      for (let i = 0; i < p.n; i++) {
        const dx = G.player.x - b.x + (i - (p.n - 1) / 2) * 0.7, dz = cfg.player.z - b.z;
        const L = Math.hypot(dx, dz) || 1;
        spawnProjectile(b.x, 4.2, b.z + 2, dx / L * p.speed, dz / L * p.speed, p.dmg, true);
      }
    } else if (p.kind === 'summon') {
      for (let i = 0; i < p.n; i++) spawnEnemy(p.type, b.x + rnd(-2.5, 2.5), b.z + 4);
    }
  }
}

function bossDie() {
  const b = G.boss; if (!b) return;
  burstParts(b.x, 4, b.z, 0xffd36b, 30);
  scene.remove(b.mesh);
  b.mesh.traverse(o => { if (o.material) o.material.dispose(); });
  G.boss = null; G.bossSpawned = true;
  G.gold += cfg.economy.bossGold * cfg.tune.goldMult * modeGoldMul();
  G.goldEarned += cfg.economy.bossGold * cfg.tune.goldMult * modeGoldMul();
  G.bossesKilled++;
  addToast('Boss 击破！+' + cfg.economy.bossGold + ' 金', '#ffd36b');
  onZoneClear();
}

/* ---------------- 投射物 ---------------- */
function spawnProjectile(x, y, z, vx, vz, dmg, bossShot) {
  let p = G.projectiles.find(q => !q.active);
  if (!p) {
    const m = new THREE.Mesh(projGeo, bossShot ? bossProjMat : projMat);
    scene.add(m); p = { mesh: m, active: false }; G.projectiles.push(p);
  }
  p.active = true; p.mesh.visible = true;
  p.mesh.material = bossShot ? bossProjMat : projMat;
  p.mesh.position.set(x, y || 2.2, z);
  p.vx = vx; p.vz = vz; p.dmg = dmg; p.boss = bossShot; p.life = 5;
  return p;
}

function hurtPlayer(amount, isBoss) {
  if (G.state !== 'run' || G.overlayOpen || cfg.tune.god) return;
  if (G.player.iframes > 0) return;
  const armor = G.stats.armor * (isBoss ? 0.5 : 1);
  const dmg = Math.max(0, amount - armor);
  if (dmg <= 0) { addToast('格挡', '#9fd0ff'); G.player.iframes = 0.3; return; }
  G.player.hp -= dmg;
  G.player.iframes = cfg.player.iframes;
  G.shake = Math.min(0.5, 0.15 + dmg / 400);
  addToast('-' + Math.round(dmg), '#ff6b6b');
  G.flash = 0.35;
  if (G.player.hp <= 0) {
    if (G.stats.revive > 0) {
      G.stats.revive--; G.player.hp = G.stats.hpMax * 0.5; G.player.iframes = 2;
      addToast('念珠复活！', '#ffd36b');
    } else die();
  }
}

function die() {
  G.state = 'dead';
  G.player.hp = 0;
  settleRun();
  showDead();
}

function settleRun() {
  if (G.settled) return;
  G.settled = true;
  const earned = G.seenZones * cfg.metaProg.emberPerZone
    + Math.floor(G.kills / cfg.metaProg.emberPerKills)
    + G.bossesKilled * cfg.metaProg.emberPerBoss;
  const teeth = Math.floor(G.kills / cfg.metaProg.teethPerKills);
  META.ember += earned;
  META.teeth = Math.min(cfg.metaProg.teethCap, META.teeth + teeth);
  META.runs++;
  META.bestZone = Math.max(META.bestZone, G.seenZones);
  META.bestKills = Math.max(META.bestKills, G.kills);
  saveMeta();
  G.deathStats = { earned, teeth, kills: G.kills, zone: G.seenZones, gold: Math.round(G.gold), time: Math.round(G.runTime) };
}

/* ---------------- 区域结算 ---------------- */
function onZoneClear() {
  G.boss = null;
  showReward();
}

function showReward() {
  showOverlay(`
    <div class="ov-title">Boss 击破</div>
    <div class="ov-sub">选择你的战利品</div>
    <div class="ov-row">
      <button class="btn primary" id="rw_pillage">掠夺<br><small>+120 金 + 随机宝石</small></button>
      <button class="btn" id="rw_forgive">宽恕<br><small>+1 卷轴</small></button>
    </div>
    <div class="ov-note">卷轴集齐 5 张可解锁真结局（白盒暂未实现结局，只计数）</div>`);
  $('rw_pillage').onclick = () => {
    G.gold += 120; G.goldEarned += 120;
    const gem = pick(cfg.gems);
    G.mods.items.push({ fx: gem.fx, name: gem.name });
    if (gem.heal) G.player.hp = Math.min(G.stats.hpMax, G.player.hp + G.stats.hpMax * gem.heal);
    recompute();
    afterReward();
  };
  $('rw_forgive').onclick = () => { G.scrolls += cfg.economy.scrollReward; afterReward(); };
}

function afterReward() {
  if (G.endless) { showBoon(); return; }
  if (G.stageRunes.length) { showCarry(); return; }
  afterCarry();
}

function showCarry() {
  const uniq = [];
  G.stageRunes.forEach(r => { if (!uniq.find(u => u.id === r.id)) uniq.push(r); });
  const cards = uniq.slice(0, 4).map((r, i) =>
    `<div class="card" data-idx="${i}"><div class="cn">${r.name}</div><div class="cd">${r.desc || ''}</div></div>`).join('');
  showOverlay(`<div class="ov-title">保留 1 枚符文</div>
    <div class="ov-sub">本关符文会重置，选 1 枚带到后续关卡</div>${cards}
    <div class="ov-row" style="margin-top:14px"><button class="btn" id="carry_skip">全部放弃</button></div>`);
  document.querySelectorAll('#overlayBox .card').forEach(el => {
    el.onclick = () => {
      const r = uniq[+el.dataset.idx];
      G.mods.carried.push({ id: r.id, name: r.name, fx: r.fx, desc: r.desc });
      G.carriedRunes.push(r.name);
      G.mods.stage = []; G.stageRunes = []; recompute();
      afterCarry();
    };
  });
  $('carry_skip').onclick = () => { G.mods.stage = []; G.stageRunes = []; recompute(); afterCarry(); };
}

function afterCarry() {
  if (G.endless) { showBoon(); return; }
  if (G.zone + 1 < cfg.zones.length) { showShop(); return; }
  // 通关 Z5
  G.endlessAvailable = true;
  showWin();
}

function showBoon() {
  const boons = cfg.endless.boons.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  const cards = boons.map((b, i) => `<div class="card" data-idx="${i}"><div class="cn">${b.name}</div><div class="cd">本局永久</div></div>`).join('');
  showOverlay(`<div class="ov-title">深渊恩赐</div><div class="ov-sub">三选一</div>${cards}`);
  document.querySelectorAll('#overlayBox .card').forEach(el => {
    el.onclick = () => { const b = boons[+el.dataset.idx]; G.mods.items.push({ fx: b.fx, name: b.name }); recompute(); afterBoon(); };
  });
}

function afterBoon() { showShop(); }

function showShop() {
  const pool = cfg.items.filter(it => !G.ownedItems || !G.ownedItems[it.id]).sort(() => Math.random() - 0.5);
  G.shopStock = pool.slice(0, cfg.economy.shopSlots).map(it => ({ it, sold: false }));
  G.ownedItems = G.ownedItems || {};
  renderShop();
}

function renderShop() {
  const list = G.shopStock.map((s, i) => `
    <div class="shop-item ${s.sold ? 'sold' : ''}">
      <div class="si-info"><div class="si-name">${s.it.name}</div><div class="si-desc">${s.it.desc}</div></div>
      <button class="btn small" data-buy="${i}">${s.sold ? '已售' : s.it.price + ' 金'}</button>
    </div>`).join('');
  showOverlay(`<div class="ov-title">商店</div><div class="ov-sub">金币 ${Math.round(G.gold)}</div>${list}
    <div class="ov-row" style="margin-top:14px"><button class="btn primary" id="shop_continue">继续 →</button></div>`);
  document.querySelectorAll('#overlayBox [data-buy]').forEach(el => {
    el.onclick = () => {
      const i = +el.dataset.buy, s = G.shopStock[i];
      if (s.sold) return;
      if (G.gold < s.it.price) { addToast('金币不足', '#ff8f8f'); return; }
      G.gold -= s.it.price; s.sold = true; G.ownedItems[s.it.id] = true;
      G.mods.items.push({ fx: s.it.fx, name: s.it.name });
      recompute();
      renderShop();
    };
  });
  $('shop_continue').onclick = () => { hideOverlay(); nextZone(); };
}

function nextZone() {
  if (G.endless) {
    if (G.zone + 1 < cfg.zones.length) setZone(G.zone + 1);
    else { G.cycle++; setZone(0); }
    return;
  }
  if (G.zone + 1 < cfg.zones.length) { setZone(G.zone + 1); return; }
  showWin();
}

function showWin() {
  settleRun();
  const d = G.deathStats || {};
  showOverlay(`<div class="ov-title" style="color:#ffd36b">通关！</div>
    <div class="ov-sub">你通过了全部 5 个区域<br>击杀 ${G.kills} · 金币 ${Math.round(G.gold)} · 用时 ${Math.round(G.runTime)} 秒</div>
    <div class="ov-note">本次获得余烬 +${d.earned || 0} · 牙齿 +${d.teeth || 0}</div>
    <div class="ov-row">
      <button class="btn primary" id="win_endless">继续无尽</button>
      <button class="btn" id="win_hall">回大厅</button>
    </div>`);
  $('win_endless').onclick = () => { hideOverlay(); G.endless = true; G.cycle = 1; G.settled = false; setZone(0); };
  $('win_hall').onclick = () => { hideOverlay(); showTitle(); };
}

function showDead() {
  const d = G.deathStats || {};
  showOverlay(`<div class="ov-title" style="color:#ff6b6b">你死了</div>
    <div class="ov-sub">到达 Z${d.zone || 1} · 击杀 ${d.kills || 0} · 金币 ${d.gold || 0} · 用时 ${d.time || 0} 秒</div>
    <div class="ov-note">余烬 +${d.earned || 0}（当前 ${META.ember}）· 牙齿 +${d.teeth || 0}（当前 ${META.teeth}/${cfg.metaProg.teethCap}）</div>
    <div class="ov-row">
      <button class="btn primary" id="dead_again">再来一局</button>
      <button class="btn" id="dead_hall">回大厅</button>
    </div>`);
  $('dead_again').onclick = () => { hideOverlay(); startRun(G.mode); };
  $('dead_hall').onclick = () => { hideOverlay(); showTitle(); };
}

/* ---------------- 覆盖层工具 ---------------- */
function showOverlay(html) {
  const ov = $('overlay');
  $('overlayBox').innerHTML = html;
  ov.classList.remove('hidden');
  G.overlayOpen = true;
}
function hideOverlay() {
  $('overlay').classList.add('hidden');
  G.overlayOpen = false;
}

/* ---------------- 大厅 / 局外成长 ---------------- */
function upgUnlocked(id) { return (META.levels[id] || 0) > 0; }

function showTitle() {
  G.state = 'title';
  G.settled = false;
  const ups = cfg.metaProg.upgrades.map(u => {
    const lv = META.levels[u.id] || 0;
    const maxed = lv >= u.max;
    const cost = maxed ? 0 : u.costs[lv];
    const can = !maxed && META.ember >= cost;
    return `<div class="upg">
      <div class="info"><div class="n">${u.name}</div><div class="d">${u.desc}</div>
      <div class="lv">等级 ${lv}/${u.max}${maxed ? ' · 已满' : ' · 花费 ' + cost + ' 余烬'}</div></div>
      <button class="btn small ${maxed ? 'max' : (can ? 'primary' : '')}" data-upg="${u.id}" ${maxed ? 'disabled' : ''}>${maxed ? 'MAX' : (can ? '升级' : '余烬不足')}</button>
    </div>`;
  }).join('');
  const descent = upgUnlocked('descent');
  showOverlay(`
    <div class="ov-title">裂 廊 3D</div>
    <div class="ov-sub">RIFT CORRIDOR · 白盒 v${cfg.meta.version}<br>每局 12–18 分钟 · 5 区域 · 无尽快感</div>
    <div class="meta-top"><span>余烬 <b>${META.ember}</b></span><span>牙齿 <b>${META.teeth}/${cfg.metaProg.teethCap}</b>（+${META.teeth * cfg.metaProg.teethHp} 生命）</span><span>最远 <b>Z${META.bestZone || 1}</b></span></div>
    <div class="meta-list">${ups}</div>
    <div class="ov-row" style="margin-top:14px">
      <button class="btn primary" id="start_normal">开始游戏</button>
      <button class="btn ${descent ? '' : 'max'}" id="start_descent" ${descent ? '' : 'disabled'}>深渊模式</button>
    </div>
    <div class="ov-row">
      <button class="btn small" id="open_tuner">⚙ 调参</button>
      <button class="btn small warn" id="reset_save">重置存档</button>
    </div>
    <div class="ov-note">拖动屏幕左右移动 · 自动射击 · 每 ${cfg.gate.interval} 秒一道二选一门<br>局外成长：余烬升级 + 牙齿（每局击杀自动累积）</div>`);
  document.querySelectorAll('#overlayBox [data-upg]').forEach(el => {
    el.onclick = () => buyUpgrade(el.dataset.upg);
  });
  $('start_normal').onclick = () => { hideOverlay(); startRun('normal'); };
  $('start_descent').onclick = () => { if (descent) { hideOverlay(); startRun('descent'); } };
  $('open_tuner').onclick = () => toggleTuner();
  $('reset_save').onclick = () => {
    if (!confirm('重置所有局外成长与存档？')) return;
    META = { ember: 0, teeth: 0, levels: {}, runs: 0, bestZone: 0, bestKills: 0 };
    saveMeta(); showTitle();
  };
}

function buyUpgrade(id) {
  const u = cfg.metaProg.upgrades.find(x => x.id === id);
  if (!u) return;
  const lv = META.levels[id] || 0;
  if (lv >= u.max) return;
  const cost = u.costs[lv];
  if (META.ember < cost) { addToast('余烬不足', '#ff8f8f'); return; }
  META.ember -= cost;
  META.levels[id] = lv + 1;
  saveMeta();
  addToast('已升级 ' + u.name, '#ffd36b');
  showTitle();
}

/* ---------------- HUD ---------------- */
function setText(id, v) { const el = $(id); if (el && el.textContent !== String(v)) el.textContent = v; }
function updateHud(force) {
  if (G.state === 'title') return;
  const z = cfg.zones[G.zone];
  setText('zoneName', z.name + (G.endless ? ' · 无尽 ' + G.cycle : ''));
  setText('zoneTime', Math.floor(G.zoneTime) + 's');
  const s = G.stats || { hpMax: 1 };
  const hpPct = clamp(G.player.hp / s.hpMax, 0, 1);
  $('hpFill').style.width = (hpPct * 100) + '%';
  setText('hpText', Math.ceil(G.player.hp) + '/' + Math.ceil(s.hpMax));
  setText('stDmg', s.dmg.toFixed(1));
  setText('stFr', s.fr.toFixed(2));
  setText('stArmor', Math.round(s.armor));
  setText('stRegen', Math.round(s.regen));
  setText('stGold', Math.round(G.gold));
  setText('stDice', G.dice);
  const prog = G.boss ? 1 : clamp(G.zoneTime / G.zoneLimit, 0, 1);
  $('progFill').style.width = (prog * 100) + '%';
  const bb = $('bossBar');
  if (G.boss) {
    bb.classList.remove('hidden');
    setText('bossName', G.boss.name);
    $('bossFill').style.width = clamp(G.boss.hp / G.boss.hpMax, 0, 1) * 100 + '%';
  } else bb.classList.add('hidden');
  const hb = $('holyBtn');
  const h = s.holy || {};
  const hasHoly = h.dmg || h.bash || h.cleanse || h.laser || h.buffFr;
  hb.classList.toggle('hidden', !hasHoly);
  hb.classList.toggle('cool', G.holyCd > 0);
}

/* ---------------- 更新 ---------------- */
function update(dt) {
  G.time += dt; G.frame++;
  // 特效与 UI 计时
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.remove('show'); }
  for (const p of G.parts) {
    p.life -= dt; p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
    p.vy -= 9 * dt;
    p.mesh.material.opacity = clamp(p.life / p.max, 0, 1);
  }
  G.parts = G.parts.filter(p => { if (p.life <= 0) { scene.remove(p.mesh); p.mesh.material.dispose(); return false; } return true; });
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2);

  if (G.state !== 'run' || G.overlayOpen || G.tunerOpen) { renderScene(dt); return; }
  G.runTime += dt; G.zoneTime += dt;

  // 玩家
  if (G.player.iframes > 0) G.player.iframes -= dt;
  if (G.holyCd > 0) G.holyCd -= dt;
  if (G.holyBuff > 0) G.holyBuff -= dt;
  if (G.blood > 0) G.blood -= dt;
  G.targetX = clamp(G.targetX, -5.4, 5.4);
  const dx = G.targetX - G.player.x;
  const step = G.stats.move * dt;
  G.player.x = Math.abs(dx) <= step ? G.targetX : G.player.x + Math.sign(dx) * step;
  playerGroup.position.x = G.player.x;
  // 自动射击
  G.player.fireTimer -= dt;
  const interval = 1 / Math.max(0.5, G.stats.fr);
  while (G.player.fireTimer <= 0) { fire(); G.player.fireTimer += interval; }
  // 回复
  G.player.regenTimer += dt;
  if (G.player.regenTimer >= cfg.regenTick) {
    G.player.regenTimer -= cfg.regenTick;
    G.player.hp = Math.min(G.stats.hpMax, G.player.hp + G.stats.regen);
  }

  // 刷怪
  const zcfg = cfg.zones[G.zone];
  if (!G.bossSpawned && G.zoneTime < G.zoneLimit) {
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) {
      G.spawnTimer = Math.max(0.15, zcfg.spawnInterval / cfg.tune.spawnRate);
      const n = 1 + (Math.random() < 0.3 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        let r = Math.random(), acc = 0, typeId = 'imp';
        for (const k in zcfg.waves) { acc += zcfg.waves[k]; if (r <= acc) { typeId = k; break; } }
        spawnEnemy(typeId);
      }
    }
    // 门
    G.gateTimer += dt;
    if (G.gateTimer >= cfg.gate.interval && !G.activeGate) {
      G.gateTimer = 0;
      const kinds = ['stat', 'rune', 'stat', 'stat', 'rune', 'stat', 'rune', 'stat'];
      createGate(kinds[G.gateCount % kinds.length]);
      G.gateCount++;
    }
  }
  // Boss 出场
  if (!G.bossSpawned && G.zoneTime >= G.zoneLimit) spawnBoss();

  updateEnemies(dt);
  updateBullets(dt);
  updateProjectiles(dt);
  updateGate(dt);
  if (G.boss) updateBoss(dt);

  // 回响
  if (G.echoes && G.echoes.length) {
    for (const ec of G.echoes) { ec.t -= dt; if (ec.t <= 0 && !ec.e.dead) { ec.done = true; damageEnemy(ec.e, ec.dmg, { noEcho: true }); } }
    G.echoes = G.echoes.filter(e => !e.done);
  }

  updateHud();
  renderScene(dt);
}

function updateEnemies(dt) {
  const pz = cfg.player.z;
  for (const e of G.enemies) {
    if (e.dead || !e.mesh) continue;
    const p = e.mesh.position;
    const t = e.type;
    let sp = e.speed;
    if (t.behavior === 'charger' && Math.abs(p.x - G.player.x) < 1.3) sp *= 1.8;
    if (t.behavior === 'fast') sp *= 1.15;
    if (t.behavior === 'ranged') {
      if (p.z < (t.stopZ || -16)) p.z += sp * dt;
      else {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = t.rangedCd || 2.5;
          const dx = G.player.x - p.x, dz = pz - p.z, L = Math.hypot(dx, dz) || 1;
          spawnProjectile(p.x, 1.6, p.z, dx / L * 14, dz / L * 14, (t.rangedDmg || 30) * (1 + G.zone * 0.15), false);
        }
      }
    } else if (t.behavior === 'summoner') {
      if (p.z < -14) p.z += sp * dt;
      else {
        e.summonTimer -= dt;
        if (e.summonTimer <= 0) { e.summonTimer = t.summonCd || 4; spawnEnemy(t.summonType || 'imp', p.x + rnd(-1.5, 1.5), p.z + 1.5); }
      }
    } else {
      p.z += sp * dt;
    }
    e.x = p.x; e.z = p.z;
    e.flash = Math.max(0, e.flash - dt);
    if (e.mesh.material) e.mesh.material.emissiveIntensity = e.flash > 0 ? 1.2 : 0.35;
    // 血条朝向相机
    if (e.barFg) {
      e.barFg.scale.x = clamp(e.hp / e.hpMax, 0, 1);
      e.barFg.position.x = -(1 - e.barFg.scale.x) * 1.0;
      e.barFg.quaternion.copy(camera.quaternion);
      e.barFg.parent.children.forEach(c => { if (c !== e.barFg && c.geometry && c.geometry.type === 'PlaneGeometry') c.quaternion.copy(camera.quaternion); });
    }
    // 接触
    if (p.z > pz - 1.8 && p.z < pz + 2.6 && Math.abs(p.x - G.player.x) < e.size * 0.55 + 0.55) {
      hurtPlayer(Math.max(1, e.hpMax * 0.25), false);
      killEnemy(e);
      continue;
    }
    if (p.z > pz + 7) { removeEnemy(e); }
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}

function updateBullets(dt) {
  for (const b of G.bullets) {
    if (!b.active) continue;
    b.prevZ = b.z;
    b.z -= b.speed * dt;
    b.mesh.position.z = b.z;
    if (b.z < -150) { b.active = false; b.mesh.visible = false; continue; }
    // 敌人
    for (const e of G.enemies) {
      if (e.dead || !e.mesh) continue;
      const p = e.mesh.position;
      if (Math.abs(b.mesh.position.x - p.x) < e.size * 0.6 + 0.3 &&
          p.z <= b.prevZ + 0.6 && p.z >= b.z - 0.6 && b.hit.indexOf(e.id) < 0) {
        b.hit.push(e.id);
        damageEnemy(e, b.dmg);
        b.pierce--;
        if (b.pierce < 0) { b.active = false; b.mesh.visible = false; break; }
      }
    }
    // Boss
    if (b.active && G.boss) {
      const p = G.boss.mesh.position;
      if (Math.abs(b.mesh.position.x - p.x) < 3.6 && b.z < p.z + 3.4 && b.z > p.z - 3.4 && !b.hitBoss) {
        b.hitBoss = true; damageEnemy(G.boss, b.dmg); b.pierce--;
        if (b.pierce < 0) { b.active = false; b.mesh.visible = false; }
      }
    }
  }
}

function updateProjectiles(dt) {
  for (const p of G.projectiles) {
    if (!p.active) continue;
    p.life -= dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.z += p.vz * dt;
    if (p.life <= 0 || p.mesh.position.z > cfg.player.z + 6) { p.active = false; p.mesh.visible = false; continue; }
    if (Math.abs(p.mesh.position.x - G.player.x) < 0.8 && Math.abs(p.mesh.position.z - cfg.player.z) < 1.3) {
      p.active = false; p.mesh.visible = false;
      hurtPlayer(p.dmg, true);
    }
  }
}

function updateGate(dt) {
  if (!G.activeGate) return;
  const g = G.activeGate;
  g.z += cfg.gate.speed * dt;
  g.group.position.z = g.z;
  g.group.children.forEach(c => { if (c.material && c.material.map) c.quaternion.copy(camera.quaternion); });
  if (g.z >= cfg.player.z - 1.5) {
    const side = G.player.x < 0 ? 0 : 1;
    const opt = g.panels[side].opt;
    removeGate(g);
    applyGateOption(opt);
  }
}

/* ---------------- 渲染 ---------------- */
function renderScene(dt) {
  const px = G.player.x;
  camera.position.x += (px * 0.45 - camera.position.x) * Math.min(1, dt * 6);
  camera.position.y = 7.6 + (G.shake > 0 ? rnd(-G.shake, G.shake) : 0);
  camera.lookAt(px * 0.25, 1.6, -10);
  playerGroup.position.x = G.player.x;
  playerGroup.visible = G.state !== 'title';
  if (G.state === 'title') {
    const t = G.time * 0.15;
    camera.position.x = Math.sin(t) * 1.2;
    camera.lookAt(0, 1.8, -18);
  }
  if (G.player.iframes > 0) {
    playerGroup.children.forEach(c => { if (c.material) c.material.opacity = (Math.floor(G.time * 20) % 2) ? 0.5 : 1; c.material.transparent = true; });
  } else {
    playerGroup.children.forEach(c => { if (c.material) { c.material.opacity = 1; } });
  }
  renderer.render(scene, camera);
}

/* ---------------- 圣洁技能 ---------------- */
function castHoly() {
  if (G.state !== 'run' || G.overlayOpen || G.tunerOpen || !G.stats) return;
  if (G.holyCd > 0) return;
  const h = G.stats.holy;
  if (!h.dmg && !h.bash && !h.cleanse && !h.laser && !h.buffFr) return;
  G.holyCd = Math.max(2, (h.cd || 8) * G.stats.holyCdMult);
  if (h.dmg > 0) fireBullet(G.player.x, cfg.player.z - 1.6, h.dmg, h.holyPierce || 3, { holy: true, width: 3 });
  if (h.buffFr > 0) G.holyBuff = h.buffDur || 4;
  if (h.bash > 0) {
    G.enemies.forEach(e => { if (!e.dead && e.mesh && dist2(e.mesh.position.x, e.mesh.position.z, G.player.x, cfg.player.z) < (h.bashR || 7)) damageEnemy(e, h.bash); });
    burstParts(G.player.x, 1.2, cfg.player.z, 0xffe6a8, 14);
  }
  if (h.cleanse > 0) {
    G.enemies.forEach(e => { if (!e.dead && e.mesh && dist2(e.mesh.position.x, e.mesh.position.z, G.player.x, cfg.player.z) < (h.cleanseR || 9)) damageEnemy(e, h.cleanse); });
    burstParts(G.player.x, 1.2, cfg.player.z, 0x9fe0ff, 18);
  }
  if (h.laser > 0) {
    G.enemies.forEach(e => { if (!e.dead && e.mesh && Math.abs(e.mesh.position.x - G.player.x) < 1.3) damageEnemy(e, h.laser); });
    for (let i = 0; i < 18; i++) burstParts(G.player.x, 1.2, cfg.player.z - i * 2, 0xffe6a8, 1);
  }
  addToast('圣洁发动', '#ffe6a8');
}

/* ---------------- 输入 ---------------- */
function worldFromPointer(e) {
  const r = canvas.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width;
  return (nx - 0.5) * 12.4;
}
canvas.addEventListener('pointerdown', e => {
  if (G.overlayOpen || G.state !== 'run' || G.tunerOpen) return;
  e.preventDefault();
  G.dragging = true;
  G.targetX = clamp(worldFromPointer(e), -5.4, 5.4);
}, { passive: false });
canvas.addEventListener('pointermove', e => {
  if (!G.dragging) return;
  G.targetX = clamp(worldFromPointer(e), -5.4, 5.4);
});
canvas.addEventListener('pointerup', () => { G.dragging = false; });
canvas.addEventListener('pointercancel', () => { G.dragging = false; });

const keys = { left: false, right: false };
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'a' || k === 'arrowleft') keys.left = true;
  if (k === 'd' || k === 'arrowright') keys.right = true;
  if (k === 'e') castHoly();
  if (k === 't') { G.autoHoly = !G.autoHoly; addToast('自动圣洁 ' + (G.autoHoly ? '开' : '关'), '#9fd0ff'); }
  if (k === ' ' && G.state === 'run' && !G.overlayOpen) showPause();
  if (k === '`' || k === '~') toggleTuner();
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'a' || k === 'arrowleft') keys.left = false;
  if (k === 'd' || k === 'arrowright') keys.right = false;
});

// 玩家键盘移动合并到 update（用 targetX 增量）
setInterval(() => {
  if (G.overlayOpen || G.state !== 'run') return;
  if (keys.left) G.targetX = clamp(G.targetX - 0.6, -5.4, 5.4);
  if (keys.right) G.targetX = clamp(G.targetX + 0.6, -5.4, 5.4);
}, 40);

/* ---------------- 暂停 / 调参 ---------------- */
function showPause() {
  if (G.overlayOpen) return;
  showOverlay(`<div class="ov-title">暂停</div>
    <div class="ov-sub">${G.endless ? '无尽 ' + G.cycle : cfg.zones[G.zone].name} · 击杀 ${G.kills} · 金币 ${Math.round(G.gold)}</div>
    <div class="ov-row"><button class="btn primary" id="pz_resume">继续</button></div>
    <div class="ov-row"><button class="btn" id="pz_restart">重开一局</button><button class="btn" id="pz_hall">回大厅</button></div>
    <div class="ov-row"><button class="btn small" id="pz_tuner">⚙ 调参</button></div>`);
  $('pz_resume').onclick = () => { hideOverlay(); };
  $('pz_restart').onclick = () => { hideOverlay(); startRun(G.mode); };
  $('pz_hall').onclick = () => { hideOverlay(); showTitle(); };
  $('pz_tuner').onclick = () => toggleTuner();
}

const tunerEl = $('tuner');
function toggleTuner() {
  G.tunerOpen = !G.tunerOpen;
  tunerEl.classList.toggle('hidden', !G.tunerOpen);
  if (G.tunerOpen) fillTuner();
}
function fillTuner() {
  const set = (id, v) => { const el = $(id); if (el) el.value = v; };
  set('t_dmg', cfg.player.dmg); set('t_fr', cfg.player.fr); set('t_hp', cfg.player.hp);
  set('t_armor', cfg.player.armor); set('t_regen', cfg.player.regen);
  set('t_enemyhp', cfg.tune.enemyHpMult); set('t_spawn', cfg.tune.spawnRate);
  set('t_gate', cfg.gate.interval); set('t_duration', cfg.tune.durationMult);
  set('t_gold', cfg.tune.goldMult); set('t_speed', cfg.tune.timeScale);
  $('t_god').checked = !!cfg.tune.god; $('t_onehit').checked = !!cfg.tune.onehit;
}
function applyTuner() {
  const num = id => parseFloat($(id).value);
  OVER = OVER || {};
  OVER.player = Object.assign({}, OVER.player, { dmg: num('t_dmg'), fr: num('t_fr'), hp: num('t_hp'), armor: num('t_armor'), regen: num('t_regen') });
  OVER.gate = Object.assign({}, OVER.gate, { interval: num('t_gate') });
  OVER.tune = Object.assign({}, OVER.tune, {
    enemyHpMult: num('t_enemyhp'), spawnRate: num('t_spawn'), durationMult: num('t_duration'),
    goldMult: num('t_gold'), timeScale: num('t_speed'), god: $('t_god').checked, onehit: $('t_onehit').checked
  });
  try { localStorage.setItem(KEY_OV, JSON.stringify(OVER)); } catch (e) {}
  rebuildCfg();
  addToast('数值已应用', '#8fe0ff');
}
function rebuildCfg() {
  cfg = deepMerge(deepClone(DEFAULT), OVER || {});
  cfg.tune = Object.assign({}, DEFAULT.tuneDefaults, cfg.tune || {});
  recompute();
  if (G.stats) G.player.hp = Math.min(G.player.hp, G.stats.hpMax);
}
function tunerReset() {
  OVER = {};
  try { localStorage.removeItem(KEY_OV); } catch (e) {}
  rebuildCfg(); fillTuner(); addToast('已恢复默认', '#8fe0ff');
}
function tunerExport() { $('tunerJSON').value = JSON.stringify(OVER || {}, null, 2); }
function tunerImport() {
  try {
    OVER = JSON.parse($('tunerJSON').value || '{}');
    localStorage.setItem(KEY_OV, JSON.stringify(OVER)); rebuildCfg(); fillTuner(); addToast('已导入', '#8fe0ff');
  } catch (e) { alert('JSON 解析失败: ' + e.message); }
}
function tunerCopy() { const ta = $('tunerJSON'); ta.select(); document.execCommand('copy'); addToast('已复制', '#8fe0ff'); }
$('tunerClose').onclick = toggleTuner;
$('tunerApply').onclick = applyTuner;
$('tunerReset').onclick = tunerReset;
$('tunerExport').onclick = tunerExport;
$('tunerImport').onclick = tunerImport;
$('tunerCopy').onclick = tunerCopy;

/* ---------------- HUD 按钮 ---------------- */
(function buildHudButtons() {
  const mk = (id, text, cb, css) => {
    const el = document.createElement('div');
    el.id = id; el.textContent = text; el.className = css;
    el.style.cssText = 'position:absolute;top:10px;pointer-events:auto;width:40px;height:40px;display:flex;align-items:center;justify-content:center;' +
      'border-radius:10px;background:rgba(20,32,52,.82);border:1px solid rgba(120,170,240,.3);color:#cfe6ff;font-size:16px;z-index:5;' + (css || '');
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cb(); });
    $('hud').appendChild(el);
    return el;
  };
  mk('pauseBtn', 'II', showPause).style.right = '58px';
  mk('gearBtn', '⚙', toggleTuner).style.right = '10px';
  $('holyBtn').addEventListener('pointerdown', e => { e.preventDefault(); castHoly(); });
  $('rerollBtn').addEventListener('pointerdown', e => { e.preventDefault(); rerollGate(); });
})();

/* ---------------- 主循环 ---------------- */
G.echoes = [];
let lastT = now();
function loop() {
  requestAnimationFrame(loop);
  const t = now();
  let dt = (t - lastT) / 1000; lastT = t;
  if (!(dt > 0)) dt = 0;
  dt = Math.min(0.05, dt) * (cfg.tune.timeScale || 1);
  try { update(dt); } catch (err) {
    G.errors.push(String(err && err.stack || err));
    if (G.errors.length > 20) G.errors.shift();
    console.error(err);
  }
}
window.addEventListener('error', e => { G.errors.push(String(e.message)); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'run' && !G.overlayOpen) showPause();
});

/* ---------------- 测试钩子 ---------------- */
window.__TEST__ = {
  start: (mode) => startRun(mode || 'normal'),
  state: () => ({
    state: G.state, frame: G.frame, zone: G.zone + 1, endless: G.endless, cycle: G.cycle,
    hp: Math.round(G.player.hp), hpMax: G.stats ? Math.round(G.stats.hpMax) : 0,
    dmg: G.stats ? +G.stats.dmg.toFixed(1) : 0, fr: G.stats ? +G.stats.fr.toFixed(2) : 0,
    armor: G.stats ? Math.round(G.stats.armor) : 0,
    kills: G.kills, gold: Math.round(G.gold), dice: G.dice, scrolls: G.scrolls,
    enemies: G.enemies.filter(e => !e.dead).length, bullets: G.bullets.filter(b => b.active).length,
    boss: G.boss ? { name: G.boss.name, hp: Math.round(G.boss.hp), hpMax: Math.round(G.boss.hpMax) } : null,
    gate: G.activeGate ? G.activeGate.panels.map(p => p.opt.name) : null,
    overlay: G.overlayOpen ? ($('overlayBox').querySelector('.ov-title') || {}).textContent : null,
    stageRunes: G.stageRunes.map(r => r.name), carried: G.carriedRunes.slice(),
    meta: { ember: META.ember, teeth: META.teeth, levels: META.levels },
    errors: G.errors.slice(-4)
  }),
  give: (g, d) => { G.gold += g || 0; G.dice += d || 0; },
  move: x => { G.targetX = clamp(x, -5.4, 5.4); },
  click: id => { const el = $(id); if (el) { el.click(); return 'ok'; } return 'miss'; },
  buy: id => buyUpgrade(id),
  resetMeta: () => { META = { ember: 0, teeth: 0, levels: {}, runs: 0, bestZone: 0, bestKills: 0 }; saveMeta(); showTitle(); },
  addEmber: n => { META.ember += n; saveMeta(); },
  tune: o => Object.assign(cfg.tune, o),
  speed: v => { cfg.tune.timeScale = v; },
  gate: v => { cfg.gate.interval = v; },
  hurt: n => hurtPlayer(n, false),
  killBoss: () => { if (G.boss) { G.boss.hp = 0; bossDie(); } },
  hideOverlay: () => hideOverlay(),
  title: () => showTitle(),
  enemies: () => G.enemies.filter(e => !e.dead && e.mesh).map(e => ({ id: e.type.id, x: +e.mesh.position.x.toFixed(2), z: +e.mesh.position.z.toFixed(2), hp: Math.round(e.hp) })),
  killAll: () => { G.enemies.slice().forEach(e => damageEnemy(e, 999999)); return G.kills; },
  hpMax: () => G.stats.hpMax,
  metaState: () => ({ ember: META.ember, teeth: META.teeth, levels: META.levels }),
  closeOverlay: () => hideOverlay()
};

/* ---------------- 启动 ---------------- */
recompute();
G.player.hp = G.stats.hpMax;
showTitle();
requestAnimationFrame(loop);
