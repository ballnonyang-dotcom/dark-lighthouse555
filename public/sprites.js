// ===== สไปรต์ชีตจาก Godot + เอฟเฟกต์สกิลจาก pixelfx =====
const HERO_A = ['idle', 'walk', 'run', 'attack', 'skill', 'hurt', 'die'];
const HERO_FPS = { idle: 6, walk: 10, run: 14, attack: 14, skill: 10, hurt: 12, die: 8 };
const MON_A = ['idle', 'walk', 'attack', 'hurt', 'die'];
const BEAST_A = ['idle', 'walk', 'attack', 'skill', 'hit', 'death', 'special'];
const BEAST = { // ขนาดเฟรม + จุดเท้า (จาก Godot) + สเกลในเกม
  treant: { fw: 96, fh: 80, px: 46, py: 75, s: 1.45 }, hound: { fw: 112, fh: 64, px: 42, py: 59, s: 1.45 },
  knight: { fw: 96, fh: 80, px: 42, py: 75, s: 1.45 }, mushroom: { fw: 80, fh: 72, px: 42, py: 67, s: 1.45 },
  beetle: { fw: 96, fh: 56, px: 40, py: 51, s: 1.5 }, golem: { fw: 224, fh: 192, px: 100, py: 184, s: 1.25 },
  dragon: { fw: 288, fh: 176, px: 114, py: 170, s: 1.25 },
};
const ICON_SHAPES = ['melee', 'proj', 'multi', 'aoe', 'nova', 'buff', 'heal', 'dash'];
const ICON_ELS = ['phys', 'fire', 'cold', 'bolt', 'arcane', 'holy', 'shadow', 'poison', 'wind', 'blood'];
const SPR = { hero: {}, mon: {}, beast: {}, fx: {}, fxm: null, icons: null };
const ready = i => i && i.complete && i.naturalWidth > 0;
function img(src) { const i = new Image(); i.src = src; return i; }
function initSprites() {
  for (const l of ['novice', 'mage', 'ranger', 'knight', 'keeper', 'mechanic', 'trader']) SPR.hero[l] = img('gfx/hero_' + l + '.png');
  for (const t of ['slime', 'goblin', 'boar', 'skeleton', 'spider', 'moss_golem', 'ember_slime', 'moonfang_wolf', 'mire_oracle', 'scrap_beetle', 'abyss_ray']) { SPR.mon['mon_' + t] = img('gfx/mon_' + t + '.png'); SPR.mon['boss_' + t] = img('gfx/boss_' + t + '.png'); }
  for (const b in BEAST) SPR.beast[b] = img('gfx/beast_' + b + '.png');
  SPR.icons = img('gfx/icons.png');
  SPR.items = img('gfx/items.png'); SPR.items.onload = () => { if (typeof paintIcons === 'function' && typeof G !== 'undefined' && G) paintIcons(); }; // ไอคอนไอเทมชุดใหม่
  fetch('fx/fx.json').then(r => r.json()).then(j => { SPR.fxm = j.fx; }).catch(() => {});
}
// ===== ไอคอนไอเทมชุดใหม่ (gfx/items.png · ช่อง 96×96) =====
// แถว 0–10 = อุปกรณ์ 11 ชนิด × 5 ระดับ · แถว 11 = ยา/ทอง/เศษวิญญาณ · แถว 12–13 = รูน 20 · แถว 14+ = วัตถุดิบ
const ITEM_CELL = 96;
const ITEM_BASE_ROWS = ['sword', 'staff', 'bow', 'shield', 'helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring'];
const ITEM_POTION_COLS = ['hp1', 'hp2', 'hp3', 'hp4', 'mp1', 'mp2', 'mp3', 'rv1'];
const ITEM_MAT_ORDER = ['wood', 'ore', 'fiber', 'core', 'herb_red', 'herb_moon', 'slime_gel', 'goblin_ear', 'boar_tusk', 'bone_dust', 'spider_silk', 'mossy_stone', 'ancient_root', 'forest_core', 'ember_gel', 'charcoal_shard', 'flame_core', 'moonfang_fang', 'silver_pelt', 'lunar_essence', 'bog_vial', 'witchleaf', 'mist_orb', 'scrap_plate', 'gear_core', 'blue_spark', 'rotten_bark', 'bog_heart', 'magma_fang', 'molten_core', 'cursed_steel', 'wraith_sigil', 'glow_spore', 'phantom_cap', 'iron_carapace', 'ember_horn', 'rune_stone', 'titan_core', 'dragon_scale', 'dragon_heart', 'abyss_scale', 'glow_fin', 'abyssal_pearl'];
function itemSheetPos(it) {
  if (it.kind === 'gear') { const r = ITEM_BASE_ROWS.indexOf(it.base); return r < 0 ? null : [Math.max(0, Math.min(4, it.tier | 0)), r]; }
  if (it.kind === 'potion') { const c = ITEM_POTION_COLS.indexOf(it.id); return c < 0 ? null : [c, 11]; }
  if (it.kind === 'gold') return [8, 11];
  if (it.kind === 'shard') return [9, 11];
  if (it.kind === 'rune') { const i = +String(it.id).slice(1); return i >= 0 && i < 20 ? [i % 10, 12 + (i / 10 | 0)] : null; }
  if (it.kind === 'mat') { const i = ITEM_MAT_ORDER.indexOf(it.id); return i < 0 ? null : [i % 10, 14 + (i / 10 | 0)]; }
  return null;
}
function drawItemSheet(c, it, cx, cy, size) {
  if (!ready(SPR.items)) return false; const p = itemSheetPos(it); if (!p) return false;
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(SPR.items, p[0] * ITEM_CELL, p[1] * ITEM_CELL, ITEM_CELL, ITEM_CELL, cx - size / 2, cy - size / 2, size, size); c.restore(); return true;
}
function fxImg(name) { if (!SPR.fx[name]) SPR.fx[name] = img('fx/' + name + '.png'); return SPR.fx[name]; }
// โหลดเอฟเฟกต์ที่ใช้บ่อยล่วงหน้า
function preloadFx(els) { for (const el of els) for (const k of ['proj', 'burst', 'slash', 'hit']) fxImg(k + '_' + el); }

// เฟรมจากเวลา (ลูป) หรือจากความคืบหน้า 0..1 (ครั้งเดียว)
function frameOf(st, fps, seed) { return st.k != null ? Math.min(5, Math.floor(clamp(st.k, 0, .999) * 6)) : Math.floor(G.t * fps + (seed || 0)) % 6; }

// ฮีโร่: คืน true ถ้าวาดด้วยชีตได้ และคืนตำแหน่งหัวสำหรับป้ายชื่อ
function drawHeroSheet(look, x, y, st, flip, alpha, hurt) {
  const im = SPR.hero[look] || SPR.hero.novice; if (!ready(im)) return null;
  const row = Math.max(0, HERO_A.indexOf(st.a)), col = frameOf(st, HERO_FPS[st.a] || 8, x * .01), s = 2, w = 36 * s, h = 44 * s;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(Math.round(x), Math.round(y + 6)); if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, -4, 18, 6, 0, 0, 7); ctx.fill();
  ctx.drawImage(im, col * 36, row * 44, 36, 44, -w / 2, -h + 4, w, h);
  if (hurt) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .45; ctx.drawImage(im, col * 36, row * 44, 36, 44, -w / 2, -h + 4, w, h); }
  ctx.restore(); return y + 6 - h + 18;
}
// สถานะแอนิเมชันของผู้เล่น
function heroState(p) {
  if (p.dead) return { a: 'die', k: clamp(1 - p.dead / 3 * 1.6, 0, 1) };
  if (p.hurt > 0) return { a: 'hurt', k: 1 - p.hurt / .15 };
  if (p.castAnim > 0) return { a: 'skill', k: 1 - p.castAnim / .4 };
  if (p.atkAnim > 0) return { a: 'attack', k: 1 - p.atkAnim / .22 };
  if (p.moving) return { a: ST && ST.speed > 30 ? 'run' : 'walk' };
  return { a: 'idle' };
}
// มอนสเตอร์
function monState(m) {
  if (m.dying != null) return { a: 'die', k: m.dying / .8 };
  if (m.hit > 0) return { a: 'hurt', k: 1 - m.hit / .12 };
  if (m.skA > 0) return { a: 'skill', k: 1 - m.skA / .6 };
  if (m.atkA > 0) return { a: 'attack', k: 1 - m.atkA / .25 };
  const mv = m.lx != null && Math.hypot(m.x - m.lx, m.y - m.ly) > .05; m.lx = m.x; m.ly = m.y;
  if (mv) m.mvT = .15; else m.mvT = Math.max(0, (m.mvT || 0) - .016);
  return { a: m.mvT > 0 ? 'walk' : 'idle' };
}
// วาดมอนสเตอร์ด้วยชีต คืนกล่อง {top, w} ถ้าวาดได้
function drawMonSheet(m, st) {
  const art = MON[m.type].art, x = Math.round(m.x - cam.x), y = Math.round(m.y - cam.y);
  if (art) {
    const B = BEAST[art], im = SPR.beast[art]; if (!ready(im)) return null;
    let a = { die: 'death', hurt: 'hit' }[st.a] || st.a; if (a === 'skill' && m.boss && m.special) a = 'special';
    const row = Math.max(0, BEAST_A.indexOf(a)), col = frameOf(st, a === 'walk' ? 9 : 6, m.home.x * .013 + m.x * .001), s = B.s * (m.elite ? 1.12 : 1);
    ctx.save(); ctx.translate(x, y); if (m.dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(im, col * B.fw, row * B.fh, B.fw, B.fh, -B.px * s, -B.py * s, B.fw * s, B.fh * s);
    if (m.elite) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .18 + Math.sin(G.t * 4) * .06; ctx.drawImage(im, col * B.fw, row * B.fh, B.fw, B.fh, -B.px * s, -B.py * s, B.fw * s, B.fh * s); }
    ctx.restore(); const top = y - (B.py - (art === 'golem' ? 34 : art === 'dragon' ? 40 : 6)) * s;
    return { top, w: (art === 'golem' || art === 'dragon' ? 150 : 70) };
  }
  const key = (m.boss ? 'boss_' : 'mon_') + m.type, im = SPR.mon[key]; if (!ready(im)) return null;
  const fw = m.boss ? 92 : 46, fh = m.boss ? 84 : 42, s = 2, a = st.a === 'skill' ? 'attack' : st.a;
  const row = Math.max(0, MON_A.indexOf(a)), col = frameOf(st, a === 'walk' ? 10 : 6, m.home.x * .013 + m.x * .001);
  ctx.save(); ctx.translate(x, y); if (m.dir > 0) ctx.scale(-1, 1); // ชีตเดิมหันซ้าย
  ctx.drawImage(im, col * fw, row * fh, fw, fh, -fw * s / 2, -fh * s + 10, fw * s, fh * s);
  if (m.elite) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .2; ctx.drawImage(im, col * fw, row * fh, fw, fh, -fw * s / 2, -fh * s + 10, fw * s, fh * s); }
  ctx.restore(); return { top: y - fh * s + 10 + (m.boss ? 30 : 14), w: fw * s * .7 };
}

// ---------- เอฟเฟกต์ชีต ----------
// kind: proj burst nova slash heal buff pillar hit
function playFx(kind, el, x, y, o = {}) {
  if (!ICON_ELS.includes(el)) el = 'arcane';
  if (o.net) netFx(kind, el, x, y, o);
  const name = kind + '_' + el; fxImg(name);
  const life = o.dur || { proj: .6, burst: .55, nova: .7, slash: .26, heal: .8, buff: .9, pillar: .9, hit: .25 }[kind];
  G.sfx.push({ name, x, y, t: 0, life, s: o.s || 1, rot: o.rot || 0, flip: o.flip || 0, follow: o.follow || null, add: o.add !== false });
  if (o.shake) G.shake = Math.max(G.shake || 0, o.shake);
}
function tickSfx(dt) { for (let i = G.sfx.length - 1; i >= 0; i--) { const f = G.sfx[i]; f.t += dt; if (f.follow) { f.x = f.follow.x; f.y = f.follow.y; } if (f.t >= f.life) G.sfx.splice(i, 1); } G.shake = Math.max(0, (G.shake || 0) - dt * 30); }
function drawSfx() {
  if (!SPR.fxm) return;
  for (const f of G.sfx) { const M = SPR.fxm[f.name], im = SPR.fx[f.name]; if (!M || !ready(im)) continue;
    const i = Math.min(M.n - 1, Math.floor(f.t / f.life * M.n)), x = f.x - cam.x, y = f.y - cam.y;
    ctx.save(); ctx.translate(x, y); if (f.rot) ctx.rotate(f.rot); if (f.flip) ctx.scale(-1, 1); ctx.scale(f.s, f.s);
    if (f.add) ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, (f.life - f.t) / (f.life * .25) + .2);
    ctx.drawImage(im, i * M.w, 0, M.w, M.h, -M.px, -M.py, M.w, M.h); ctx.restore(); }
}
// กระสุนเป็นลูกไฟเคลื่อนไหวหมุนตามทิศ
function drawProjSheet(b) {
  const el = ICON_ELS.includes(b.el) ? b.el : 'arcane', name = 'proj_' + el, M = SPR.fxm && SPR.fxm[name], im = fxImg(name);
  if (!M || !ready(im)) return false;
  const i = Math.floor(G.t * 14 + b.x * .01) % M.n, s = (b.r || 8) / 13;
  ctx.save(); ctx.translate(b.x - cam.x, b.y - cam.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.scale(s, s); ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(im, i * M.w, 0, M.w, M.h, -M.px, -M.py, M.w, M.h); ctx.restore(); return true;
}
// ไอคอนสกิลจาก Godot
function drawSkillIconSheet(c, sk, x, y, s) {
  if (!ready(SPR.icons)) return false; const r = ICON_SHAPES.indexOf(sk.t), col = ICON_ELS.indexOf(sk.el);
  if (r < 0 || col < 0) return false; c.imageSmoothingEnabled = false; c.drawImage(SPR.icons, col * 48, r * 48, 48, 48, x, y, s, s); return true;
}
// ประตูมิติ
function drawPortal(pt) {
  const x = pt.x * TILE - cam.x, y = pt.y * TILE - cam.y, c = pt.color || '#9a5cff', t = G.t;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#1a1620'; ctx.fillRect(-26, -4, 52, 8); ctx.fillStyle = '#2c2634'; ctx.fillRect(-30, -78, 10, 78); ctx.fillRect(20, -78, 10, 78); ctx.fillRect(-32, -84, 64, 10);
  const g = ctx.createRadialGradient(0, -40, 4, 0, -40, 34); g.addColorStop(0, '#ffffff'); g.addColorStop(.25, c); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -40, 19, 34, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = c; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, -40, 16 - i * 4, 30 - i * 7, 0, t * (2 + i) + i, t * (2 + i) + i + 3.6); ctx.stroke(); }
  for (let i = 0; i < 6; i++) { const k = (t * .7 + i / 6) % 1; ctx.fillStyle = c; ctx.globalAlpha = 1 - k; ctx.fillRect(Math.sin(i * 2.1 + t) * 14, -10 - k * 70, 2, 2); }
  ctx.restore(); ctx.font = '13px Pridi, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(pt.name, x + 1, y - 91); ctx.fillStyle = '#e8d0ff'; ctx.fillText(pt.name, x, y - 92);
  if (pt.lv) { ctx.font = '11px Pridi, serif'; ctx.fillStyle = G.p.lv >= pt.lv ? '#9a8a6a' : '#c44'; ctx.fillText('ต้องการ Lv ' + pt.lv, x, y - 106); }
}
