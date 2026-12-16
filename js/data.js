/* ============================================================
 * 裂廊 3D · 白盒数据表（唯一数值来源）
 * v0.2：关卡编号「第一关…」无限递进；货币只有 金币 / 钻石；
 *      5 种武器 × 7 个品阶（白→蓝→紫→橙→红→七彩→暗金）；
 *      钻石抽奖（200 单抽 / 1800 十连），每过 5 关概率上调；每 5 关 +20% 难度 +100 钻。
 * ============================================================ */
window.KD = {
  meta: { name: "裂廊 3D · 白盒", version: "0.2.0", storageKey: "rift3d_save_v2" },

  /* ---------- 玩家档案（大厅头像 + 昵称） ---------- */
  profile: {
    defaultName: "逐罪者",
    avatars: [
      { icon: "🗡️", bg: "#2f7bff" }, { icon: "🛡️", bg: "#3fa89f" },
      { icon: "🔥", bg: "#c2482f" }, { icon: "❄️", bg: "#3b7fc4" },
      { icon: "⚡", bg: "#b08a1f" }, { icon: "🌙", bg: "#5b4bb0" },
      { icon: "👑", bg: "#a8791f" }, { icon: "💀", bg: "#5b6472" }
    ]
  },

  /* ---------- 存档初始值 ---------- */
  save: {
    startGold: 0,
    startDiamonds: 100000,      // 测试赠送 10 万钻石
    starterWeapon: "pistol",
    starterGrade: 0
  },

  /* ---------- 玩家底子（伤害/射速由武器决定） ---------- */
  player: {
    hp: 500,
    armor: 0,
    regen: 12,
    moveSpeed: 12,
    z: 10, y: 1.1,
    iframes: 0.6
  },
  regenTick: 3,

  /* ---------- 门 ---------- */
  gate: {
    interval: 12,
    approach: 38,
    speed: 9,
    diceStart: 2,               // 每关免费重随骰子（不是货币）
    stats: [
      { id: "dmg",   name: "力量", desc: "+5 伤害",      fx: { dmgFlat: 5 } },
      { id: "fr",    name: "迅捷", desc: "+8% 射速",     fx: { frPct: 0.08 } },
      { id: "armor", name: "铁壁", desc: "+15 护甲",     fx: { armor: 15 } },
      { id: "regen", name: "愈合", desc: "+10 回复/3秒", fx: { regen: 10 } }
    ]
  },

  /* ---------- 符文（24，4 池，每关随机池；关卡主题决定池） ---------- */
  runes: [
    { id: "strength", pool: 0, name: "力量", desc: "+12 伤害 · 重量+6", fx: { dmgFlat: 12, weight: 6 } },
    { id: "haste",    pool: 0, name: "迅捷", desc: "+22% 射速 · +4% 移速", fx: { frPct: 0.22, movePct: 0.04 } },
    { id: "pierce",   pool: 0, name: "穿透", desc: "+1 穿透 · +6 伤害", fx: { pierce: 1, dmgFlat: 6, weight: 16 } },
    { id: "burst",    pool: 0, name: "连发", desc: "+1 连发弹 · +6 伤害", fx: { burst: 1, dmgFlat: 6, weight: 20 } },
    { id: "focus",    pool: 0, name: "聚焦", desc: "+18 正前伤害 · +10% 射速", fx: { frontDmg: 18, frPct: 0.10 } },
    { id: "silver",   pool: 0, name: "银弹", desc: "每4发 +36伤 +1穿透", fx: { silverEvery: 4, silverDmg: 36, silverPierce: 1, weight: 12 } },

    { id: "holy_bullet",  pool: 1, name: "圣弹",     desc: "E：660伤大弹（CD8s）", fx: { holyDmg: 660, holyCd: 8, holyPierce: 2 } },
    { id: "holy_fervor",  pool: 1, name: "圣洁狂热", desc: "E：+150%射速 4秒", fx: { holyBuffFr: 1.5, holyBuffDur: 4, holyCd: 7 } },
    { id: "holy_bash",    pool: 1, name: "圣洁重击", desc: "E：180范围伤 +45甲", fx: { holyBashDmg: 180, holyBashRadius: 7, armor: 45, holyCd: 6 } },
    { id: "holy_laser",   pool: 1, name: "圣光柱",   desc: "E：360纵列伤", fx: { holyLaserDmg: 360, holyCd: 7 } },
    { id: "holy_cleanse", pool: 1, name: "圣洁净化", desc: "E：450范围伤", fx: { holyCleanseDmg: 450, holyCleanseRadius: 9, holyCd: 7 } },
    { id: "martyr",       pool: 1, name: "殉道",     desc: "残血：+25%伤害 +45甲", fx: { lowHpDmg: 0.25, lowHpArmor: 45 } },

    { id: "bloodlust", pool: 2, name: "嗜血",   desc: "近杀 +120%射速 5秒", fx: { bloodFr: 1.2, bloodDur: 5 } },
    { id: "fire",      pool: 2, name: "火焰",   desc: "命中 +12伤×4跳", fx: { burnDmg: 12, burnTicks: 4, burnInterval: 0.75 } },
    { id: "plague",    pool: 2, name: "瘟疫",   desc: "命中 +9伤×6跳", fx: { poisonDmg: 9, poisonTicks: 6, poisonInterval: 1 } },
    { id: "bloodbat",  pool: 2, name: "血蝠",   desc: "击杀回复 9 生命", fx: { healOnKill: 9 } },
    { id: "bloodshots",pool: 2, name: "血弹",   desc: "+1 侧炮对 · 重量+10", fx: { side: 1, weight: 10 } },
    { id: "scar",      pool: 2, name: "伤痕",   desc: "同目标4次 +75伤", fx: { scarDmg: 75, scarHits: 4 } },

    { id: "echo",     pool: 3, name: "回响",       desc: "40%伤害延迟重复", fx: { echoPct: 0.4, echoDelay: 0.6 } },
    { id: "onde",     pool: 3, name: "波动",       desc: "射速±60% 周期4s", fx: { frOsc: 0.6, frOscPeriod: 4, frPct: 0.2 } },
    { id: "aura",     pool: 3, name: "光环",       desc: "+2穿透 宽弹", fx: { aura: true, pierce: 2, bulletWidth: 2.0, weight: 8 } },
    { id: "portal",   pool: 3, name: "传送门",     desc: "随机车道出弹 +25%射速", fx: { portal: true, frPct: 0.25 } },
    { id: "shadow",   pool: 3, name: "暗影",       desc: "镜像复制30%伤害", fx: { shadow: 0.3 } },
    { id: "damocles", pool: 3, name: "达摩克利斯", desc: "护甲30%转伤害", fx: { damocles: 0.3, armor: 10 } }
  ],

  /* ---------- 武器：5 种 × 7 品阶 ---------- */
  grades: {
    names: ["白色", "蓝色", "紫色", "橙色", "红色", "七彩", "暗金"],
    mult:  [1.00, 1.30, 1.65, 2.10, 2.70, 3.60, 4.80],
    colors: ["#e8eefc", "#4fa8ff", "#b06bff", "#ff9f43", "#ff4d5a", "#ffd36b", "#d4af37"]
  },
  weapons: [
    { id: "pistol",  name: "制式手枪", desc: "均衡 · 单发",          dmg: 30, fr: 4.0, pierce: 0, pellets: 1, spread: 0.00, color: 0xe8eefc },
    { id: "rifle",   name: "突击步枪", desc: "高射速",               dmg: 23, fr: 5.4, pierce: 0, pellets: 1, spread: 0.012, color: 0x4fa8ff },
    { id: "shotgun", name: "霰弹枪",   desc: "3 发扇形散射",          dmg: 16, fr: 2.4, pierce: 0, pellets: 3, spread: 0.05, color: 0xff9f43 },
    { id: "laser",   name: "激光步枪", desc: "自带 2 穿透",           dmg: 32, fr: 3.2, pierce: 2, pellets: 1, spread: 0.00, color: 0xb06bff },
    { id: "gatling", name: "加特林",   desc: "超高射速 · 散射",       dmg: 14, fr: 8.0, pierce: 0, pellets: 1, spread: 0.04, color: 0xff4d5a }
  ],

  /* ---------- 武器强化（金币，永久） ---------- */
  enhance: {
    // 升到 [1..6] 级所需金币
    costs: [0, 300, 800, 2000, 5000, 12000, 30000]
  },

  /* ---------- 抽奖（钻石） ---------- */
  gacha: {
    singleCost: 200,
    tenCost: 1800,
    // 基准概率（%）：合计 100，暗金 0（暗金只能强化上去）
    base: { white: 83.689, blue: 10, purple: 5, orange: 1, red: 0.3, rainbow: 0.01, darkgold: 0.001 },
    // 每通过 5 关，这些概率上调（从白色里扣），累计，最多 maxStacks 层
    per5: { blue: 2, purple: 1, orange: 0.5, red: 0.3, rainbow: 0.1 },
    maxStacks: 21,
    // 抽到重复/不高于已拥有的品阶时，转化为金币
    dupGold: [20, 60, 150, 300, 600, 1200, 5000]
  },

  /* ---------- 关卡递进 ---------- */
  levels: {
    durationCycle: [115, 120, 125, 130, 135],   // 第一关~第五关循环
    threatPerLevel: 1.15,                       // 普通关敌人强度递进
    bossHpBase: 900,
    bossHpPerLevel: 1.10,
    dmgPerLevel: 1.10,
    milestone: 5,                               // 每 5 关
    hardBonus: 1.20,                            // 难度 +20%
    diamondNormal: 50,                          // 普通关通关钻石
    diamondMilestone: 100,                      // 5 的倍数关通关钻石
    bossGold: 200
  },

  /* ---------- 敌人 ---------- */
  enemies: {
    baseHp: 60,
    types: [
      { id: "imp",      name: "小鬼",   hpMult: 1.0, speed: 10,  gold: 1,  behavior: "straight", color: 0xff6b8a, shape: "octa" },
      { id: "grunt",    name: "冲锋兵", hpMult: 1.9, speed: 8,   gold: 2,  behavior: "charger",  color: 0xff8f6b, shape: "box" },
      { id: "troll",    name: "巨魔",   hpMult: 3.8, speed: 5,   gold: 4,  behavior: "exploder", color: 0xb06bff, shape: "icosa", explRadius: 4, explDmg: 30 },
      { id: "priest",   name: "祭司",   hpMult: 2.5, speed: 6.5, gold: 6,  behavior: "straight", color: 0xffd36b, shape: "cone", dropGem: true },
      { id: "shield",   name: "盾卫",   hpMult: 5.0, speed: 4.5, gold: 5,  behavior: "tank",     color: 0x9fd0ff, shape: "box", shieldHits: 6 },
      { id: "wizard",   name: "巫师",   hpMult: 2.3, speed: 5,   gold: 6,  behavior: "ranged",   color: 0xc9a0ff, shape: "sphere", rangedDmg: 30, rangedCd: 2.4, stopZ: -16 },
      { id: "summoner", name: "召唤兵", hpMult: 2.9, speed: 5.5, gold: 5,  behavior: "summoner", color: 0x7dffb0, shape: "box", summonCd: 4, summonType: "imp" },
      { id: "elite",    name: "金甲虫", hpMult: 2.0, speed: 9,   gold: 10, behavior: "straight", color: 0xffe066, shape: "octa", goldGrow: 1 },
      { id: "flea",     name: "疫鼠",   hpMult: 0.8, speed: 16,  gold: 1,  behavior: "fast",     color: 0xa8ff9f, shape: "sphere" },
      { id: "centaur",  name: "半人马", hpMult: 3.5, speed: 4.5, gold: 7,  behavior: "ranged",   color: 0xffb38f, shape: "cone", rangedDmg: 45, rangedCd: 3, stopZ: -22 },
      { id: "reviver",  name: "复活者", hpMult: 2.7, speed: 6.5, gold: 5,  behavior: "reviver",  color: 0x8fa3c8, shape: "box" },
      { id: "nightmare",name: "梦魇",   hpMult: 2.1, speed: 13,  gold: 5,  behavior: "charger",  color: 0xff5d6c, shape: "octa" }
    ]
  },

  /* ---------- 5 个关卡主题（按 第一关~第五关 循环；只提供波次/符文池/Boss 招式） ---------- */
  zones: [
    { name: "铁门回廊", pool: [0], waves: { imp: 0.60, grunt: 0.25, troll: 0.08, priest: 0.05, elite: 0.02 }, spawnInterval: 1.05,
      boss: { name: "铁面法官", contact: 60, attackCd: 2.2,
        patterns: [ { kind: "radial", n: 7, dmg: 30, speed: 16 }, { kind: "summon", type: "imp", n: 2 }, { kind: "aimed", n: 3, dmg: 40, speed: 22 } ] } },
    { name: "修道院", pool: [1], waves: { imp: 0.35, grunt: 0.25, shield: 0.15, wizard: 0.12, troll: 0.08, priest: 0.05 }, spawnInterval: 0.95,
      boss: { name: "修道院长", contact: 70, attackCd: 2.1,
        patterns: [ { kind: "radial", n: 9, dmg: 35, speed: 17 }, { kind: "summon", type: "grunt", n: 3 }, { kind: "aimed", n: 4, dmg: 45, speed: 23 } ] } },
    { name: "焚市", pool: [2], waves: { imp: 0.25, grunt: 0.22, summoner: 0.15, centaur: 0.12, troll: 0.12, priest: 0.08, shield: 0.06 }, spawnInterval: 0.85,
      boss: { name: "双子审判官", contact: 80, attackCd: 2.0,
        patterns: [ { kind: "radial", n: 11, dmg: 40, speed: 18 }, { kind: "aimed", n: 5, dmg: 50, speed: 24 }, { kind: "summon", type: "imp", n: 3 } ] } },
    { name: "王庭", pool: [3], waves: { imp: 0.2, nightmare: 0.18, reviver: 0.15, centaur: 0.12, troll: 0.12, wizard: 0.1, priest: 0.08, elite: 0.05 }, spawnInterval: 0.78,
      boss: { name: "疫医", contact: 90, attackCd: 1.9,
        patterns: [ { kind: "radial", n: 13, dmg: 45, speed: 19 }, { kind: "aimed", n: 6, dmg: 55, speed: 25 }, { kind: "summon", type: "flea", n: 4 } ] } },
    { name: "懒惰之厅", pool: [3], waves: { nightmare: 0.25, reviver: 0.18, troll: 0.15, summoner: 0.12, centaur: 0.1, wizard: 0.1, elite: 0.05, imp: 0.05 }, spawnInterval: 0.70,
      boss: { name: "懒惰", contact: 100, attackCd: 1.8,
        patterns: [ { kind: "radial", n: 15, dmg: 50, speed: 20 }, { kind: "aimed", n: 7, dmg: 60, speed: 26 }, { kind: "summon", type: "nightmare", n: 3 }, { kind: "radial", n: 19, dmg: 45, speed: 22 } ] } }
  ],

  /* ---------- 宝石（关内掉落，临时） ---------- */
  gems: [
    { id: "gem_dmg",   name: "红宝石", fx: { dmgFlat: 3 } },
    { id: "gem_fr",    name: "黄宝石", fx: { frPct: 0.05 } },
    { id: "gem_regen", name: "绿宝石", fx: { regen: 4 }, heal: 0.12 },
    { id: "gem_armor", name: "灰宝石", fx: { armor: 12 } },
    { id: "gem_holy",  name: "圣宝石", fx: { holyCdMult: 0.97 } }
  ],

  /* ---------- 调参默认值 ---------- */
  tuneDefaults: {
    weaponDmgMult: 1, weaponFrMult: 1,
    enemyHpMult: 1, spawnRate: 1, durationMult: 1, goldMult: 1, timeScale: 1,
    god: false, onehit: false
  }
};
