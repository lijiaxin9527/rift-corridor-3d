/* ============================================================
 * 裂廊 3D · 白盒原型
 * Three.js 竖屏 3D 闸门射击 + 肉鸽 + 局外成长
 * 数值全部来自 js/data.js（window.KD）
 * ============================================================ */
import * as THREE from '../vendor/three.module.7d048eea.js';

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
const KEY_SAVE = (KD.meta && KD.meta.storageKey) || 'rift3d_save_v2';
let OVER = {};
try { OVER = JSON.parse(localStorage.getItem(KEY_OV) || '{}') || {}; } catch (e) {}
let cfg = deepMerge(deepClone(DEFAULT), OVER);
cfg.tune = Object.assign({}, cfg.tuneDefaults, cfg.tune || {});

/* ---------------- 存档（金币 / 钻石 / 武器收藏 / 关卡进度） ---------------- */
const SAVE_DEFAULT = {
  gold: (KD.save && KD.save.startGold) || 0,
  diamonds: (KD.save && KD.save.startDiamonds) || 0,
  cleared: 0,                                  // 已通关数（最高通关关卡）
  weapons: { [(KD.save && KD.save.starterWeapon) || 'pistol']: (KD.save && KD.save.starterGrade) || 0 },
  equipped: (KD.save && KD.save.starterWeapon) || 'pistol',
  name: (KD.profile && KD.profile.defaultName) || '逐罪者',
  avatar: 0
};
let SAVE = deepClone(SAVE_DEFAULT);
try {
  const raw = JSON.parse(localStorage.getItem(KEY_SAVE) || 'null');
  if (raw && typeof raw === 'object') {
    SAVE = Object.assign(SAVE, raw);
    SAVE.weapons = Object.assign({}, raw.weapons || {});
    if (!SAVE.weapons[SAVE.equipped]) {
      const first = Object.keys(SAVE.weapons)[0];
      if (first) SAVE.equipped = first;
      else { SAVE.weapons[SAVE.equipped] = 0; }
    }
  }
} catch (e) {}
const saveGame = () => { try { localStorage.setItem(KEY_SAVE, JSON.stringify(SAVE)); } catch (e) {} };

const GRADE_NAMES = (KD.grades && KD.grades.names) || ['白色', '蓝色', '紫色', '橙色', '红色', '七彩', '暗金'];
const GRADE_COLORS = (KD.grades && KD.grades.colors) || ['#e8eefc', '#4fa8ff', '#b06bff', '#ff9f43', '#ff4d5a', '#ffd36b', '#d4af37'];
const gradeClass = g => 'g' + clamp(g | 0, 0, 6);
const CN = ['零','一','二','三','四','五','六','七','八','九'];
function cnNum(n) {
  if (n <= 10) return n === 10 ? '十' : CN[n];
  if (n < 20) return '十' + CN[n - 10];
  if (n < 100) return CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '');
  return String(n);
}
const levelName = n => '第' + cnNum(n) + '关';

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
scene.fog = new THREE.Fog(0x05070d, 55, 185);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 240);
camera.position.set(0, 6.6, 23);
camera.lookAt(0, 2.2, -8);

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

  // 顶部不设任何横梁/拱顶（避免挡视野）；只保留两侧矮柱做纵深提示
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x14243c, roughness: 0.8, metalness: 0.25 });
  for (let z = 4; z > -ZONE_LEN + 10; z -= 16) {
    [-1, 1].forEach(s => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.6, 0.45), pillarMat);
      pillar.position.set(s * (CORRIDOR_HALF + 1.0), 1.3, z); scene.add(pillar);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), new THREE.MeshBasicMaterial({ color: s < 0 ? 0x2f7bff : 0x7a5cff }));
      cap.position.set(s * (CORRIDOR_HALF + 1.0), 2.64, z); scene.add(cap);
    });
  }
})();

/* ---------------- 大厅 3D 布景（在走廊后方 z≈210，进关时相机朝 -z 看不到） ---------------- */
(function buildLobbySet() {
  const Z0 = 210;
  const g = new THREE.Group();
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x101a2c, roughness: 0.85, metalness: 0.2 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, Z0); g.add(floor);
  [[3.0, 3.25, 0x2f7bff, 0.65], [6.4, 6.6, 0x7a5cff, 0.45], [10.5, 10.7, 0x2f7bff, 0.28]].forEach(([a, b, col, op]) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(a, b, 56), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.02, Z0); g.add(ring);
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0d1726, roughness: 0.9 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 0.8), wallMat); backWall.position.set(0, 7, Z0 + 10.5); g.add(backWall);
  const archMat = new THREE.MeshStandardMaterial({ color: 0x1b2c48, roughness: 0.6, metalness: 0.35 });
  [-1, 1].forEach(sd => { const p = new THREE.Mesh(new THREE.BoxGeometry(1.0, 8.4, 1.0), archMat); p.position.set(sd * 3.5, 4.2, Z0 + 8.6); g.add(p); });
  const top = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.9, 1.1), archMat); top.position.set(0, 8.6, Z0 + 8.6); g.add(top);
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 7.8), new THREE.MeshBasicMaterial({ color: 0x2f7bff, transparent: true, opacity: 0.34, side: THREE.DoubleSide }));
  portal.position.set(0, 4.2, Z0 + 8.95); g.add(portal);
  const portalCore = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.2), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
  portalCore.position.set(0, 4.0, Z0 + 8.9); g.add(portalCore);
  [[-10, Z0 + 2.5], [10, Z0 + 2.5], [-11.8, Z0 - 3.5], [11.8, Z0 - 3.5]].forEach(([x, z]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 9, 10), archMat); c.position.set(x, 4.5, z); g.add(c);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 1.7), archMat); cap.position.set(x, 9.15, z); g.add(cap);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.16), new THREE.MeshBasicMaterial({ color: 0x67e8ff }));
    glow.position.set(x + (x < 0 ? 0.56 : -0.56), 4.2, z); g.add(glow);
  });
  // 左侧武器架
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x1b2c48, roughness: 0.6, metalness: 0.4 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.4, 1.3), rackMat); base.position.set(-8.2, 0.2, Z0 + 4.4); g.add(base);
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.9, 0.26), rackMat); board.position.set(-8.2, 2.0, Z0 + 4.9); g.add(board);
  [0xffd36b, 0xff4d5a, 0xb06bff, 0x4fa8ff, 0xe8eefc].forEach((col, i) => {
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.3, 0.18), new THREE.MeshBasicMaterial({ color: col }));
    gun.position.set(-9.5 + i * 0.65, 2.0, Z0 + 4.65); gun.rotation.z = (i % 2 ? 0.16 : -0.16); g.add(gun);
  });
  // 右侧奖杯台
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.2, 12), rackMat); ped.position.set(8.2, 0.6, Z0 + 4.4); g.add(ped);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: 0xffd36b })); orb.position.set(8.2, 1.9, Z0 + 4.4); g.add(orb);
  // 灯光
  const warm = new THREE.PointLight(0xffd9a0, 55, 34, 2); warm.position.set(0, 6.6, Z0 + 1.5); g.add(warm);
  const cool = new THREE.PointLight(0x67e8ff, 40, 26, 2); cool.position.set(0, 5.2, Z0 + 8); g.add(cool);
  scene.add(g);
})();

/* ---------------- 玩家 ---------------- */
const playerGroup = new THREE.Group();
const gunRefs = { main: null, sides: [] };
(function buildPlayer() {
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x67e8ff, emissive: 0x1d6f8f, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.4 }));
  body.position.y = 0.95; playerGroup.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xe9fbff, emissive: 0x2a7f9f, emissiveIntensity: 0.5 }));
  head.position.y = 1.95; playerGroup.add(head);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xdff2ff, emissive: 0x2f7bff, emissiveIntensity: 0.4, metalness: 0.7, roughness: 0.3 }));
  gun.position.set(0.42, 1.25, -0.95); playerGroup.add(gun); gunRefs.main = gun;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x67e8ff, transparent: true, opacity: 0.55 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; playerGroup.add(ring);
  playerGroup.position.set(0, 0, cfg.player.z);
  scene.add(playerGroup);
})();

// 武器随升级变化：伤害越高枪管越长；双联装/连发侧炮会真的多出枪管
const sideGunGeo = new THREE.BoxGeometry(0.2, 0.2, 1.1);
const sideGunMat = new THREE.MeshStandardMaterial({ color: 0xdff2ff, emissive: 0x2f7bff, emissiveIntensity: 0.55, metalness: 0.7, roughness: 0.3 });
function syncGun(s) {
  if (!s || !gunRefs.main) return;
  const side = Math.min(2, s.side || 0);
  while (gunRefs.sides.length > side) { const m = gunRefs.sides.pop(); playerGroup.remove(m); }
  while (gunRefs.sides.length < side) {
    const m = new THREE.Mesh(sideGunGeo, sideGunMat);
    m.position.set(gunRefs.sides.length === 0 ? -0.62 : 0.68, 1.25, -0.85);
    playerGroup.add(m); gunRefs.sides.push(m);
  }
  const g = clamp(s.weaponGrade || 0, 0, 6);
  const col = s.weaponColor !== undefined ? s.weaponColor : 0xdff2ff;
  gunRefs.main.material.color.setHex(col);
  gunRefs.main.material.emissive.setHex(col);
  gunRefs.main.material.emissiveIntensity = 0.35 + g * 0.13;
  gunRefs.main.scale.z = 1 + g * 0.14;
  gunRefs.sides.forEach(m => { m.material.color.setHex(col); m.material.emissive.setHex(col); });
}

/* ---------------- 武器/子弹/投射物/特效 池 ---------------- */
const bulletGeo = new THREE.BoxGeometry(0.22, 0.22, 1.1);
const bulletMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff });
const holyBulletMat = new THREE.MeshBasicMaterial({ color: 0xffe6a8 });
const projGeo = new THREE.SphereGeometry(0.36, 8, 8);
const projMat = new THREE.MeshBasicMaterial({ color: 0xff9f6b });
const bossProjMat = new THREE.MeshBasicMaterial({ color: 0xff7bd0 });
const partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
const weaponMats = {};
(cfg.weapons || []).forEach(w => { weaponMats[w.id] = new THREE.MeshBasicMaterial({ color: w.color }); });

/* ---------------- 状态 ---------------- */
const G = {
  state: 'lobby',          // lobby(大厅) | run
  overlayOpen: false,
  lobbyTab: 'home', selectedLevel: 1, lobbyBanner: null, lastPull: null, resultType: null, resultData: null,
  time: 0, frame: 0, errors: [],
  level: 1, zone: 0,       // level=第几关(1起)；zone=主题索引=(level-1)%5
  zoneTime: 0, zoneLimit: 0,
  boss: null, bossSpawned: false,
  enemies: [], bullets: [], projectiles: [], gates: [], parts: [], texts: [],
  kills: 0, gold: 0, diamonds: 0, dice: 0,
  mods: { gate: [], items: [], stage: [] },
  stageRunes: [],
  player: { x: 0, hp: 500, iframes: 0, fireTimer: 0, regenTimer: 0, invuln: 0 },
  targetX: 0, dragging: false,
  stats: null, agg: null,
  gateTimer: 0, gateCount: 0, activeGate: null,
  holyCd: 0, holyBuff: 0, blood: 0,
  runTime: 0, bossesKilled: 0,
  lastClear: null,
  tunerOpen: false,
  shake: 0, flash: 0,
  echoIdx: 0
};
G.echoes = [];
window.__GAME__ = G;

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

function equippedWeapon() {
  const def = cfg.weapons.find(w => w.id === SAVE.equipped) || cfg.weapons[0];
  const grade = clamp((SAVE.weapons && SAVE.weapons[def.id]) | 0, 0, 6);
  return { def, grade };
}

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
  ['gate', 'items', 'stage'].forEach(m => (G.mods[m] || []).forEach(md => apply(md.fx)));

  const w = equippedWeapon();
  const gm = cfg.grades.mult[w.grade] || 1;
  const weaponDmg = w.def.dmg * gm * (cfg.tune.weaponDmgMult || 1);
  const weaponFr = w.def.fr * (cfg.tune.weaponFrMult || 1);

  const hpMax = Math.max(50, b.hp + agg.hpFlat);
  let armor = (b.armor + agg.armor) * (1 + agg.armorPct);
  const weight = agg.weight;
  const wPen = weight >= 0 ? Math.min(0.45, weight * 0.006) : Math.max(-0.2, weight * 0.006);
  const movePen = agg.weightIgnoresMove ? 1 : (weight >= 0 ? (1 - Math.min(0.4, weight * 0.004)) : 1);
  let dmg = (weaponDmg + agg.dmgFlat) * (1 + agg.dmgPct);
  let fr = weaponFr * (1 + agg.frPct) * (1 - wPen);
  if (G.blood > 0) fr *= 1 + agg.bloodFr;
  if (G.holyBuff > 0) fr *= 1 + agg.holyBuffFr;
  if (agg.frOsc > 0) {
    const p = agg.frOscPeriod || 4;
    fr *= 1 + agg.frOsc * Math.sin((G.time / p) * Math.PI * 2) * 0.5;
  }
  if (G.player.hp > 0 && G.player.hp / hpMax < 0.3) { dmg *= 1 + agg.lowHpDmg; armor += agg.lowHpArmor; }
  // NaN 防护：任何来源的非法数值都回退到基础值，避免血条 NaN / 敌人打不死
  if (!isFinite(dmg) || dmg < 0) dmg = 10;
  if (!isFinite(fr) || fr <= 0) fr = 4;
  if (!isFinite(hpMax) || hpMax <= 0) hpMax = 500;
  if (!isFinite(armor) || armor < 0) armor = 0;
  if (!isFinite(b.regen + agg.regen)) agg.regen = 0;
  G.agg = agg;
  G.stats = {
    hpMax, armor, regen: b.regen + agg.regen, dmg, fr,
    move: b.moveSpeed * (1 + agg.movePct) * movePen,
    pierce: (w.def.pierce || 0) + agg.pierce, burst: agg.burst, side: agg.side, frontDmg: agg.frontDmg,
    pellets: w.def.pellets || 1, spread: w.def.spread || 0,
    weaponColor: w.def.color, weaponGrade: w.grade, weaponId: w.def.id, weaponName: w.def.name,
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
    bulletSpeedPct: agg.bulletSpeedPct, gemDouble: agg.gemDouble, dotImmune: agg.dotImmune,
    enemyHpPct: agg.enemyHpPct, goldPct: agg.goldPct, weight
  };
  if (G.player.hp > hpMax) G.player.hp = hpMax;
}

/* ---------------- 运行流程（第 N 关） ---------------- */
function theme() { return cfg.zones[(G.level - 1) % cfg.zones.length]; }
function isMilestone(level) { return level % (cfg.levels.milestone || 5) === 0; }
function levelMul(level) { return isMilestone(level) ? (cfg.levels.hardBonus || 1.2) : 1; }
function levelDmgMul() { return Math.pow(cfg.levels.dmgPerLevel || 1.1, G.level - 1) * levelMul(G.level); }
function zoneThreat() {
  const cyc = Math.pow(cfg.levels.threatPerLevel, G.level - 1);
  return cyc * levelMul(G.level) * cfg.tune.enemyHpMult * (1 + (G.stats ? G.stats.enemyHpPct : 0));
}
function bossHpFor(level) {
  return cfg.levels.bossHpBase * Math.pow(cfg.levels.bossHpPerLevel, level - 1) * levelMul(level) * cfg.tune.enemyHpMult * (1 + (G.stats ? G.stats.enemyHpPct : 0));
}

function startLevel(level) {
  level = Math.max(1, level | 0);
  hideOverlay();
  hideResult();
  $('lobby').classList.add('hidden');
  $('hud').classList.remove('hidden');
  G.state = 'run';
  G.lobbyBanner = null;
  G.clearDone = false; G.levelClearing = false;
  G.level = level;
  G.zone = (level - 1) % cfg.zones.length;
  G.zoneTime = 0;
  G.zoneLimit = cfg.levels.durationCycle[(level - 1) % cfg.levels.durationCycle.length] * cfg.tune.durationMult;
  G.gateTimer = 0; G.gateCount = 0; G.spawnTimer = 0.6;
  G.kills = 0; G.gold = 0;
  G.banned = [];
  G.dice = cfg.gate.diceStart;
  G.enemies.forEach(e => removeEnemy(e)); G.enemies = [];
  G.bullets.forEach(b => { b.active = false; b.mesh.visible = false; });
  G.projectiles.forEach(p => { p.active = false; p.mesh.visible = false; });
  if (G.activeGate) removeGate(G.activeGate);
  G.activeGate = null;
  G.parts.forEach(p => scene.remove(p.mesh)); G.parts = [];
  G.echoes = [];
  G.mods = { gate: [], items: [], stage: [] };
  G.stageRunes = [];
  G.player = { x: 0, iframes: 0, fireTimer: 0, regenTimer: 0, invuln: 0, hp: 1 };
  G.holyCd = 0; G.holyBuff = 0; G.blood = 0;
  G.boss = null; G.bossSpawned = false;
  G.runTime = 0; G.bossesKilled = 0;
  G.dragging = false; G.targetX = 0;
  recompute();
  G.player.hp = G.stats.hpMax;
  updateHud(true);
}

function settleRunGold() {
  if (G.gold > 0) { SAVE.gold += G.gold; G.gold = 0; }
  saveGame();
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
  if (!e.type) { e.dead = true; if (e.mesh) removeEnemy(e); return; }
  if (e.type.id === 'reviver' && !e.revived) {
    e.revived = true; e.hp = e.hpMax * 0.5;
    if (e.mesh) e.mesh.scale.multiplyScalar(1.08);
    addToast(e.type.name + ' 复活!', '#ff9f6b');
    return;
  }
  e.dead = true; G.kills++;
  const p = enemyPos(e);
  let gold = e.gold * (1 + (G.stats.goldPct || 0)) * cfg.tune.goldMult;
  G.gold += gold;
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
  let d = Number(dmg);
  if (!isFinite(d) || d < 0) d = 0;
  if (e.shield > 0) { e.shield--; d = 1; }
  if (e === G.boss && G.stats.damocles > 0) d += (G.stats.armor || 0) * G.stats.damocles * 0.3;
  if (!opts.noScar && G.stats.scarDmg > 0 && G.stats.scarHits > 0) {
    e.hitCount = (e.hitCount || 0) + 1;
    if (e.hitCount % G.stats.scarHits === 0) d += G.stats.scarDmg;
  }
  if (G.stats.frontDmg > 0 && Math.abs((e.x || 0) - G.player.x) < 1.1) d += G.stats.frontDmg;
  if (cfg.tune.onehit) d = isFinite(e.hp) ? e.hp : (e.hpMax || 0);
  if (!isFinite(e.hp)) e.hp = isFinite(e.hpMax) ? e.hpMax : 1;
  e.hp -= d; e.flash = 0.09;
  if (!isFinite(e.hp)) e.hp = 1;                       // 防 NaN 卡死（血条消失但 BOSS 不死）
  if (e.mesh && e.mesh.material && 'emissiveIntensity' in e.mesh.material) e.mesh.material.emissiveIntensity = 1.2;
  if (G.stats.echoPct > 0 && !opts.noEcho) G.echoes.push({ e, dmg: d * G.stats.echoPct, t: G.stats.echoDelay });
  if (!e.dots) e.dots = [];
  if (!opts.noDot) {
    if (G.stats.burnDmg > 0 && e.dots.length < 10) e.dots.push({ dmg: G.stats.burnDmg, ticks: G.stats.burnTicks, interval: G.stats.burnInterval, t: 0, color: 'burn' });
    if (G.stats.poisonDmg > 0 && e.dots.length < 10) e.dots.push({ dmg: G.stats.poisonDmg, ticks: G.stats.poisonTicks, interval: G.stats.poisonInterval, t: 0, color: 'poison' });
  }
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
  mesh.mesh.material = opts.holy ? holyBulletMat : (opts.mat || bulletMat);
  mesh.dmg = dmg; mesh.pierce = pierce; mesh.hit = []; mesh.hitBoss = false; mesh.holy = !!opts.holy;
  mesh.vx = opts.vx || 0;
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
  const baseX = s.portal ? rnd(-5, 5) : G.player.x;
  const mat = silver ? null : weaponMats[s.weaponId];
  const speed = 80 * (1 + (s.bulletSpeedPct || 0));
  const pellets = Math.max(1, s.pellets || 1), spread = s.spread || 0;
  for (let i = 0; i < pellets; i++) {
    const off = pellets > 1 ? (i - (pellets - 1) / 2) : 0;
    const ang = off * spread;
    fireBullet(baseX + off * 0.16, z, dmg, pierce, { vx: Math.sin(ang) * speed, mat, width: silver ? 2 : (pellets > 1 ? 0.8 : 1) });
  }
  for (let i = 1; i <= s.burst; i++) fireBullet(baseX + rnd(-0.15, 0.15), z - i * 0.4, dmg, pierce, { mat });
  for (let i = 1; i <= s.side; i++) {
    const off = 0.9 + i * 0.5;
    fireBullet(clamp(G.player.x - off, -5.6, 5.6), z + 0.3, dmg * 0.5, Math.max(0, pierce - 1), { mat });
    fireBullet(clamp(G.player.x + off, -5.6, 5.6), z + 0.3, dmg * 0.5, Math.max(0, pierce - 1), { mat });
  }
  if (s.shadow > 0) fireBullet(-baseX, z, dmg * s.shadow, 0, { mat });
}

/* ---------------- 门（3D 实体二选一） ---------------- */
function makeGatePanel(o, color, left, kindLabel) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(6,12,24,0.88)';
  g.beginPath(); g.roundRect(8, 8, 624, 496, 30); g.fill();
  g.strokeStyle = color; g.lineWidth = 10;
  g.beginPath(); g.roundRect(8, 8, 624, 496, 30); g.stroke();
  g.fillStyle = color; g.font = 'bold 36px "Noto Sans SC",sans-serif'; g.textAlign = 'center';
  g.fillText((left ? '← 左侧' : '右侧 →') + ' · ' + kindLabel, 320, 78);
  g.fillStyle = '#eaf6ff'; g.font = 'bold 92px "Noto Sans SC",sans-serif';
  g.fillText(o.name, 320, 215);
  g.fillStyle = '#bfe8ff'; g.font = 'bold 42px "Noto Sans SC",sans-serif';
  const desc = o.desc || '';
  g.fillText(desc.slice(0, 16), 320, 305);
  if (desc.length > 16) g.fillText(desc.slice(16, 32), 320, 362);
  g.fillStyle = '#7f9ec4'; g.font = '28px "Noto Sans SC",sans-serif';
  g.fillText('穿过这扇门即选择', 320, 445);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function updateGateBanner() {
  const b = $('gateBanner');
  if (!G.activeGate) { b.classList.add('hidden'); return; }
  const [a, c] = G.activeGate.panels.map(p => p.opt);
  b.classList.remove('hidden');
  b.innerHTML = `<div class="gp"><div class="dir">← 左侧</div><div class="gn">${a.name}</div><div class="gd">${a.desc || ''}</div></div>` +
    `<div class="gp right"><div class="dir">右侧 →</div><div class="gn">${c.name}</div><div class="gd">${c.desc || ''}</div></div>`;
}

function buildGateOptions(kind) {
  if (kind === 'stat') {
    const pool = cfg.gate.stats.slice().sort(() => Math.random() - 0.5);
    return [Object.assign({ kind: 'stat' }, pool[0]), Object.assign({ kind: 'stat' }, pool[1])];
  }
  const z = cfg.zones[G.zone];
  const banned = G.banned || [];
  const pool = cfg.runes.filter(r => z.pool.indexOf(r.pool) >= 0 && banned.indexOf(r.id) < 0);
  const shuffled = pool.slice().sort(() => Math.random() - 0.5);
  return [Object.assign({ kind: 'rune' }, shuffled[0]), Object.assign({ kind: 'rune' }, shuffled[1])].filter(o => o && o.name);
}

function createGate(kind) {
  const group = new THREE.Group();
  const opts = buildGateOptions(kind);
  const colors = [0x2f7bff, 0xff5fa8];
  const kindLabel = kind === 'rune' ? '符文' : '属性强化';
  const panels = [];
  opts.forEach((o, i) => {
    const side = i === 0 ? -1 : 1;
    const tex = makeGatePanel(o, i === 0 ? '#67e8ff' : '#ff9fd0', i === 0, kindLabel);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.6),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    panel.position.set(side * 3.1, 2.45, 0); group.add(panel);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(5.8, 4.6)),
      new THREE.LineBasicMaterial({ color: colors[i], transparent: true, opacity: 0.9 }));
    edge.position.copy(panel.position); group.add(edge);
    panels.push({ panel, edge, tex, opt: o, side });
  });
  group.position.set(0, 0, -cfg.gate.approach);
  scene.add(group);
  G.activeGate = { group, panels, kind, z: -cfg.gate.approach };
  $('rerollBtn').classList.remove('hidden');
  updateRerollBtn();
  updateGateBanner();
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
  g.panels.forEach(p => { p.tex.dispose(); p.panel.material.dispose(); p.edge.material.dispose(); });
  G.activeGate = null;
  $('rerollBtn').classList.add('hidden');
  updateGateBanner();
}

function rerollGate() {
  if (!G.activeGate) return;
  if (G.dice <= 0) { addToast('骰子不足', '#ff8f8f'); return; }
  G.dice--;
  const g = G.activeGate;
  const opts = buildGateOptions(g.kind);
  const kindLabel = g.kind === 'rune' ? '符文' : '属性强化';
  g.panels.forEach((p, i) => {
    const o = opts[i];
    p.opt = o;
    p.tex.dispose();
    p.tex = makeGatePanel(o, i === 0 ? '#67e8ff' : '#ff9fd0', i === 0, kindLabel);
    p.panel.material.map = p.tex;
    p.panel.material.needsUpdate = true;
  });
  addToast('已重随', '#9fd0ff');
  updateRerollBtn();
  updateGateBanner();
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
  const b = theme().boss;
  const hpMax = bossHpFor(G.level);
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1),
    new THREE.MeshStandardMaterial({ color: 0xb06bff, emissive: 0x5b2a8f, emissiveIntensity: 0.6, roughness: 0.4, metalness: 0.4 }));
  body.position.y = 4.2; group.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.14, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0xff7bd0, transparent: true, opacity: 0.7 }));
  ring.position.y = 4.2; ring.rotation.x = Math.PI / 2; group.add(ring);
  group.position.set(0, 0, -52);
  scene.add(group);
  G.boss = { mesh: group, body, ring, name: b.name, hp: hpMax, hpMax, contact: b.contact * levelDmgMul(),
    attackCd: b.attackCd, attackTimer: 2.0, patterns: b.patterns, pi: 0, phase: 0, sway: 0, x: 0, z: -52, dots: [], dead: false };
  G.bossSpawned = true;
  addToast(b.name + ' 出现！', '#ff8f6b');
}

function updateBoss(dt) {
  const b = G.boss; if (!b) return;
  if (!isFinite(b.hp)) b.hp = isFinite(b.hpMax) ? b.hpMax : 1;   // 血量异常时恢复满血，避免血条消失且打不死
  b.sway += dt;
  b.x = Math.sin(b.sway * 0.6) * 3.0;
  b.mesh.position.x = b.x;
  b.mesh.position.z = b.z;
  b.ring.rotation.z += dt * 1.6;
  if (b.hp < b.hpMax * 0.5 && b.phase === 0) { b.phase = 1; b.attackCd *= 0.85; addToast('Boss 二阶段', '#ff8f6b'); }
  b.attackTimer -= dt;
  if (b.attackTimer <= 0) {
    b.attackTimer = b.attackCd;
    const mul = levelDmgMul();
    const p = b.patterns[b.pi % b.patterns.length]; b.pi++;
    if (p.kind === 'radial') {
      for (let i = 0; i < p.n; i++) {
        const a = (i / Math.max(1, p.n - 1) - 0.5) * 1.1;
        spawnProjectile(b.x, 4.2, b.z + 2, Math.sin(a) * p.speed, p.speed, p.dmg * mul, true);
      }
    } else if (p.kind === 'aimed') {
      for (let i = 0; i < p.n; i++) {
        const dx = G.player.x - b.x + (i - (p.n - 1) / 2) * 0.7, dz = cfg.player.z - b.z;
        const L = Math.hypot(dx, dz) || 1;
        spawnProjectile(b.x, 4.2, b.z + 2, dx / L * p.speed, dz / L * p.speed, p.dmg * mul, true);
      }
    } else if (p.kind === 'summon') {
      for (let i = 0; i < p.n; i++) spawnEnemy(p.type, b.x + rnd(-2.5, 2.5), b.z + 4);
    }
  }
}

function bossDie() {
  const b = G.boss;
  if (!b || b.dead) return;
  b.dead = true;
  burstParts(b.x, 4, b.z, 0xffd36b, 30);
  scene.remove(b.mesh);
  b.mesh.traverse(o => { if (o.material) o.material.dispose(); });
  G.boss = null; G.bossSpawned = true;
  const bg = cfg.levels.bossGold * cfg.tune.goldMult;
  G.gold += bg;
  G.bossesKilled++;
  addToast('Boss 击破！+' + bg + ' 金', '#ffd36b');
  clearLevel();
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
  if (G.player.hp <= 0) die();
}

function die() {
  G.player.hp = 0;
  const lv = G.level, gold = Math.round(G.gold), kills = G.kills, time = Math.round(G.runTime);
  const eq = equippedWeapon();
  settleRunGold();
  G.deathGold = gold;
  showResult('fail', { level: lv, milestone: isMilestone(lv), gold, kills, time, weapon: weaponLabel(eq) });
}

/* ---------------- 通关结算（停在结算界面，由玩家选择 返回大厅 / 继续下一关） ---------------- */
function clearLevel() {
  if (G.clearDone) return;
  G.clearDone = true;
  const lv = G.level, milestone = isMilestone(lv);
  const gems = milestone ? cfg.levels.diamondMilestone : cfg.levels.diamondNormal;
  const gold = Math.round(G.gold), kills = G.kills, time = Math.round(G.runTime);
  const eq = equippedWeapon();
  try {
    SAVE.diamonds += gems;
    SAVE.cleared = Math.max(SAVE.cleared, lv);
    SAVE.gold += G.gold; G.gold = 0;
    saveGame();
    G.player.hp = Math.max(G.player.hp, 1);
    showResult('clear', { level: lv, milestone, gems, gold, kills, time, weapon: weaponLabel(eq) });
  } catch (err) {
    G.errors.push('clearLevel: ' + (err && err.stack || err));
    try { showResult('clear', { level: lv, milestone, gems, gold, kills, time, weapon: weaponLabel(eq) }); } catch (e2) { G.state = 'lobby'; G.overlayOpen = false; }
  }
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

/* ---------------- 大厅（主界面 + 底部导航切独立界面） ---------------- */
function gachaStacks() { return Math.min(cfg.gacha.maxStacks, Math.floor((SAVE.cleared || 0) / (cfg.levels.milestone || 5))); }
function gachaRates() {
  const b = cfg.gacha.base, p = cfg.gacha.per5, st = gachaStacks();
  const r = {
    blue: b.blue + p.blue * st,
    purple: b.purple + p.purple * st,
    orange: b.orange + p.orange * st,
    red: b.red + p.red * st,
    rainbow: b.rainbow + p.rainbow * st,
    darkgold: b.darkgold || 0
  };
  r.white = Math.max(0, 100 - r.blue - r.purple - r.orange - r.red - r.rainbow - r.darkgold);
  return r;
}
function weaponPreview(def, grade) {
  const gm = cfg.grades.mult[grade] || 1;
  return { dmg: +(def.dmg * gm).toFixed(1), fr: def.fr, dps: +(def.dmg * gm * def.fr).toFixed(0) };
}
function nextLevel() { return (SAVE.cleared | 0) + 1; }
function currentAvatar() { return (cfg.profile.avatars || [])[clamp(SAVE.avatar | 0, 0, (cfg.profile.avatars || []).length - 1)] || { icon: '🗡️', bg: '#2f7bff' }; }
const escHtml = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function weaponLabel(eq) { return eq.def.name + ' · ' + GRADE_NAMES[eq.grade]; }

function enterLobby(opts = {}) {
  G.state = 'lobby';
  G.overlayOpen = false;
  hideOverlay();
  hideResult();
  $('hud').classList.add('hidden');
  $('lobby').classList.remove('hidden');
  G.lobbyTab = opts.tab || 'home';
  if (opts.selected) G.selectedLevel = clamp(opts.selected | 0, 1, nextLevel());
  if (!G.selectedLevel) G.selectedLevel = nextLevel();
  G.lobbyBanner = opts.banner || null;
  recompute();
  renderLobby();
}
// 兼容旧调用
function showLobby() { enterLobby({ tab: 'home' }); }

function renderLobby() {
  const nl = nextLevel();
  G.selectedLevel = clamp(G.selectedLevel || nl, 1, nl);
  const av = currentAvatar();
  setText('lbName', SAVE.name || cfg.profile.defaultName);
  $('lbAvatar').textContent = av.icon;
  $('lbAvatar').style.background = av.bg;
  setText('lbGold', Math.round(SAVE.gold));
  setText('lbDia', Math.round(SAVE.diamonds));
  const tab = G.lobbyTab || 'home';
  document.querySelectorAll('#lbNav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const bn = $('lbBanner');
  if (G.lobbyBanner && tab === 'home') {
    bn.className = 'lb-banner ' + (G.lobbyBanner.type === 'fail' ? 'fail' : 'ok');
    bn.innerHTML = `<b>${G.lobbyBanner.title}</b><span>${G.lobbyBanner.text}</span>`;
  } else bn.className = 'lb-banner hidden';
  const view = $('lbView');
  view.className = 'lb-view' + (tab === 'home' ? '' : ' sheet-view');
  view.scrollTop = 0;
  if (tab === 'home') view.innerHTML = homeHtml(nl);
  else if (tab === 'adventure') view.innerHTML = `<div class="sheet-head"><div class="sh-t">选择关卡</div><div class="sh-s">已通过 ${SAVE.cleared} 关 · 可挑战到 ${levelName(nl)}</div></div>` + adventureHtml(nl);
  else if (tab === 'weapons') view.innerHTML = `<div class="sheet-head"><div class="sh-t">选择武器</div><div class="sh-s">5 种武器 × 7 品阶 · 金币强化</div></div>` + weaponsHtml();
  else if (tab === 'gacha') view.innerHTML = `<div class="sheet-head"><div class="sh-t">抽取武器</div><div class="sh-s">钻石抽奖 · 每通过 5 关概率累计上调</div></div>` + gachaHtml();
  else view.innerHTML = `<div class="sheet-head"><div class="sh-t">角色</div><div class="sh-s">昵称 / 头像 / 存档</div></div>` + profileHtml();
  bindLobby();
}

/* ----- 主界面 ----- */
function homeHtml(nl) {
  const sel = nl;
  const ms = isMilestone(sel);
  const eq = equippedWeapon(), eqv = weaponPreview(eq.def, eq.grade);
  const dur = cfg.levels.durationCycle[(sel - 1) % cfg.levels.durationCycle.length];
  return `<div class="home-wrap">
    <div class="home-spacer"></div>
    <div class="home-card">
      <div class="hc-eyebrow">下一关</div>
      <div class="hc-title">${levelName(sel)} ${ms ? '<span class="tag-hard">强化关 · 难度+20%</span>' : ''}</div>
      <div class="hc-sub">主题「${cfg.zones[(sel - 1) % cfg.zones.length].name}」 · 通关 <b>${ms ? cfg.levels.diamondMilestone : cfg.levels.diamondNormal} 钻石</b> · 约 ${Math.round(dur / 60 * 10) / 10} 分钟</div>
      <div class="hc-row"><span>${eq.def.name} <b class="gtext ${gradeClass(eq.grade)}">${GRADE_NAMES[eq.grade]}</b> · DPS <b>${eqv.dps}</b></span><span>已通过 <b>${SAVE.cleared}</b> 关</span></div>
      <div class="ov-row" style="margin-top:10px"><button class="btn primary big" id="home_start">进入 ${levelName(sel)} →</button></div>
      <button class="btn small hc-more" data-go="adventure">选择其他关卡</button>
      <div class="home-quick">
        <button class="btn small" data-go="weapons">🔫 强化武器</button>
        <button class="btn small" data-go="gacha">🎁 抽武器</button>
      </div>
    </div>
  </div>`;
}

function adventureHtml(nl) {
  const sel = G.selectedLevel;
  const eq = equippedWeapon(), eqv = weaponPreview(eq.def, eq.grade);
  let chips = '';
  for (let n = 1; n <= nl; n++) {
    const ms = isMilestone(n);
    chips += `<button class="lvchip ${n === sel ? 'on' : ''} ${ms ? 'ms' : ''}" data-lv="${n}">${levelName(n)}${ms ? '<i>+20%</i>' : ''}</button>`;
  }
  const dur = cfg.levels.durationCycle[(sel - 1) % cfg.levels.durationCycle.length];
  return `<div class="adv-hero ${isMilestone(sel) ? 'hard' : ''}">
      <div class="ah-l">准备挑战</div>
      <div class="ah-m">${levelName(sel)} ${isMilestone(sel) ? '<span class="tag-hard">强化关 · 难度+20%</span>' : ''}</div>
      <div class="ah-s">主题「${cfg.zones[(sel - 1) % cfg.zones.length].name}」 · 通关奖励 <b>${isMilestone(sel) ? cfg.levels.diamondMilestone : cfg.levels.diamondNormal} 钻石</b> + 金币 · 约 ${Math.round(dur / 60 * 10) / 10} 分钟</div>
    </div>
    <div class="sec-title">选择关卡（已通过 ${SAVE.cleared} 关 · 可挑战到 ${levelName(nl)}）</div>
    <div class="lvchips">${chips}</div>
    <div class="ov-note" style="margin-top:4px">重复通关同样发放钻石；每 5 关为强化关：敌人 +20%，通关 100 钻石。</div>
    <div class="sec-title">当前装备</div>
    <div class="weapon-strip">
      <span>${eq.def.name} <b class="gtext ${gradeClass(eq.grade)}">${GRADE_NAMES[eq.grade]}</b></span>
      <span>伤害 <b>${eqv.dmg}</b></span><span>射速 <b>${eqv.fr.toFixed(2)}</b></span><span>DPS <b>${eqv.dps}</b></span>
      ${eq.def.pierce ? `<span>穿透 <b>${eq.def.pierce}</b></span>` : ''}${eq.def.pellets > 1 ? `<span>弹丸 <b>${eq.def.pellets}</b></span>` : ''}
    </div>
    <div class="ov-row" style="margin-top:12px"><button class="btn primary big" id="lb_start">进入 ${levelName(sel)} →</button></div>
    <div class="ov-note">提示：先去「选择武器」用金币强化、去「抽取武器」用钻石抽高阶武器，再进关更稳。</div>`;
}

function weaponsHtml() {
  const eq = equippedWeapon();
  const wrows = cfg.weapons.map(w => {
    const owned = SAVE.weapons[w.id] !== undefined;
    const g = owned ? SAVE.weapons[w.id] : -1;
    const gm = owned ? cfg.grades.mult[g] : 1;
    const canEnh = owned && g < 6;
    const cost = canEnh ? cfg.enhance.costs[g + 1] : 0;
    const eqp = SAVE.equipped === w.id;
    return `<div class="wrow ${eqp ? 'eqp' : ''}">
      <div class="winfo">
        <div class="wname">${w.name} ${owned ? `<span class="gchip ${gradeClass(g)}">${GRADE_NAMES[g]}</span>` : '<span class="gchip unowned">未拥有</span>'}</div>
        <div class="wdesc">${w.desc} · 伤害 ${(w.dmg * gm).toFixed(0)} · 射速 ${w.fr.toFixed(1)}${w.pierce ? ' · 穿透 ' + w.pierce : ''}${w.pellets > 1 ? ' · ' + w.pellets + ' 发' : ''}</div>
      </div>
      <div class="wbtns">
        ${owned ? (eqp ? '<button class="btn small" disabled>已装备</button>' : `<button class="btn small" data-equip="${w.id}">装备</button>`) : ''}
        ${owned ? `<button class="btn small ${canEnh && SAVE.gold >= cost ? 'primary' : ''}" data-enh="${w.id}" ${canEnh ? '' : 'disabled'}>${canEnh ? '强化 ' + cost + '金' : '已满阶'}</button>` : ''}
      </div>
    </div>`;
  }).join('');
  return `<div class="sec-title" style="margin-top:0">当前武器（${eq.def.name} · ${GRADE_NAMES[eq.grade]}）</div>
    <div class="weapon-strip">
      <span>伤害 <b>${(eq.def.dmg * cfg.grades.mult[eq.grade]).toFixed(1)}</b></span><span>射速 <b>${eq.def.fr.toFixed(2)}</b></span>
      <span>DPS <b>${(eq.def.dmg * cfg.grades.mult[eq.grade] * eq.def.fr).toFixed(0)}</b></span>
      ${eq.def.pierce ? `<span>穿透 <b>${eq.def.pierce}</b></span>` : ''}${eq.def.pellets > 1 ? `<span>弹丸 <b>${eq.def.pellets}</b></span>` : ''}
    </div>
    <div class="sec-title">武器收藏（5 种 × 7 品阶 · 金币强化）</div>${wrows}
    <div class="ov-note" style="margin-top:8px">强化价格：蓝 300 / 紫 800 / 橙 2000 / 红 5000 / 七彩 12000 / 暗金 30000 金币。抽到重复或更低品阶会折算金币（20/60/150/300/600/1200/5000）。</div>`;
}

function gachaHtml() {
  const r = gachaRates(), st = gachaStacks();
  const rateRows = [['白', r.white, '#e8eefc'], ['蓝', r.blue, '#4fa8ff'], ['紫', r.purple, '#b06bff'], ['橙', r.orange, '#ff9f43'], ['红', r.red, '#ff4d5a'], ['七彩', r.rainbow, '#ffd36b'], ['暗金', r.darkgold, '#d4af37']]
    .map(x => `<div class="rate"><span style="color:${x[2]}">${x[0]}</span><b style="color:${x[2]}">${x[1].toFixed(3)}%</b></div>`).join('');
  let res = '';
  if (G.lastPull) {
    const cards = G.lastPull.results.map(o => `<div class="pull ${gradeClass(o.grade)} ${o.dup ? 'dup' : ''}"><div class="pull-g">${GRADE_NAMES[o.grade]}</div><div class="pull-n">${o.def.name}</div><div class="pull-s">${o.dup ? '重复 → +' + o.dup + ' 金' : (o.upgraded ? '品阶提升！' : '新武器！')}</div></div>`).join('');
    res = `<div class="pull-res"><div class="pr-h">本次抽奖 · 花费 ${G.lastPull.cost} 钻石${G.lastPull.gained ? ' · 重复转化 +' + G.lastPull.gained + ' 金币' : ''}</div><div class="pulls">${cards}</div></div>`;
  }
  return `<div class="gacha-box" style="margin-top:0">
      <div class="pr-h" style="margin-bottom:8px">当前概率（已通过 ${SAVE.cleared} 关 · 每 5 关升 1 层 · ${st}/${cfg.gacha.maxStacks} 层）</div>
      <div class="rates">${rateRows}</div>
      <div class="ov-row"><button class="btn" id="gacha1">单抽 200 💎</button><button class="btn primary" id="gacha10">十连 1800 💎</button></div>
      <div class="ov-note" style="margin-top:6px">每通过 5 关：蓝 +2%、紫 +1%、橙 +0.5%、红 +0.3%、七彩 +0.1%，全部从白色里扣；暗金 0.001% 固定。当前已生效 <b>${st}</b> 层。</div>
    </div>${res}
    ${G.lastPull ? '' : '<div class="ov-note" style="margin-top:10px">抽到更高品阶会直接替换；相同或更低折算为金币。</div>'}`;
}

function profileHtml() {
  const av = currentAvatar();
  const avs = cfg.profile.avatars.map((a, i) => `<button class="avopt ${i === (SAVE.avatar | 0) ? 'on' : ''}" data-av="${i}" style="background:${a.bg}">${a.icon}</button>`).join('');
  return `<div class="prof-row">
      <div class="prof-av" style="background:${av.bg}">${av.icon}</div>
      <div class="prof-edit">
        <div class="sec-title" style="margin-top:0">昵称（最多 12 字）</div>
        <div class="name-row"><input id="lbNameInput" maxlength="12" value="${escHtml(SAVE.name)}" placeholder="输入昵称"><button class="btn small primary" id="lbNameSave">保存</button></div>
      </div>
    </div>
    <div class="sec-title">选择头像</div>
    <div class="avgrid">${avs}</div>
    <div class="ov-note">昵称与头像会显示在大厅左上角，并保存在本地存档。</div>
    <div class="sec-title">冒险概况</div>
    <div class="stat-grid">
      <span>已通过 <b>${SAVE.cleared}</b> 关</span><span>金币 <b>${Math.round(SAVE.gold)}</b></span>
      <span>钻石 <b>${Math.round(SAVE.diamonds)}</b></span><span>已收集武器 <b>${Object.keys(SAVE.weapons).length}/5</b></span>
    </div>
    <div class="ov-row" style="margin-top:12px"><button class="btn small" id="lbTuner">⚙ 调参面板</button><button class="btn small warn" id="lbReset">重置存档</button></div>`;
}

function bindLobby() {
  const view = $('lbView');
  view.querySelectorAll('[data-go]').forEach(el => { el.onclick = () => { G.lobbyTab = el.dataset.go; renderLobby(); }; });
  const hs = $('home_start'); if (hs) hs.onclick = () => startLevel(nextLevel());
  view.querySelectorAll('[data-lv]').forEach(el => { el.onclick = () => { G.selectedLevel = +el.dataset.lv; renderLobby(); }; });
  const sb = $('lb_start'); if (sb) sb.onclick = () => startLevel(clamp(G.selectedLevel || nextLevel(), 1, nextLevel()));
  view.querySelectorAll('[data-equip]').forEach(el => { el.onclick = () => equipWeapon(el.dataset.equip); });
  view.querySelectorAll('[data-enh]').forEach(el => { el.onclick = () => enhanceWeapon(el.dataset.enh); });
  const g1 = $('gacha1'); if (g1) g1.onclick = () => doGacha(1);
  const g10 = $('gacha10'); if (g10) g10.onclick = () => doGacha(10);
  const ns = $('lbNameSave'); if (ns) ns.onclick = () => { saveName($('lbNameInput').value); G.lobbyBanner = { type: 'ok', title: '昵称已保存', text: '你好，' + SAVE.name }; G.lobbyTab = 'home'; renderLobby(); };
  const ni = $('lbNameInput'); if (ni) ni.onkeydown = e => { if (e.key === 'Enter') { saveName(ni.value); G.lobbyBanner = { type: 'ok', title: '昵称已保存', text: '你好，' + SAVE.name }; G.lobbyTab = 'home'; renderLobby(); } };
  view.querySelectorAll('[data-av]').forEach(el => { el.onclick = () => { SAVE.avatar = +el.dataset.av; saveGame(); renderLobby(); }; });
  const tn = $('lbTuner'); if (tn) tn.onclick = () => toggleTuner();
  const rs = $('lbReset'); if (rs) rs.onclick = () => {
    if (!confirm('重置存档：清空金币/钻石/武器/关卡进度/昵称头像，恢复初始 100000 钻石？')) return;
    SAVE = deepClone(SAVE_DEFAULT); saveGame(); G.selectedLevel = 1; G.lastPull = null;
    enterLobby({ tab: 'home', banner: { type: 'ok', title: '存档已重置', text: '已恢复 100,000 钻石与初始武器' } });
  };
}

function saveName(v) {
  v = String(v || '').trim().slice(0, 12);
  SAVE.name = v || (cfg.profile.defaultName || '逐罪者');
  saveGame();
}

function equipWeapon(id) {
  if (SAVE.weapons[id] === undefined) return;
  SAVE.equipped = id; saveGame();
  addToast('已装备 ' + cfg.weapons.find(w => w.id === id).name, '#67e8ff');
  renderLobby();
}

function enhanceWeapon(id) {
  const def = cfg.weapons.find(w => w.id === id);
  if (!def || SAVE.weapons[id] === undefined) return;
  const g = SAVE.weapons[id];
  if (g >= 6) { addToast('已是暗金满阶', '#ffd36b'); return; }
  const cost = cfg.enhance.costs[g + 1];
  if (SAVE.gold < cost) { addToast('金币不足（需要 ' + cost + '）', '#ff8f8f'); return; }
  SAVE.gold -= cost;
  SAVE.weapons[id] = g + 1;
  saveGame();
  addToast(def.name + ' 强化至 ' + GRADE_NAMES[g + 1] + '！', GRADE_COLORS[g + 1]);
  renderLobby();
}

function doGacha(n) {
  const cost = n >= 10 ? cfg.gacha.tenCost : cfg.gacha.singleCost * n;
  if (SAVE.diamonds < cost) { addToast('钻石不足（需要 ' + cost + '）', '#ff8f8f'); return; }
  SAVE.diamonds -= cost;
  const r = gachaRates();
  const probs = [r.white, r.blue, r.purple, r.orange, r.red, r.rainbow, r.darkgold];
  const results = [];
  let gainedGold = 0;
  for (let i = 0; i < n; i++) {
    let roll = Math.random() * 100, grade = 0;
    for (let k = 0; k < probs.length; k++) { roll -= probs[k]; if (roll <= 0) { grade = k; break; } }
    const def = pick(cfg.weapons);
    const owned = SAVE.weapons[def.id] !== undefined ? SAVE.weapons[def.id] : -1;
    let outcome;
    if (grade > owned) {
      SAVE.weapons[def.id] = grade;
      outcome = { def, grade, upgraded: owned >= 0, dup: 0 };
    } else {
      const g = cfg.gacha.dupGold[grade] || 0;
      SAVE.gold += g; gainedGold += g;
      outcome = { def, grade, upgraded: false, dup: g };
    }
    results.push(outcome);
  }
  saveGame();
  G.lastPull = { results, cost, gainedGold };
  G.lobbyBanner = null;
  G.lobbyTab = 'gacha';
  renderLobby();
  viewScrollTop();
}
function viewScrollTop() { const v = $('lbView'); if (v) v.scrollTop = 0; }

/* ---------------- 结算界面（打完 Boss 停留在此：返回大厅 / 继续下一关） ---------------- */
function showResult(type, data) {
  G.state = 'result';
  G.resultType = type;
  G.resultData = data;
  hideOverlay();
  $('lobby').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('result').classList.remove('hidden');
  renderResult();
}
function hideResult() {
  $('result').classList.add('hidden');
  G.resultType = null;
  G.resultData = null;
}
function renderResult() {
  const d = G.resultData || {}, type = G.resultType;
  const el = $('result');
  if (type === 'clear') {
    const nextLv = d.level + 1;
    const nextMs = isMilestone(nextLv);
    el.innerHTML = `<div class="rs-wrap">
      <div class="rs-badge ok">通关</div>
      <div class="rs-title">${levelName(d.level)} 通关！</div>
      <div class="rs-sub">${d.milestone ? '强化关（敌人 +20%）· 抽奖概率累计 +1 层' : '普通关'}</div>
      <div class="rs-rewards">
        <div class="rs-rw dia"><span>钻石</span><b>+${d.gems}</b></div>
        <div class="rs-rw gold"><span>金币</span><b>+${d.gold}</b></div>
      </div>
      <div class="rs-stats">
        <div><span>击杀</span><b>${d.kills}</b></div>
        <div><span>用时</span><b>${d.time}s</b></div>
        <div><span>武器</span><b>${escHtml(d.weapon)}</b></div>
      </div>
      <div class="rs-next">下一关：<b>${levelName(nextLv)}</b>${nextMs ? ' <span class="tag-hard">强化关 +20%</span>' : ''}<br><span>通关奖励 ${nextMs ? 100 : 50} 钻石 · 主题「${cfg.zones[(nextLv - 1) % cfg.zones.length].name}」</span></div>
      <div class="rs-btns">
        <button class="btn primary big" id="rs_continue">继续挑战 ${levelName(nextLv)} →</button>
        <button class="btn" id="rs_lobby">返回大厅</button>
      </div>
      <div class="ov-note">返回大厅可先用金币强化武器 / 用钻石抽武器，再继续。</div>
    </div>`;
    $('rs_continue').onclick = () => { hideResult(); startLevel(nextLv); };
    $('rs_lobby').onclick = () => { hideResult(); enterLobby({ tab: 'home', banner: { type: 'ok', title: `${levelName(d.level)} 通关！`, text: `+${d.gems} 钻石 · +${d.gold} 金币` } }); };
  } else {
    const lv = d.level, ms = isMilestone(lv);
    el.innerHTML = `<div class="rs-wrap">
      <div class="rs-badge fail">失败</div>
      <div class="rs-title">${levelName(lv)} 挑战失败</div>
      <div class="rs-sub">${ms ? '强化关（敌人 +20%）· ' : ''}本关金币已入账</div>
      <div class="rs-rewards">
        <div class="rs-rw gold"><span>金币</span><b>+${d.gold}</b></div>
        <div class="rs-rw"><span>钻石</span><b>+0</b></div>
      </div>
      <div class="rs-stats">
        <div><span>击杀</span><b>${d.kills}</b></div>
        <div><span>用时</span><b>${d.time}s</b></div>
        <div><span>武器</span><b>${escHtml(d.weapon)}</b></div>
      </div>
      <div class="rs-next">提示：回大厅强化武器、抽更高品阶武器后再来会轻松很多。${ms ? '<br><span>本关为强化关（难度 +20%），通关可得 100 钻石。</span>' : ''}</div>
      <div class="rs-btns">
        <button class="btn primary big" id="rs_retry">重新挑战 ${levelName(lv)} →</button>
        <button class="btn" id="rs_lobby">返回大厅</button>
      </div>
    </div>`;
    $('rs_retry').onclick = () => { hideResult(); startLevel(lv); };
    $('rs_lobby').onclick = () => { hideResult(); enterLobby({ tab: 'home', banner: { type: 'fail', title: `${levelName(lv)} 挑战失败`, text: `金币 +${d.gold} 已入账 · 去强化武器再战` } }); };
  }
}

/* ---------------- HUD ---------------- */
function setText(id, v) { const el = $(id); if (el && el.textContent !== String(v)) el.textContent = v; }
function updateHud(force) {
  if (G.state !== 'run') return;
  const lv = G.level;
  setText('zoneName', levelName(lv) + (isMilestone(lv) ? ' · 强化关+20%' : ''));
  setText('zoneTime', Math.floor(G.zoneTime) + 's');
  const s = G.stats || { hpMax: 1 };
  const safeMax = Math.max(1, isFinite(s.hpMax) ? s.hpMax : 1);
  const hpPct = clamp((isFinite(G.player.hp) ? G.player.hp : 0) / safeMax, 0, 1);
  $('hpFill').style.width = (hpPct * 100) + '%';
  setText('hpText', Math.ceil(isFinite(G.player.hp) ? G.player.hp : 0) + '/' + Math.ceil(safeMax));
  setText('stDmg', s.dmg.toFixed(1));
  setText('stFr', s.fr.toFixed(2));
  setText('stArmor', Math.round(s.armor));
  setText('stRegen', Math.round(s.regen));
  setText('stGold', Math.round(SAVE.gold + G.gold));
  setText('stDiamond', Math.round(SAVE.diamonds));
  setText('stDice', G.dice);
  const prog = G.boss ? 1 : clamp(G.zoneTime / G.zoneLimit, 0, 1);
  $('progFill').style.width = (prog * 100) + '%';
  const bb = $('bossBar');
  if (G.boss) {
    bb.classList.remove('hidden');
    setText('bossName', G.boss.name);
    const bmax = Math.max(1, isFinite(G.boss.hpMax) ? G.boss.hpMax : 1);
    const bratio = isFinite(G.boss.hp) ? clamp(G.boss.hp / bmax, 0, 1) : 0;
    $('bossFill').style.width = (bratio * 100) + '%';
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
  updateDots(dt);
  if (G.boss && G.boss.hp <= 0) bossDie();                        // 兜底：血量归零立即结算
  updateProjectiles(dt);
  updateGate(dt);
  if (G.boss) updateBoss(dt);
  // 安全兜底：Boss 已出场但对象丢失且仍在战斗 → 直接按通关结算，避免卡关
  if (G.state === 'run' && G.bossSpawned && !G.boss && !G.overlayOpen) clearLevel();

  // 回响
  if (G.echoes && G.echoes.length) {
    for (const ec of G.echoes) { ec.t -= dt; if (ec.t <= 0 && !ec.e.dead) { ec.done = true; damageEnemy(ec.e, ec.dmg, { noEcho: true }); } }
    G.echoes = G.echoes.filter(e => !e.done);
  }

  updateHud();
  renderScene(dt);
}

/* 持续伤害（火焰 / 瘟疫）：每跳对敌人或 Boss 结算，不吃护甲；同一敌人最多叠 10 层 */
function updateDots(dt) {
  const list = G.boss ? G.enemies.concat([G.boss]) : G.enemies.slice();
  for (const e of list) {
    if (!e || e.dead || !e.dots || !e.dots.length) continue;
    for (const d of e.dots) {
      d.t = (d.t || 0) + dt;
      while (d.t >= d.interval && d.ticks > 0 && !e.dead) {
        d.t -= d.interval; d.ticks--;
        if (!isFinite(d.dmg)) { d.ticks = 0; break; }
        damageEnemy(e, d.dmg, { noEcho: true, noDot: true, noText: true });
      }
    }
    if (e.dots) e.dots = e.dots.filter(d => d.ticks > 0);
  }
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
          spawnProjectile(p.x, 1.6, p.z, dx / L * 14, dz / L * 14, (t.rangedDmg || 30) * levelDmgMul(), false);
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
    if (b.vx) b.mesh.position.x += b.vx * dt;
    if (b.z < -150 || Math.abs(b.mesh.position.x) > 10) { b.active = false; b.mesh.visible = false; continue; }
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
      if (Math.abs(b.mesh.position.x - p.x) < 4.6 && p.z <= b.prevZ + 3.6 && p.z >= b.z - 3.6 && !b.hitBoss) {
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
  g.group.children.forEach(c => { c.quaternion.copy(camera.quaternion); });
  if (g.z >= cfg.player.z - 1.5) {
    const side = G.player.x < 0 ? 0 : 1;
    const opt = g.panels[side].opt;
    removeGate(g);
    applyGateOption(opt);
  }
}

/* ---------------- 渲染 ---------------- */
function renderScene(dt) {
  if (G.state === 'lobby') {
    const t = G.time * 0.28;
    camera.position.set(Math.sin(t) * 3.4, 4.0, 204.2);
    camera.lookAt(0, 2.25, 210);
    playerGroup.position.set(0, 0.02 + Math.sin(G.time * 1.5) * 0.03, 210);
    playerGroup.rotation.y = Math.sin(t * 0.8) * 0.22;
    playerGroup.visible = true;
    if (G.stats) syncGun(G.stats);
    renderer.render(scene, camera);
    return;
  }
  const px = G.player.x;
  camera.position.x += (px * 0.45 - camera.position.x) * Math.min(1, dt * 6);
  camera.position.y = 6.6 + (G.shake > 0 ? rnd(-G.shake, G.shake) : 0);
  camera.position.z = 23;
  camera.lookAt(px * 0.25, 2.2, -10);
  if (G.stats) syncGun(G.stats);
  playerGroup.position.set(G.player.x, 0, cfg.player.z);
  playerGroup.rotation.y = 0;
  playerGroup.visible = true;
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
    <div class="ov-sub">${levelName(G.level)} · 击杀 ${G.kills} · 本关金币 ${Math.round(G.gold)} · 已通过 ${SAVE.cleared} 关</div>
    <div class="ov-row"><button class="btn primary" id="pz_resume">继续</button></div>
    <div class="ov-row"><button class="btn" id="pz_restart">重开本关</button><button class="btn" id="pz_hall">回大厅（金币入账）</button></div>
    <div class="ov-row"><button class="btn small" id="pz_tuner">⚙ 调参</button></div>`);
  $('pz_resume').onclick = () => { hideOverlay(); };
  $('pz_restart').onclick = () => { hideOverlay(); startLevel(G.level); };
  $('pz_hall').onclick = () => {
    const g = Math.round(G.gold); settleRunGold();
    enterLobby({ tab: 'home', selected: G.level, banner: { type: 'ok', title: `${levelName(G.level)} 中途退出`, text: `本关金币 +${g} 已入账 · 可在大厅强化后再来` } });
  };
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
  set('t_wdmg', cfg.tune.weaponDmgMult); set('t_wfr', cfg.tune.weaponFrMult);
  set('t_hp', cfg.player.hp); set('t_armor', cfg.player.armor); set('t_regen', cfg.player.regen);
  set('t_enemyhp', cfg.tune.enemyHpMult); set('t_spawn', cfg.tune.spawnRate);
  set('t_gate', cfg.gate.interval); set('t_duration', cfg.tune.durationMult);
  set('t_gold', cfg.tune.goldMult); set('t_speed', cfg.tune.timeScale);
  $('t_god').checked = !!cfg.tune.god; $('t_onehit').checked = !!cfg.tune.onehit;
}
function applyTuner() {
  const num = (id, fb) => { const v = parseFloat($(id).value); return Number.isFinite(v) ? v : fb; };
  const d = DEFAULT;
  OVER = OVER || {};
  OVER.player = Object.assign({}, OVER.player, {
    hp: num('t_hp', d.player.hp), armor: num('t_armor', d.player.armor), regen: num('t_regen', d.player.regen)
  });
  OVER.gate = Object.assign({}, OVER.gate, { interval: num('t_gate', d.gate.interval) });
  OVER.tune = Object.assign({}, OVER.tune, {
    weaponDmgMult: num('t_wdmg', d.tuneDefaults.weaponDmgMult), weaponFrMult: num('t_wfr', d.tuneDefaults.weaponFrMult),
    enemyHpMult: num('t_enemyhp', d.tuneDefaults.enemyHpMult), spawnRate: num('t_spawn', d.tuneDefaults.spawnRate),
    durationMult: num('t_duration', d.tuneDefaults.durationMult), goldMult: num('t_gold', d.tuneDefaults.goldMult),
    timeScale: num('t_speed', d.tuneDefaults.timeScale), god: $('t_god').checked, onehit: $('t_onehit').checked
  });
  try { localStorage.setItem(KEY_OV, JSON.stringify(OVER)); } catch (e) {}
  rebuildCfg();
  addToast('数值已应用', '#8fe0ff');
}
function sanitizeCfg() {
  const d = DEFAULT, u = cfg.tune;
  ['weaponDmgMult', 'weaponFrMult', 'enemyHpMult', 'spawnRate', 'durationMult', 'goldMult', 'timeScale'].forEach(k => {
    if (!isFinite(u[k]) || u[k] <= 0) u[k] = d.tuneDefaults[k];
  });
  u.timeScale = clamp(u.timeScale, 0.1, 8);
  u.weaponDmgMult = clamp(u.weaponDmgMult, 0.05, 50);
  u.weaponFrMult = clamp(u.weaponFrMult, 0.05, 50);
  u.enemyHpMult = clamp(u.enemyHpMult, 0.05, 100);
  ['hp', 'armor', 'regen', 'moveSpeed'].forEach(k => { if (!isFinite(cfg.player[k]) || cfg.player[k] < 0) cfg.player[k] = d.player[k]; });
  if (!isFinite(cfg.gate.interval) || cfg.gate.interval < 2) cfg.gate.interval = d.gate.interval;
}

function rebuildCfg() {
  cfg = deepMerge(deepClone(DEFAULT), OVER || {});
  cfg.tune = Object.assign({}, DEFAULT.tuneDefaults, cfg.tune || {});
  sanitizeCfg();
  recompute();
  if (G.stats) G.player.hp = Math.min(G.player.hp, G.stats.hpMax);
  if (G.state === 'lobby') renderLobby();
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
  start: (lv) => startLevel(lv || nextLevel()),
  state: () => ({
    state: G.state, frame: G.frame, level: G.level, levelName: levelName(G.level), theme: G.zone,
    hp: Math.round(G.player.hp), hpMax: G.stats ? Math.round(G.stats.hpMax) : 0,
    dmg: G.stats ? +G.stats.dmg.toFixed(1) : 0, fr: G.stats ? +G.stats.fr.toFixed(2) : 0,
    armor: G.stats ? Math.round(G.stats.armor) : 0,
    kills: G.kills, runGold: Math.round(G.gold), gold: Math.round(SAVE.gold), diamonds: Math.round(SAVE.diamonds),
    dice: G.dice, cleared: SAVE.cleared, equipped: SAVE.equipped, weapons: JSON.parse(JSON.stringify(SAVE.weapons)),
    name: SAVE.name, avatar: SAVE.avatar, lobbyTab: G.lobbyTab, selected: G.selectedLevel, lastPull: G.lastPull ? G.lastPull.results.length : 0,
    result: G.resultType, resultData: G.resultData ? { level: G.resultData.level, gems: G.resultData.gems, gold: G.resultData.gold } : null,
    banner: G.lobbyBanner ? (G.lobbyBanner.title + ' | ' + G.lobbyBanner.text) : null,
    enemies: G.enemies.filter(e => !e.dead).length, bullets: G.bullets.filter(b => b.active).length,
    boss: G.boss ? { name: G.boss.name, hp: Math.round(G.boss.hp), hpMax: Math.round(G.boss.hpMax), x: +G.boss.mesh.position.x.toFixed(2) } : null,
    gate: G.activeGate ? G.activeGate.panels.map(p => p.opt.name) : null,
    overlay: G.overlayOpen ? (($('overlayBox').querySelector('.ov-title') || {}).textContent || '') : null,
    stageRunes: G.stageRunes.map(r => r.name),
    errors: G.errors.slice(-4)
  }),
  give: (g, d) => { if (g) { SAVE.gold += g; } if (d) { SAVE.diamonds += d; } saveGame(); },
  move: x => { G.targetX = clamp(x, -5.4, 5.4); },
  click: id => { const el = $(id); if (el) { el.click(); return 'ok'; } return 'miss'; },
  tune: o => Object.assign(cfg.tune, o),
  speed: v => { cfg.tune.timeScale = v; },
  gate: v => { cfg.gate.interval = v; },
  hurt: n => hurtPlayer(n, false),
  killBoss: () => { if (G.boss) { G.boss.hp = 0; bossDie(); } },
  hideOverlay: () => hideOverlay(),
  lobby: () => enterLobby({ tab: 'home' }),
  tab: (t) => { G.lobbyTab = t; renderLobby(); },
  next: () => { if (G.resultType === 'clear') { const lv = G.resultData.level + 1; hideResult(); startLevel(lv); } else if (G.resultType === 'fail') { const lv = G.resultData.level; hideResult(); startLevel(lv); } },
  toLobby: () => { const d = G.resultData; const t = G.resultType; hideResult(); enterLobby({ tab: 'home', banner: t === 'clear' ? { type: 'ok', title: `${levelName(d.level)} 通关！`, text: `+${d.gems} 钻石 · +${d.gold} 金币` } : { type: 'fail', title: `${levelName(d.level)} 挑战失败`, text: `金币 +${d.gold} 已入账` } }); },
  selectLevel: (n) => { G.selectedLevel = clamp(n | 0, 1, nextLevel()); renderLobby(); },
  setName: (v) => { saveName(v); renderLobby(); },
  setAvatar: (i) => { SAVE.avatar = clamp(i | 0, 0, 7); saveGame(); renderLobby(); },
  rune: (id) => { const r = cfg.runes.find(x => x.id === id); if (!r) return 'no-rune'; G.mods.stage.push({ id: r.id, name: r.name, fx: r.fx, desc: r.desc }); G.stageRunes.push({ id: r.id, name: r.name, fx: r.fx, desc: r.desc }); recompute(); return r.name; },
  enterLobby: (o) => enterLobby(o || {}),
  enemies: () => G.enemies.filter(e => !e.dead && e.mesh).map(e => ({ id: e.type.id, x: +e.mesh.position.x.toFixed(2), z: +e.mesh.position.z.toFixed(2), hp: Math.round(e.hp) })),
  killAll: () => { G.enemies.slice().forEach(e => damageEnemy(e, 999999)); return G.kills; },
  hpMax: () => G.stats.hpMax,
  gacha: n => doGacha(n || 1),
  rates: () => gachaRates(),
  enhance: id => enhanceWeapon(id),
  equip: id => equipWeapon(id),
  save: () => JSON.parse(JSON.stringify(SAVE)),
  cam: () => ({ x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2), px: +playerGroup.position.x.toFixed(2), pz: +playerGroup.position.z.toFixed(2) }),
  grant: (id, grade) => { SAVE.weapons[id] = clamp(grade || 0, 0, 6); saveGame(); renderLobby(); },
  resetSave: () => { SAVE = deepClone(SAVE_DEFAULT); saveGame(); G.selectedLevel = 1; G.lastPull = null; enterLobby({ tab: 'home' }); return SAVE; },
  levels: () => ({ cleared: SAVE.cleared, next: nextLevel(), stacks: gachaStacks(), rates: gachaRates() })
};

/* ---------------- 启动 ---------------- */
sanitizeCfg();
$('lbProfile').onclick = () => { G.lobbyTab = 'profile'; renderLobby(); };
document.querySelectorAll('#lbNav button').forEach(b => { b.onclick = () => { G.lobbyTab = b.dataset.tab; if (b.dataset.tab === 'home') G.lobbyBanner = G.lobbyBanner || null; renderLobby(); }; });
recompute();
G.player.hp = G.stats.hpMax;
G.selectedLevel = nextLevel();
enterLobby({ tab: 'home' });
requestAnimationFrame(loop);
