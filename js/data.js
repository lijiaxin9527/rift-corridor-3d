/* ============================================================
 * 裂廊 3D · 白盒数据表（唯一数值来源）
 * 竖屏 3D 闸门射击 + 肉鸽；所有数值只在这里改。
 * ============================================================ */
window.KD = {
  meta: { name: "裂廊 3D · 白盒", version: "0.1.0", storageKey: "rift3d_meta_v1" },

  /* ---------- 玩家 ---------- */
  player: {
    hp: 500, dmg: 30, fr: 4.0, armor: 0, regen: 12,
    moveSpeed: 12,          // 单位/秒（走廊半宽 6，共 6 车道）
    z: 10, y: 1.1,
    iframes: 0.6,
    revive: 0
  },
  regenTick: 3,

  /* ---------- 门 ---------- */
  gate: {
    interval: 12,           // 秒
    approach: 38,           // 出生深度
    speed: 9,               // 向玩家移动速度
    diceStart: 2,
    stats: [
      { id: "dmg",   name: "力量", desc: "+5 伤害",      fx: { dmgFlat: 5 } },
      { id: "fr",    name: "迅捷", desc: "+8% 射速",     fx: { frPct: 0.08 } },
      { id: "armor", name: "铁壁", desc: "+15 护甲",     fx: { armor: 15 } },
      { id: "regen", name: "愈合", desc: "+10 回复/3秒", fx: { regen: 10 } }
    ]
  },

  /* ---------- 符文（24，4 池） ---------- */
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

  /* ---------- 区域（每局约 12–18 分钟） ---------- */
  zones: [
    { name: "Z1 铁门回廊", duration: 115, threat: 1.00, spawnInterval: 1.05,
      pool: [0], waves: { imp: 0.60, grunt: 0.25, troll: 0.08, priest: 0.05, elite: 0.02 },
      boss: { name: "铁面法官", hp: 3000, contact: 60, attackCd: 2.2,
        patterns: [ { kind: "radial", n: 7, dmg: 30, speed: 16 }, { kind: "summon", type: "imp", n: 2 }, { kind: "aimed", n: 3, dmg: 40, speed: 22 } ] } },
    { name: "Z2 修道院", duration: 120, threat: 2.10, spawnInterval: 0.95,
      pool: [1], waves: { imp: 0.35, grunt: 0.25, shield: 0.15, wizard: 0.12, troll: 0.08, priest: 0.05 },
      boss: { name: "修道院长", hp: 5500, contact: 70, attackCd: 2.1,
        patterns: [ { kind: "radial", n: 9, dmg: 35, speed: 17 }, { kind: "summon", type: "grunt", n: 3 }, { kind: "aimed", n: 4, dmg: 45, speed: 23 } ] } },
    { name: "Z3 焚市", duration: 125, threat: 4.40, spawnInterval: 0.85,
      pool: [2], waves: { imp: 0.25, grunt: 0.22, summoner: 0.15, centaur: 0.12, troll: 0.12, priest: 0.08, shield: 0.06 },
      boss: { name: "双子审判官", hp: 11000, contact: 80, attackCd: 2.0,
        patterns: [ { kind: "radial", n: 11, dmg: 40, speed: 18 }, { kind: "aimed", n: 5, dmg: 50, speed: 24 }, { kind: "summon", type: "imp", n: 3 } ] } },
    { name: "Z4 王庭", duration: 130, threat: 9.00, spawnInterval: 0.78,
      pool: [3], waves: { imp: 0.2, nightmare: 0.18, reviver: 0.15, centaur: 0.12, troll: 0.12, wizard: 0.1, priest: 0.08, elite: 0.05 },
      boss: { name: "疫医", hp: 20000, contact: 90, attackCd: 1.9,
        patterns: [ { kind: "radial", n: 13, dmg: 45, speed: 19 }, { kind: "aimed", n: 6, dmg: 55, speed: 25 }, { kind: "summon", type: "flea", n: 4 } ] } },
    { name: "Z5 终局·懒惰之厅", duration: 135, threat: 18.0, spawnInterval: 0.70,
      pool: [3], waves: { nightmare: 0.25, reviver: 0.18, troll: 0.15, summoner: 0.12, centaur: 0.1, wizard: 0.1, elite: 0.05, imp: 0.05 },
      boss: { name: "懒惰", hp: 34000, contact: 100, attackCd: 1.8,
        patterns: [ { kind: "radial", n: 15, dmg: 50, speed: 20 }, { kind: "aimed", n: 7, dmg: 60, speed: 26 }, { kind: "summon", type: "nightmare", n: 3 }, { kind: "radial", n: 19, dmg: 45, speed: 22 } ] } }
  ],

  /* ---------- 宝石 ---------- */
  gems: [
    { id: "gem_dmg",   name: "红宝石", fx: { dmgFlat: 3 } },
    { id: "gem_fr",    name: "黄宝石", fx: { frPct: 0.05 } },
    { id: "gem_regen", name: "绿宝石", fx: { regen: 4 }, heal: 0.12 },
    { id: "gem_armor", name: "灰宝石", fx: { armor: 12 } },
    { id: "gem_holy",  name: "圣宝石", fx: { holyCdMult: 0.97 } }
  ],

  /* ---------- 商店道具 ---------- */
  items: [
    { id: "hand",     name: "圣髑手",       desc: "+30 护甲",             price: 120, fx: { armor: 30 } },
    { id: "ribs",     name: "圣塞巴肋骨",   desc: "+30 护甲 · +10 回复",  price: 120, fx: { armor: 30, regen: 10 } },
    { id: "candle",   name: "烛台",         desc: "-10% 圣洁CD · +6 伤",  price: 120, fx: { holyCdMult: 0.9, dmgFlat: 6 } },
    { id: "scepter",  name: "权杖",         desc: "+9 伤 · +8% 射速",     price: 120, fx: { dmgFlat: 9, frPct: 0.08 } },
    { id: "shield",   name: "盾徽",         desc: "+60 护甲 · 重量+3",    price: 150, fx: { armor: 60, weight: 3 } },
    { id: "foot",     name: "圣雅各之足",   desc: "-15% 圣洁CD · +4%移速", price: 150, fx: { holyCdMult: 0.85, movePct: 0.04 } },
    { id: "eucharist",name: "圣体",         desc: "+12 伤 · +10% 圣洁持续", price: 200, fx: { dmgFlat: 12, holyDurPct: 0.1 } },
    { id: "heart",    name: "圣路加之心脏", desc: "+40 回复 · 重量-3",    price: 150, fx: { regen: 40, weight: -3 } },
    { id: "bust_ant", name: "圣安东尼半身像",desc:"重量不影响移速 · +10%移速",price:150, fx: { weightIgnoresMove: true, movePct: 0.1 } },
    { id: "bust_lou", name: "圣路易半身像", desc: "免疫减速 · -3 重量",   price: 150, fx: { weight: -3, ccImmune: true } },
    { id: "bust_fra", name: "圣方济各半身像",desc:"免疫火/毒 · +20 回复",  price: 200, fx: { dotImmune: true, regen: 20 } },
    { id: "rosary",   name: "念珠",         desc: "复活一次",             price: 200, fx: { revive: 1 } },
    { id: "eye",      name: "灰眼",         desc: "祭司掉落 2 颗宝石",    price: 250, fx: { gemDouble: true } },
    { id: "die",      name: "铅骰",         desc: "+1 骰子 · -5% 圣洁CD", price: 150, fx: { dice: 1, holyCdMult: 0.95 } },
    { id: "scales",   name: "米兰天秤",     desc: "每 400 金 +2 伤害",    price: 400, fx: { dmgPerGold: 400 } },
    { id: "nail_iron",name: "铁钉",         desc: "+25%护甲 · -60 生命",  price: 100, fx: { armorPct: 0.25, hpFlat: -60 } },
    { id: "nail_true",name: "真钉",         desc: "-30% 圣洁CD · -40 生命",price: 100, fx: { holyCdMult: 0.7, hpFlat: -40 } },
    { id: "nail_glass",name:"玻璃钉",       desc: "-20 重量 · -60 生命",  price: 100, fx: { weight: -20, hpFlat: -60 } },
    { id: "pact",     name: "深渊契约",     desc: "敌人+15%HP · 金币+25%", price: 0,   fx: { enemyHpPct: 0.15, goldPct: 0.25 } },
    { id: "gem_str",  name: "力量宝石",     desc: "+24 伤害",            price: 400, fx: { dmgFlat: 24 } },
    { id: "gem_haste",name: "迅捷宝石",     desc: "+30% 射速",           price: 400, fx: { frPct: 0.3 } },
    { id: "gem_pierce",name:"穿透宝石",     desc: "+1 穿透",             price: 400, fx: { pierce: 1 } },
    { id: "gem_burst",name: "连发宝石",     desc: "+1 连发弹",           price: 450, fx: { burst: 1 } },
    { id: "gem_echo", name: "回响宝石",     desc: "回响延迟减半",         price: 450, fx: { echoDelayMult: 0.5 } }
  ],

  /* ---------- 武器升级（每关打完回大厅，用金币升，本局有效） ---------- */
  weaponUpgrades: [
    { id: "w_dmg",    name: "枪管强化", desc: "+3 伤害 / 级",     max: 6, costs: [60, 100, 150, 220, 300, 400], fx: { dmgFlat: 3 } },
    { id: "w_fr",     name: "击发机构", desc: "+8% 射速 / 级",     max: 6, costs: [60, 100, 150, 220, 300, 400], fx: { frPct: 0.08 } },
    { id: "w_pierce", name: "穿甲弹头", desc: "+1 穿透 / 级",     max: 3, costs: [120, 200, 320], fx: { pierce: 1 } },
    { id: "w_side",   name: "双联装",   desc: "+1 侧炮对 / 级",   max: 2, costs: [180, 300], fx: { side: 1 } },
    { id: "w_burst",  name: "连发机构", desc: "+1 连发弹 / 级",   max: 2, costs: [180, 300], fx: { burst: 1 } }
  ],

  economy: { bossGold: 200, shopSlots: 3, scrollReward: 1 },

  /* ---------- 局外成长（Ember 商店 + 牙齿） ---------- */
  metaProg: {
    emberPerZone: 15,
    emberPerKills: 25,
    emberPerBoss: 10,
    teethPerKills: 12,
    teethCap: 30,
    teethHp: 3,
    upgrades: [
      { id: "hp",       name: "生命训练",   desc: "最大生命 +25",        max: 4, costs: [20, 45, 80, 130], fx: { hpFlat: 25 } },
      { id: "dmg",      name: "武器训练",   desc: "伤害 +1",             max: 5, costs: [15, 30, 55, 85, 130], fx: { dmgFlat: 1 } },
      { id: "dice",     name: "骰袋",       desc: "起始骰子 +1",         max: 2, costs: [25, 70], fx: { dice: 1 } },
      { id: "gold",     name: "积蓄",       desc: "起始金币 +80",        max: 3, costs: [20, 50, 90], fx: { startGold: 80 } },
      { id: "armor",    name: "护甲训练",   desc: "护甲 +10",            max: 3, costs: [30, 70, 120], fx: { armor: 10 } },
      { id: "revive",   name: "念珠",       desc: "每局复活 +1",         max: 1, costs: [150], fx: { revive: 1 } },
      { id: "ban",      name: "禁符文槽",   desc: "Ban 1 枚符文",        max: 2, costs: [40, 100], fx: { ban: 1 } },
      { id: "startrune",name: "起手符文",   desc: "开局随机获得 1 枚符文", max: 1, costs: [120], fx: { startRune: 1 } },
      { id: "descent",  name: "深渊模式",   desc: "解锁：Z3 开局 · 多 1 符文 · 敌人+20% · 金币+30%", max: 1, costs: [200], fx: { unlockDescent: 1 }, unlock: true }
    ]
  },

  /* ---------- 无尽 ---------- */
  endless: {
    hpScale: 1.32, dmgScale: 1.12,
    cycles: 99,
    boons: [
      { name: "伤害 +10%", fx: { dmgPct: 0.1 } },
      { name: "射速 +10%", fx: { frPct: 0.1 } },
      { name: "生命 +30",  fx: { hpFlat: 30 } },
      { name: "护甲 +12",  fx: { armor: 12 } },
      { name: "穿透 +1",   fx: { pierce: 1 } },
      { name: "骰子 +1",   fx: { dice: 1 } },
      { name: "金币 +5%",  fx: { goldPct: 0.05 } }
    ]
  },

  /* ---------- 调参默认值（面板用） ---------- */
  tuneDefaults: { enemyHpMult: 1, spawnRate: 1, durationMult: 1, goldMult: 1, timeScale: 1, god: false, onehit: false }
};
