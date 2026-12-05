// ===== วาดโลก แสงเงา และ HUD โกธิก =====
let cv, ctx, light, lctx, cam = { x: 0, y: 0 }, MOUSE = { x: 0, y: 0, wx: 0, wy: 0 }, HUD_R = [];
const HUD_H = 118;
function initRender() {
  cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  light = document.createElement('canvas'); light.width = W; light.height = H; lctx = light.getContext('2d');
}
const DARK = { town: .55, field: .62, forest: .74, swamp: .72, grave: .8, ash: .7, abyss: .82, ruin: .82, chasm: .86 };
function render() {
  const p = G.p; cam.x = clamp(p.x - W / 2, 0, MW * TILE - W); cam.y = clamp(p.y - (H - HUD_H) / 2, 0, MH * TILE - H + HUD_H);
  if (G.shake > 0) { cam.x += (Math.random() - .5) * G.shake; cam.y += (Math.random() - .5) * G.shake; }
  MOUSE.wx = MOUSE.x + cam.x; MOUSE.wy = MOUSE.y + cam.y;
  ctx.fillStyle = '#050507'; ctx.fillRect(0, 0, W, H);
  drawGround(ctx, cam.x, cam.y, W, H);
  const vis = (x, y, m) => x > cam.x - m && x < cam.x + W + m && y > cam.y - m && y < cam.y + H + m;
  // สมุนไพร
  for (const h of MAP.herbs) if (h.t <= 0 && vis(h.x, h.y, 30)) { const x = h.x - cam.x, y = h.y - cam.y; ctx.fillStyle = '#2f5a22'; ctx.fillRect(x - 6, y - 4, 12, 6); ctx.fillStyle = MATS[h.k].icon; ctx.beginPath(); ctx.arc(x - 3, y - 7, 3.5, 0, 7); ctx.arc(x + 4, y - 8, 3, 0, 7); ctx.fill(); ctx.fillStyle = `rgba(140,255,140,${.15 + Math.sin(G.t * 3 + h.x) * .1})`; ctx.beginPath(); ctx.arc(x, y - 6, 14, 0, 7); ctx.fill(); }
  // ดรอป
  ctx.font = '12px Pridi, serif'; ctx.textAlign = 'center';
  for (const d of G.drops) if (vis(d.x, d.y, 40)) { const x = d.x - cam.x, y = d.y - cam.y - Math.max(0, .3 - d.t) * 60; drawDropIcon(ctx, d.it, x, y);
    if (d.it.kind === 'gear' || d.it.kind === 'rune') { const nm = itemName(d.it); ctx.fillStyle = 'rgba(0,0,0,.7)'; const w = ctx.measureText(nm).width + 8; ctx.fillRect(x - w / 2, y - 26, w, 15); ctx.fillStyle = itemColor(d.it); ctx.fillText(nm, x, y - 14); } }
  // วงล่าออโต้
  if (p.auto.on && typeof rangeOn === 'function' && rangeOn()) { const a = p.auto.anchor; ctx.save(); ctx.strokeStyle = 'rgba(255,216,138,.8)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.ellipse(a.x - cam.x, a.y - cam.y, p.auto.range * TILE, p.auto.range * TILE * .75, 0, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(255,216,138,.06)'; ctx.fill(); ctx.restore(); }
  // ไฟฉายและวัตถุแบบเรียงตาม y
  const ents = [];
  for (const d of MAP.deco) if (vis(d.x, d.y, 90)) ents.push({ y: d.y, f: () => drawDeco(ctx, d, d.x - cam.x, d.y - cam.y, G.t) });
  for (const t of MAP.torches) if (vis(t.x, t.y, 60)) ents.push({ y: t.y, f: () => drawTorch(t) });
  for (const n of NPCS) { const x = n.tx * TILE, y = n.ty * TILE; if (vis(x, y, 60)) ents.push({ y, f: () => drawChar(n.look, x, y, { a: 'idle' }, false, 1, n.name, '#e8d090', n.role) }); }
  for (const pt of PORTALS) if (vis(pt.x * TILE, pt.y * TILE, 120)) ents.push({ y: pt.y * TILE - 2, f: () => drawPortal(pt) });
  for (const c of G.corpses) if (vis(c.m.x, c.m.y, 160)) ents.push({ y: c.m.y, f: () => drawMonSheet(c.m, monState(c.m)) });
  for (const m of G.mons) if (m.alive && vis(m.x, m.y, 220)) ents.push({ y: m.y, f: () => drawMon(m) });
  for (const [, o] of G.others) if (vis(o.x, o.y, 60)) ents.push({ y: o.y, f: () => { drawChar(o.look, o.x, o.y, { a: o.a || 'idle', k: o.k }, o.dir < 0, .92, (o.name || '?') + ' · Lv' + o.lv, o.party ? '#7aff9a' : '#8fd0ff', CLASSES[o.cls] ? CLASSES[o.cls].name : ''); otherHp(o); } });
  if (!p.dead) ents.push({ y: p.y, f: () => drawChar(p.look, p.x, p.y, heroState(p), p.dir < 0, 1, p.name, '#ffffff', null, p.atkAnim > 0, p.hurt > 0) });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.f());
  // กระสุน + เอฟเฟกต์
  for (const b of G.proj) { if (drawProjSheet(b)) continue; const x = b.x - cam.x, y = b.y - cam.y, c = EL_COLOR[b.el] || '#c8f'; ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(x, y, b.r * .6, 0, 7); ctx.fill(); ctx.globalAlpha = .4; ctx.beginPath(); ctx.arc(x - b.vx * .02, y - b.vy * .02, b.r * .5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.shadowBlur = 0; }
  for (const f of G.fx) { const x = f.x - cam.x, y = f.y - cam.y, k = f.t / f.life; ctx.globalAlpha = 1 - k;
    if (f.k === 'spark') { ctx.fillStyle = f.c; ctx.fillRect(x - 2, y - 2, 4, 4); }
    else if (f.k === 'ring') { ctx.strokeStyle = f.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, 20 + k * 50, 8 + k * 20, 0, 0, 7); ctx.stroke(); }
    else if (f.k === 'slash') { ctx.strokeStyle = f.c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 46, f.a - 1.1 + k, f.a + 1.1 - k * .5); ctx.stroke(); }
    else if (f.k === 'mark') { ctx.globalAlpha = .35 + k * .4; ctx.strokeStyle = f.c; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.ellipse(x, y, f.r, f.r * .45, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = f.c; ctx.globalAlpha = .12 * k + .05; ctx.fill(); }
    else if (f.k === 'boom') { const g = ctx.createRadialGradient(x, y, 0, x, y, f.r); g.addColorStop(0, f.c); g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, f.r * (.6 + k * .5), f.r * .5 * (.6 + k * .5), 0, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; }
  drawLighting();
  drawSfx();
  // หมอก
  ctx.fillStyle = 'rgba(120,120,140,.035)'; for (let i = 0; i < 6; i++) { const fx = ((G.t * 12 * (i + 1) + i * 300) % (W + 400)) - 200; ctx.beginPath(); ctx.ellipse(fx, 120 + i * 90, 260, 40, 0, 0, 7); ctx.fill(); }
  // ตัวเลขลอย
  for (const t of G.texts) { ctx.globalAlpha = Math.min(1, t.life * 2); ctx.font = (t.big ? 'bold 22px' : 'bold 15px') + ' Pridi, serif'; ctx.fillStyle = '#000'; ctx.fillText(t.t, t.x - cam.x + 1, t.y - cam.y + 1); ctx.fillStyle = t.c; ctx.fillText(t.t, t.x - cam.x, t.y - cam.y); } ctx.globalAlpha = 1;
  // หลอดร่ายเวท
  if (p.casting) { const c = p.casting, bx = p.x - cam.x, by = p.y - cam.y - 88, bw = 80, k = clamp(c.t / c.dur, 0, 1); ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(bx - bw / 2 - 2, by - 2, bw + 4, 12);
    const g = ctx.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0); g.addColorStop(0, '#e8a43a'); g.addColorStop(1, '#ffe27a'); ctx.fillStyle = g; ctx.fillRect(bx - bw / 2, by, bw * k, 8);
    ctx.strokeStyle = '#6a5230'; ctx.lineWidth = 1; ctx.strokeRect(bx - bw / 2 - .5, by - .5, bw + 1, 9); ctx.font = '12px Pridi, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(c.name + ' ' + Math.max(0, c.dur - c.t).toFixed(1) + 'ว', bx + 1, by - 4); ctx.fillStyle = '#ffe9b0'; ctx.fillText(c.name + ' ' + Math.max(0, c.dur - c.t).toFixed(1) + 'ว', bx, by - 5); ctx.restore(); }
  // ไฮไลต์เป้าหมายใต้เมาส์
  const hov = G.mons.find(m => m.alive && Math.hypot(m.x - MOUSE.wx, m.y - (MON[m.type].dboss ? 70 : 14) - MOUSE.wy) < (MON[m.type].dboss ? 100 : m.boss ? 50 : 26)); G.hover = hov;
  const show = hov || (G.target && G.target.alive ? G.target : null); if (show) drawBossBar(show);
  drawHUD();
  if (p.dead) { ctx.fillStyle = 'rgba(60,0,0,.5)'; ctx.fillRect(0, 0, W, H); ctx.font = '48px "Cinzel Decorative", Pridi, serif'; ctx.fillStyle = '#c42a2a'; ctx.textAlign = 'center'; ctx.fillText('คุณล้มลงแล้ว', W / 2, H / 2 - 40); }
}
function drawTorch(t) {
  const x = t.x - cam.x, y = t.y - cam.y; ctx.fillStyle = '#2a2018'; ctx.fillRect(x - 2, y - 30, 4, 32); ctx.fillRect(x - 8, y - 32, 16, 3);
  const f = Math.sin(G.t * 14 + t.x) * 2; ctx.fillStyle = t.eerie ? '#7ae8ff' : '#ff8a1a'; ctx.beginPath(); ctx.ellipse(x, y - 38, 5, 8 + f, 0, 0, 7); ctx.fill(); ctx.fillStyle = t.eerie ? '#e8ffff' : '#ffe07a'; ctx.beginPath(); ctx.ellipse(x, y - 36, 2.5, 4, 0, 0, 7); ctx.fill();
}
function drawChar(look, x, y, frame, flip, alpha, name, nc, sub, act, hurt) {
  if (typeof frame === 'object') { const top = drawHeroSheet(look, x - cam.x, y - cam.y, frame, flip, alpha, hurt);
    if (top != null) { const tx = x - cam.x, sy = top; ctx.globalAlpha = 1; ctx.font = '13px Pridi, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(name, tx + 1, sy - 3); ctx.fillStyle = nc; ctx.fillText(name, tx, sy - 4);
      if (sub) { ctx.font = '11px Pridi, serif'; ctx.fillStyle = '#9a8a6a'; ctx.fillText(sub, tx, sy - 18); } return; }
    frame = frame.a === 'walk' || frame.a === 'run' ? ((G.t * 9) | 0) : 0; }
  const spr = heroSprite(look, frame % 4, act ? 1 : 0, flip ? 1 : 0), sx = x - cam.x - spr.width / 2, sy = y - cam.y - spr.height + 6;
  ctx.globalAlpha = alpha; ctx.drawImage(spr, sx, sy); if (hurt) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = 1; ctx.font = '13px Pridi, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(name, x - cam.x + 1, sy - 3); ctx.fillStyle = nc; ctx.fillText(name, x - cam.x, sy - 4);
  if (sub) { ctx.font = '11px Pridi, serif'; ctx.fillStyle = '#9a8a6a'; ctx.fillText(sub, x - cam.x, sy - 18); }
}
function drawMon(m) {
  const x0 = m.x - cam.x, y0 = m.y - cam.y;
  if (m.elite || m.boss) { const r = MON[m.type].dboss ? 90 : m.boss ? 46 : 22; ctx.fillStyle = m.boss ? 'rgba(255,40,30,.16)' : 'rgba(90,140,255,.16)'; ctx.beginPath(); ctx.ellipse(x0, y0, r, r * .32, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x0, y0, MON[m.type].dboss ? 70 : m.boss ? 40 : 18, MON[m.type].dboss ? 16 : 6, 0, 0, 7); ctx.fill();
  const box = drawMonSheet(m, monState(m));
  if (box) { if (m.slow > 0) { ctx.fillStyle = 'rgba(140,210,255,.18)'; ctx.beginPath(); ctx.ellipse(x0, y0 - 20, 26, 26, 0, 0, 7); ctx.fill(); }
    if (m.hp < m.maxHp) { const w = m.boss ? (MON[m.type].dboss ? 120 : 80) : 36, sy = box.top; ctx.fillStyle = '#000'; ctx.fillRect(x0 - w / 2 - 1, sy - 7, w + 2, 5); ctx.fillStyle = '#b01818'; ctx.fillRect(x0 - w / 2, sy - 6, w * m.hp / m.maxHp, 3); }
    return; }
  const spr = monSprite(m.type, (m.anim | 0) % 2, m.boss), x = m.x - cam.x, y = m.y - cam.y, sx = x - spr.width / 2, sy = y - spr.height + 8 - (m.atkA > 0 ? 4 : 0);
  if (m.elite || m.boss) { ctx.fillStyle = m.boss ? 'rgba(255,40,30,.18)' : 'rgba(90,140,255,.18)'; ctx.beginPath(); ctx.ellipse(x, y, spr.width * .45, 14, 0, 0, 7); ctx.fill(); }
  ctx.drawImage(spr, sx, sy); if (m.hit > 0) { ctx.globalAlpha = .5; ctx.fillStyle = '#fff'; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(spr, sx, sy); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  if (m.slow > 0) { ctx.fillStyle = 'rgba(140,210,255,.25)'; ctx.fillRect(sx + 10, sy + 10, spr.width - 20, spr.height - 20); }
  if (m.hp < m.maxHp) { const w = m.boss ? 80 : 36; ctx.fillStyle = '#000'; ctx.fillRect(x - w / 2 - 1, sy - 7, w + 2, 5); ctx.fillStyle = '#b01818'; ctx.fillRect(x - w / 2, sy - 6, w * m.hp / m.maxHp, 3); }
}
function drawBossBar(m) {
  const w = 340, x = W / 2 - w / 2, y = 14; ctx.fillStyle = 'rgba(10,6,6,.85)'; ctx.fillRect(x - 4, y - 4, w + 8, 34); ctx.strokeStyle = '#5a4a3a'; ctx.strokeRect(x - 4, y - 4, w + 8, 34);
  ctx.fillStyle = '#3a0808'; ctx.fillRect(x, y, w, 26); ctx.fillStyle = m.boss ? '#a81818' : '#7a1414'; ctx.fillRect(x, y, w * Math.max(0, m.hp) / m.maxHp, 26);
  ctx.font = '15px "Cinzel", Pridi, serif'; ctx.textAlign = 'center'; ctx.fillStyle = m.boss ? '#ffb84a' : m.elite ? '#8fb0ff' : '#e8dcc0'; ctx.fillText(m.name + '  ·  Lv ' + m.lv, W / 2, y + 18);
}
function drawLighting() {
  const z = G.zone ? G.zone.ground : 'field', dk = DARK[z] || .7, p = G.p;
  lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, W, H); lctx.fillStyle = `rgba(4,3,8,${dk})`; lctx.fillRect(0, 0, W, H);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { const g = lctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.beginPath(); lctx.arc(x, y, r, 0, 7); lctx.fill(); };
  hole(p.x - cam.x, p.y - cam.y - 20, 300, 1);
  for (const t of MAP.torches) { const x = t.x - cam.x, y = t.y - cam.y - 36; if (x > -200 && x < W + 200 && y > -200 && y < H + 200) hole(x, y, 150 + Math.sin(G.t * 9 + t.x) * 8, .95); }
  for (const b of G.proj) hole(b.x - cam.x, b.y - cam.y, 70, .7);
  for (const f of G.fx) if (f.k === 'boom') hole(f.x - cam.x, f.y - cam.y, f.r * 1.4, .9);
  for (const f of G.sfx) hole(f.x - cam.x, f.y - cam.y - 20, 110 * f.s, .75);
  for (const pt of PORTALS) hole(pt.x * TILE - cam.x, pt.y * TILE - cam.y - 40, 130, .85);
  for (const [, o] of G.others) hole(o.x - cam.x, o.y - cam.y - 20, 160, .7);
  ctx.drawImage(light, 0, 0);
  // ประกายสีของคบเพลิง
  ctx.globalCompositeOperation = 'lighter';
  for (const t of MAP.torches) { const x = t.x - cam.x, y = t.y - cam.y - 36; if (x > -150 && x < W + 150 && y > -150 && y < H + 150) { const g = ctx.createRadialGradient(x, y, 0, x, y, 120); g.addColorStop(0, t.eerie ? 'rgba(60,180,220,.25)' : 'rgba(255,120,30,.22)'); g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.fillRect(x - 120, y - 120, 240, 240); } }
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(W / 2, H / 2 - 40, H * .35, W / 2, H / 2, H * .95); v.addColorStop(0, 'transparent'); v.addColorStop(1, 'rgba(0,0,0,.75)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
function drawDropIcon(c, it, x, y) {
  if (it.kind !== 'gear' && drawItemSheet(c, it, x, y - 10, 26)) return;
  if (it.kind === 'gold') { c.fillStyle = '#c89a2a'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x - 4 + i * 4, y - i * 2, 6, 3, 0, 0, 7); c.fill(); } c.fillStyle = '#ffe07a'; c.fillRect(x - 2, y - 6, 4, 2); return; }
  if (it.kind === 'shard') { c.fillStyle = '#b48cff'; c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x + 5, y); c.lineTo(x, y + 4); c.lineTo(x - 5, y); c.fill(); return; }
  if (it.kind === 'potion') { const col = POTIONS.find(p => p.id === it.id).color; c.fillStyle = '#d8d0c0'; c.fillRect(x - 2, y - 14, 4, 4); c.fillStyle = col; c.beginPath(); c.arc(x, y - 4, 6, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x - 3, y - 7, 2, 2); return; }
  if (it.kind === 'rune') { runeGlyph(c, +it.id.slice(1), x, y - 6, 8); return; }
  if (it.kind === 'mat') { c.fillStyle = MATS[it.id].icon; c.fillRect(x - 5, y - 9, 10, 9); c.strokeStyle = '#000'; c.strokeRect(x - 5, y - 9, 10, 9); return; }
  gearIcon(c, it, x, y - 8, 14);
}
function gearIcon(c, it, x, y, s) {
  if (drawItemSheet(c, it, x, y, s * 1.75)) return;
  c.save(); c.translate(x, y); const col = RARITY[it.rar].color, metal = ['#8a8070', '#9aa4b0', '#5a5a68', '#a84a3a', '#6a5aa8'][it.tier];
  c.lineWidth = Math.max(2, s / 6); c.strokeStyle = metal; c.fillStyle = metal;
  switch (it.base) {
    case 'sword': c.beginPath(); c.moveTo(-s * .6, s * .6); c.lineTo(s * .6, -s * .6); c.stroke(); c.strokeStyle = '#c9a040'; c.beginPath(); c.moveTo(-s * .55, s * .2); c.lineTo(-s * .2, s * .55); c.stroke(); break;
    case 'staff': c.beginPath(); c.moveTo(-s * .5, s * .7); c.lineTo(s * .4, -s * .5); c.stroke(); c.fillStyle = '#59c8ff'; c.beginPath(); c.arc(s * .45, -s * .55, s * .22, 0, 7); c.fill(); break;
    case 'bow': c.beginPath(); c.arc(-s * .2, 0, s * .7, -1.2, 1.2); c.stroke(); c.strokeStyle = '#e8e0c8'; c.lineWidth = 1; c.beginPath(); c.moveTo(s * .05, -s * .65); c.lineTo(s * .05, s * .65); c.stroke(); break;
    case 'shield': c.beginPath(); c.moveTo(-s * .55, -s * .6); c.lineTo(s * .55, -s * .6); c.lineTo(s * .45, s * .2); c.lineTo(0, s * .7); c.lineTo(-s * .45, s * .2); c.fill(); c.fillStyle = '#a31a24'; c.fillRect(-s * .1, -s * .45, s * .2, s * .8); break;
    case 'helm': c.beginPath(); c.arc(0, 0, s * .55, Math.PI, 0); c.lineTo(s * .55, s * .45); c.lineTo(-s * .55, s * .45); c.fill(); c.fillStyle = '#111'; c.fillRect(-s * .35, 0, s * .7, s * .12); break;
    case 'armor': c.fillRect(-s * .5, -s * .5, s, s * 1.1); c.fillRect(-s * .75, -s * .5, s * .3, s * .45); c.fillRect(s * .45, -s * .5, s * .3, s * .45); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-s * .05, -s * .5, s * .1, s * 1.1); break;
    case 'gloves': c.fillRect(-s * .4, -s * .2, s * .7, s * .7); for (let i = 0; i < 4; i++) c.fillRect(-s * .4 + i * s * .18, -s * .55, s * .13, s * .4); break;
    case 'belt': c.fillRect(-s * .7, -s * .15, s * 1.4, s * .3); c.fillStyle = '#c9a040'; c.fillRect(-s * .15, -s * .22, s * .3, s * .44); break;
    case 'boots': c.fillRect(-s * .3, -s * .6, s * .4, s * .9); c.fillRect(-s * .3, s * .2, s * .75, s * .3); break;
    case 'amulet': c.strokeStyle = '#c9a040'; c.beginPath(); c.arc(0, -s * .3, s * .45, .3, 2.84); c.stroke(); c.fillStyle = '#e8b04a'; c.beginPath(); c.arc(0, s * .25, s * .25, 0, 7); c.fill(); break;
    case 'ring': c.strokeStyle = '#c9a040'; c.beginPath(); c.arc(0, s * .1, s * .38, 0, 7); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(0, -s * .3, s * .17, 0, 7); c.fill(); break;
  }
  c.restore();
}

// ---------- HUD ----------
function skillIcon(c, sk, x, y, s) {
  if (drawSkillIconSheet(c, sk, x, y, s)) return;
  const col = EL_COLOR[sk.el] || '#ddd'; const g = c.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, '#2a1a14'); g.addColorStop(1, '#120a08'); c.fillStyle = g; c.fillRect(x, y, s, s);
  c.save(); c.translate(x + s / 2, y + s / 2); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3; c.shadowColor = col; c.shadowBlur = 8; const r = s * .3;
  switch (sk.t) { case 'melee': c.beginPath(); c.arc(0, 0, r, -2.4, .3); c.stroke(); c.beginPath(); c.moveTo(-r, r); c.lineTo(r, -r); c.stroke(); break;
    case 'proj': c.beginPath(); c.moveTo(-r, r); c.lineTo(r * .6, -r * .6); c.stroke(); c.beginPath(); c.arc(r * .6, -r * .6, r * .35, 0, 7); c.fill(); break;
    case 'multi': for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-r, r * .6); c.lineTo(r, i * r * .8); c.stroke(); } break;
    case 'aoe': for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r + i * r, -r); c.lineTo(-r * .6 + i * r, r * .5); c.stroke(); } c.beginPath(); c.ellipse(0, r * .7, r, r * .3, 0, 0, 7); c.stroke(); break;
    case 'nova': c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { const a = i * .785; c.beginPath(); c.moveTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1); c.lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5); c.stroke(); } break;
    case 'buff': c.beginPath(); c.moveTo(0, -r * 1.2); c.lineTo(r, -r * .3); c.lineTo(r * .7, r); c.lineTo(-r * .7, r); c.lineTo(-r, -r * .3); c.closePath(); c.stroke(); break;
    case 'heal': c.fillRect(-r * .25, -r, r * .5, r * 2); c.fillRect(-r, -r * .25, r * 2, r * .5); break;
    case 'dash': for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r + i * r * .7, -r * .7); c.lineTo(-r * .3 + i * r * .7, 0); c.lineTo(-r + i * r * .7, r * .7); c.stroke(); } break; }
  c.restore(); if (sk.random) { c.fillStyle = '#ff9a3a'; c.fillRect(x + s - 7, y + 2, 5, 5); }
}
function stoneRect(x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#3a3632'); g.addColorStop(.5, '#26231f'); g.addColorStop(1, '#16140f'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#5a5248'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.strokeStyle = '#0a0806'; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
}
function drawOrb(cx, cy, r, frac, c1, c2, label) {
  // ฐานหินโกธิก
  ctx.fillStyle = '#1a1714'; ctx.beginPath(); ctx.arc(cx, cy, r + 14, 0, 7); ctx.fill();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + .26; ctx.fillStyle = '#3a342c'; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a - .12) * (r + 10), cy + Math.sin(a - .12) * (r + 10)); ctx.lineTo(cx + Math.cos(a) * (r + 24), cy + Math.sin(a) * (r + 24)); ctx.lineTo(cx + Math.cos(a + .12) * (r + 10), cy + Math.sin(a + .12) * (r + 10)); ctx.fill(); }
  ctx.strokeStyle = '#6a5e4e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.stroke(); ctx.strokeStyle = '#0a0806'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, 7); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip(); ctx.fillStyle = '#07050a'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const top = cy + r - frac * r * 2, wv = Math.sin(G.t * 2) * 3;
  const g = ctx.createRadialGradient(cx - r * .3, cy - r * .2, r * .1, cx, cy, r * 1.1); g.addColorStop(0, c2); g.addColorStop(1, c1); ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(cx - r, top); for (let x = -r; x <= r; x += 6) ctx.lineTo(cx + x, top + Math.sin(x * .08 + G.t * 3) * 3 + wv * (x / r)); ctx.lineTo(cx + r, cy + r); ctx.lineTo(cx - r, cy + r); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 5; i++) { const by = cy + r - ((G.t * 20 + i * 30) % (frac * r * 2 + 1)); ctx.beginPath(); ctx.arc(cx - r * .5 + i * r * .25, by, 2, 0, 7); ctx.fill(); }
  ctx.restore();
  const hl = ctx.createRadialGradient(cx - r * .35, cy - r * .45, 0, cx - r * .35, cy - r * .45, r * .55); hl.addColorStop(0, 'rgba(255,255,255,.55)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - r * .3, cy - r * .42, 4, 0, 7); ctx.fill();
  ctx.font = '15px "Cinzel", Pridi, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(label, cx + 1, cy - r - 25 + 1); ctx.fillStyle = '#e8dcc0'; ctx.fillText(label, cx, cy - r - 25);
}
function drawHUD() {
  const p = G.p; HUD_R = []; const y0 = H - HUD_H;
  // แถบล่าง
  stoneRect(150, y0 + 28, W - 300, HUD_H - 28);
  ctx.fillStyle = '#0a0806'; ctx.fillRect(170, y0 + 36, W - 340, 10); ctx.fillStyle = '#c9a85a'; ctx.fillRect(171, y0 + 37, (W - 342) * (p.lv >= MAX_LV ? 1 : p.xp / xpNeed(p.lv)), 8);
  ctx.font = '11px Pridi, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8dcc0'; ctx.fillText(p.lv >= MAX_LV ? 'เลเวลสูงสุด 50' : 'XP ' + fmt(p.xp) + ' / ' + fmt(xpNeed(p.lv)), W / 2, y0 + 45);
  for (let i = 1; i < 10; i++) { ctx.fillStyle = '#3a3028'; ctx.fillRect(170 + (W - 340) * i / 10, y0 + 36, 2, 10); }
  // สกิล 6 ช่อง
  const sx = 300, sy = y0 + 56, ss = 50;
  for (let i = 0; i < 6; i++) { const x = sx + i * (ss + 8), id = p.hotbar[i], sk = id && getSkill(id);
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x - 3, sy - 3, ss + 6, ss + 6); ctx.strokeStyle = '#6a5a44'; ctx.strokeRect(x - 3, sy - 3, ss + 6, ss + 6);
    if (sk) { skillIcon(ctx, sk, x, sy, ss); const cd = p.cds[id] || 0; if (cd > 0) { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(x, sy, ss, ss * cd / sk.cd); ctx.fillStyle = '#fff'; ctx.font = '14px Pridi'; ctx.fillText(cd.toFixed(1), x + ss / 2, sy + ss / 2 + 5); }
      if (p.mp < sk.mp) { ctx.fillStyle = 'rgba(20,40,120,.45)'; ctx.fillRect(x, sy, ss, ss); } if (!p.skills[id]) { ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x, sy, ss, ss); } }
    ctx.font = 'bold 12px Pridi'; ctx.fillStyle = '#e8c870'; ctx.textAlign = 'left'; ctx.fillText(i + 1, x + 3, sy + 13); HUD_R.push({ x, y: sy, w: ss, h: ss, k: 'skill', i }); }
  // ตราตรงกลาง
  const ex = W / 2 + 40, ey = sy - 3; stoneRect(ex - 4, ey, 64, 56); ctx.fillStyle = '#6a1218'; ctx.fillRect(ex + 6, ey + 10, 44, 36); ctx.strokeStyle = '#d8b050'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex + 28, ey + 14); ctx.lineTo(ex + 28, ey + 42); ctx.moveTo(ex + 16, ey + 24); ctx.lineTo(ex + 40, ey + 24); ctx.stroke();
  ctx.font = '10px Pridi'; ctx.fillStyle = '#e8dcc0'; ctx.textAlign = 'center'; ctx.fillText(p.auto.on ? 'ออโต้: เปิด' : 'ออโต้ (T)', ex + 28, ey + 54); HUD_R.push({ x: ex, y: ey, w: 56, h: 56, k: 'auto' });
  if (p.auto.on) { ctx.strokeStyle = `rgba(255,200,80,${.5 + Math.sin(G.t * 5) * .4})`; ctx.lineWidth = 2; ctx.strokeRect(ex - 6, ey - 2, 68, 60); }
  // เข็มขัดยา 4 ช่อง
  const belt = [p.potSlot[0], p.potSlot[1], 'rv1', 'herb'], keys = ['Q', 'E', 'R', 'F'], bx = ex + 80;
  for (let i = 0; i < 4; i++) { const x = bx + i * 52, id = belt[i]; ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, sy - 3, 46, 56); ctx.strokeStyle = '#6a5a44'; ctx.strokeRect(x, sy - 3, 46, 56);
    if (id === 'herb') { const n = countItem(p, 'mat', 'herb_red'); ctx.fillStyle = '#c4303a'; ctx.beginPath(); ctx.arc(x + 18, sy + 22, 6, 0, 7); ctx.arc(x + 28, sy + 20, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#3a6a2a'; ctx.fillRect(x + 21, sy + 26, 3, 12); ctx.fillStyle = '#e8dcc0'; ctx.font = '11px Pridi'; ctx.textAlign = 'right'; ctx.fillText('×' + n, x + 43, sy + 48); }
    else { const P0 = POTIONS.find(q => q.id === id), n = POTIONS.filter(q => (P0.hp ? q.hp : P0.mp ? q.mp : q.hpP)).reduce((a, q) => a + countItem(p, 'potion', q.id), 0);
      ctx.fillStyle = '#d8d0c0'; ctx.fillRect(x + 19, sy + 6, 8, 7); ctx.fillStyle = P0.color; ctx.beginPath(); ctx.arc(x + 23, sy + 26, 12, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x + 16, sy + 19, 4, 4);
      ctx.fillStyle = n ? '#e8dcc0' : '#7a4a4a'; ctx.font = '11px Pridi'; ctx.textAlign = 'right'; ctx.fillText('×' + n, x + 43, sy + 48); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#e8c870'; ctx.font = 'bold 11px Pridi'; ctx.fillText(keys[i], x + 3, sy + 10); HUD_R.push({ x, y: sy - 3, w: 46, h: 56, k: 'belt', i }); }
  // ทอง / เศษวิญญาณ
  ctx.textAlign = 'left'; ctx.font = '13px Pridi'; ctx.fillStyle = '#f2d24b'; ctx.fillText('ทอง ' + fmt(p.gold), 176, y0 + 70); ctx.fillStyle = '#b48cff'; ctx.fillText('เศษวิญญาณ ' + p.shards, 176, y0 + 90);
  ctx.fillStyle = '#9a8a6a'; ctx.fillText('Lv ' + p.lv + ' ' + CLASSES[p.cls].name, 176, y0 + 110);
  // ลูกแก้ว
  drawOrb(86, H - 72, 62, clamp(p.hp / ST.maxHp, 0, 1), '#4a0608', '#e0202a', 'ชีวิต: ' + fmt(Math.max(0, p.hp)) + ' / ' + fmt(ST.maxHp));
  drawOrb(W - 86, H - 72, 62, clamp(p.mp / ST.maxMp, 0, 1), '#06104a', '#2a5cff', 'มานา: ' + fmt(p.mp) + ' / ' + fmt(ST.maxMp));
  // แต้มที่ยังไม่ใช้
  if (p.statPts || p.skillPts) { const bx2 = 176, by2 = y0 + 12; ctx.fillStyle = 'rgba(40,20,10,.9)'; ctx.fillRect(bx2 - 4, by2 - 14, 250, 20); ctx.fillStyle = '#ffd84a'; ctx.font = '12px Pridi'; ctx.fillText((p.statPts ? 'แต้มสเตตัส ' + p.statPts + ' (C) ' : '') + (p.skillPts ? ' แต้มสกิล ' + p.skillPts + ' (K)' : ''), bx2, by2); HUD_R.push({ x: bx2 - 4, y: by2 - 14, w: 250, h: 20, k: 'pts' }); }
  // บัฟ
  p.buffs.forEach((b, i) => { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(16 + i * 110, 92, 104, 20); ctx.fillStyle = '#ffe07a'; ctx.font = '12px Pridi'; ctx.textAlign = 'left'; ctx.fillText(b.name + ' ' + b.t.toFixed(0) + 'ว', 20 + i * 110, 106); });
  // มุมซ้ายบน: ภาพตัวละคร + แถบพลัง
  stoneRect(12, 10, 52, 52); ctx.drawImage(heroSprite(p.look, 0, 0, 0), 4, 0, 64, 40, 16, 14, 44, 28); ctx.fillStyle = '#2a8a2a'; ctx.fillRect(14, 54, 48 * clamp(p.hp / ST.maxHp, 0, 1), 5);
  ctx.font = '13px Pridi'; ctx.fillStyle = '#e8dcc0'; ctx.textAlign = 'left'; ctx.fillText(p.name, 72, 30); ctx.fillStyle = '#9a8a6a'; ctx.fillText('ผู้เล่นออนไลน์ ' + (G.others.size + 1), 72, 50);
  // ข้อความระบบ
  ctx.font = '14px Pridi'; G.msg.forEach((m, i) => { ctx.globalAlpha = Math.min(1, m.life); ctx.fillStyle = '#000'; ctx.fillText(m.t, 21, y0 - 330 + i * 20 + 1); ctx.fillStyle = m.c; ctx.fillText(m.t, 20, y0 - 330 + i * 20); }); ctx.globalAlpha = 1;
  if (p.auto.on && G.autoState) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(W / 2 - 160, y0 - 8, 320, 22); ctx.fillStyle = '#ffd88a'; ctx.textAlign = 'center'; ctx.fillText('⟳ ' + G.autoState, W / 2, y0 + 8); }
  drawPartyHud(); drawMinimap(); drawQuestTracker();
}
function drawMinimap() {
  const mw = 220, mh = 152, x = W - mw - 14, y = 34, sx = mw / (MW * TILE), sy = mh / (MH * TILE);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - 3, y - 3, mw + 6, mh + 6); ctx.strokeStyle = '#5a4e3e'; ctx.strokeRect(x - 3, y - 3, mw + 6, mh + 6);
  for (const z of ZONES) { ctx.fillStyle = GROUND[z.ground][2]; ctx.globalAlpha = .8; ctx.fillRect(x + z.x * TILE * sx, y + z.y * TILE * sy, z.w * TILE * sx, z.h * TILE * sy); } ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(160,140,100,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (const [a1, b1] of NAV_E) { ctx.moveTo(x + NAV[a1].x * sx, y + NAV[a1].y * sy); ctx.lineTo(x + NAV[b1].x * sx, y + NAV[b1].y * sy); } ctx.stroke();
  for (const m of G.mons) if (m.alive && m.boss) { ctx.fillStyle = '#ff3a2a'; ctx.fillRect(x + m.x * sx - 2, y + m.y * sy - 2, 4, 4); }
  for (const n of NPCS) { ctx.fillStyle = '#e8d090'; ctx.fillRect(x + n.tx * TILE * sx - 1.5, y + n.ty * TILE * sy - 1.5, 3, 3); }
  for (const [, o] of G.others) { ctx.fillStyle = '#5ab8ff'; ctx.beginPath(); ctx.arc(x + o.x * sx, y + o.y * sy, 2.5, 0, 7); ctx.fill(); }
  const q = curQuest(); if (q) { const z = ZONES[q.zone]; ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 1; ctx.strokeRect(x + z.x * TILE * sx, y + z.y * TILE * sy, z.w * TILE * sx, z.h * TILE * sy); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + G.p.x * sx, y + G.p.y * sy, 3, 0, 7); ctx.fill();
  ctx.font = '14px "Cinzel", Pridi, serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#c8b890'; ctx.fillText(G.zone ? G.zone.name + (G.zone.safe ? '' : '  Lv' + G.zone.lv[0] + '–' + G.zone.lv[1]) : '', W - 16, 24);
}
function drawQuestTracker() {
  const q = curQuest(); if (!q) return; const x = W - 248, y = 200, pr = G.p.quest; ctx.fillStyle = 'rgba(8,6,4,.72)'; ctx.fillRect(x, y, 234, 64); ctx.strokeStyle = '#4a3e2e'; ctx.strokeRect(x, y, 234, 64);
  ctx.textAlign = 'left'; ctx.font = '13px Pridi'; ctx.fillStyle = '#ffd84a'; ctx.fillText('◆ ' + q.name, x + 8, y + 20); ctx.fillStyle = '#c8bca0'; ctx.font = '12px Pridi';
  let prog = ''; if (q.type === 'kill' || q.type === 'herb') prog = pr.prog + ' / ' + q.n; else if (q.type === 'collect') prog = Math.min(q.n, countItem(G.p, 'mat', q.item)) + ' / ' + q.n + ' ' + MATS[q.item].name; else if (q.type === 'level') prog = 'Lv ' + G.p.lv + ' / ' + q.n; else prog = questDone() ? 'สำเร็จ' : 'ยังไม่สำเร็จ';
  ctx.fillText((q.type === 'kill' ? MON[q.mob].name + ' ' : '') + prog, x + 8, y + 40); ctx.fillStyle = questDone() ? '#7aff7a' : '#8a7a5a'; ctx.fillText(questDone() ? 'กลับไปส่งภารกิจ' : ZONES[q.zone].name, x + 8, y + 57);
}
