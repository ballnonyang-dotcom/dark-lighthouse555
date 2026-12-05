// ===== เริ่มเกม ลูปหลัก อินพุต เซฟ =====
const KEYS = {}; const SAVE_KEY = 'hpm_dark_lighthouse_v1';
function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function snapshot() { if (!G) return null; const p = { ...G.p, buffs: [], cds: {}, dead: 0, casting: null }; return { v: 1, p, uid: UID }; }
function saveGame() { const s = snapshot(); if (!s) return; if (NET.logged) return netSave(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { } }
function startFrom(save) {
  buildMap(20261204); newGame(save ? save.p.name : 'x', save ? save.p.look : 'novice');
  if (save) { Object.assign(G.p, save.p); { const q = G.p.quest, i = QUESTS.findIndex(x => !q.done.includes(x.id)); if (i >= 0 && i !== q.idx) { q.idx = i; q.prog = 0; q.ready = 0; } } UID = save.uid || 9999; ST = stats(G.p); G.p.hp = Math.min(G.p.hp, ST.maxHp) || ST.maxHp; refreshShop(); }
  ST = stats(G.p); $('#start').hidden = true; G.others.clear(); $('#hud').hidden = false; UI.zoneBanner(ZONES[0]);
  if (!save) { setTimeout(() => talkTo(NPCS[0]), 600); note('คุยกับลุงครามเพื่อรับภารกิจแรก (คลิกที่ตัวเขา)', '#ffd84a'); }
  if (G.p.lv >= 10 && G.p.cls === 'novice') UI.chooseClass();
}
function pickClass(c) {
  const p = G.p, C = CLASSES[c]; p.cls = c; p.look = c; const sk = C.skills[0]; p.skills[sk.id] = 1; const j = p.hotbar.indexOf(null); if (j >= 0) p.hotbar[j] = sk.id;
  const w = makeGear(C.base, 1, 1, p.lv); addItem(p, w); if (p.equip.weapon) p.inv.push(p.equip.weapon); p.equip.weapon = w; p.inv.splice(p.inv.indexOf(w), 1); if (c === 'ranger' && p.equip.offhand) { p.inv.push(p.equip.offhand); delete p.equip.offhand; } grantRandomSkill(); $('#classPick').hidden = true; ST = stats(p);
  UI.toast('คุณกลายเป็น ' + C.name + ' แล้ว! สวมอาวุธประจำอาชีพให้แล้ว'); fxRing(p.x, p.y, C.color);
}

// ---------- อินพุต ----------
function toCanvas(ev) { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height }; }
function hudHit(x, y) { return HUD_R.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h); }
function castAtCursor(id) { const t = G.hover || (G.target && G.target.alive ? G.target : null); const x = t ? t.x : MOUSE.wx, y = t ? t.y - 10 : MOUSE.wy; if (t) G.target = t; castSkill(id, x, y); }
function useBelt(i) { const p = G.p; if (i === 0) usePotion('hp'); else if (i === 1) usePotion('mp'); else if (i === 2) { if (!useItemId('rv1')) note('ไม่มียาฟื้นฟูม่วง', '#aaa'); } else { const k = countItem(p, 'mat', 'herb_red') ? 'herb_red' : 'herb_moon'; const j = p.inv.findIndex(x => x.kind === 'mat' && x.id === k); if (j >= 0) useInv(j); } }
function interactNear() { const n = nearNpc(80); if (n) return talkTo(n); const h = nearHerb(60); if (h) return gatherHerb(h); useBelt(3); }
function bindInput() {
  cv.addEventListener('mousemove', e => { const c = toCanvas(e); MOUSE.x = c.x; MOUSE.y = c.y; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('mousedown', e => { if (!G || G.p.dead) return; const c = toCanvas(e); MOUSE.x = c.x; MOUSE.y = c.y; MOUSE.wx = c.x + cam.x; MOUSE.wy = c.y + cam.y; const h = hudHit(c.x, c.y), p = G.p;
    if (h) { if (h.k === 'skill' && p.hotbar[h.i]) castAtCursor(p.hotbar[h.i]); if (h.k === 'belt') useBelt(h.i); if (h.k === 'auto') UI.toggle('auto', 'ออโต้เพลย์'); if (h.k === 'pts') UI.toggle(p.statPts ? 'char' : 'skills', p.statPts ? 'ตัวละคร' : 'สกิล'); return; }
    if (e.button === 2) { const id = p.hotbar.find(x => x && p.skills[x]); if (id) castAtCursor(id); return; }
    p.manualT = 2; if (p.casting) cancelCast();
    const m = G.mons.find(m => m.alive && Math.hypot(m.x - MOUSE.wx, m.y - 14 - MOUSE.wy) < (m.boss ? 50 : 28)); if (m) { G.target = m; G.pend = null; return; }
    const n = NPCS.find(n => Math.hypot(n.tx * TILE - MOUSE.wx, n.ty * TILE - 20 - MOUSE.wy) < 34); if (n) { G.pend = { npc: n }; G.target = null; goTo(n.tx * TILE, n.ty * TILE + 24); return; }
    const hb = MAP.herbs.find(h => h.t <= 0 && Math.hypot(h.x - MOUSE.wx, h.y - MOUSE.wy) < 24); if (hb) { G.pend = { herb: hb }; G.target = null; goTo(hb.x, hb.y); return; }
    G.target = null; G.pend = null; goTo(MOUSE.wx, MOUSE.wy); });
  // ปุ่มลัด: ใช้รหัสปุ่มจริง (e.code) เพื่อให้ใช้ได้แม้คีย์บอร์ดเป็นภาษาไทย
  const keyOf = e => { const c = e.code || ''; if (/^Key[A-Z]$/.test(c)) return c[3].toLowerCase(); if (/^Digit[0-9]$/.test(c)) return c[5]; if (/^Arrow/.test(c)) return c.toLowerCase(); if (c === 'Space') return ' '; return String(e.key).toLowerCase(); };
  const isTyping = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(el.type)));
  addEventListener('keydown', e => { const k = keyOf(e), chat = $('#chatin');
    if (document.activeElement === chat) { if (e.key === 'Enter') { sendChat(chat.value); chat.value = ''; chat.blur(); } if (e.key === 'Escape') chat.blur(); return; }
    if (isTyping(document.activeElement)) return;
    if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
    if (!G || !$('#start').hidden) return;
    if (e.key === 'Enter') { for (const kk in KEYS) KEYS[kk] = false; chat.focus(); e.preventDefault(); return; }
    KEYS[k] = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k >= '1' && k <= '6') { const id = G.p.hotbar[+k - 1]; if (id) castAtCursor(id); }
    const P = { l: ['rank', 'ออนไลน์และอันดับ'], i: ['inv', 'กระเป๋าและอุปกรณ์'], c: ['char', 'ตัวละคร'], k: ['skills', 'สกิล'], j: ['quest', 'ภารกิจ'], p: ['auto', 'ออโต้เพลย์'], h: ['help', 'วิธีเล่น'] };
    if (P[k]) UI.toggle(...P[k]);
    if (k === 'q') useBelt(0); if (k === 'e') useBelt(1); if (k === 'r') useBelt(2); if (k === 'f') interactNear();
    if (k === 't') { if (G.dialog) UI.close(); G.p.auto.on = !G.p.auto.on; G.target = null; G.moveTo = null; note(G.p.auto.on ? 'เปิดออโต้: ' + { quest: 'ทำภารกิจ', fight: 'ต่อสู้', explore: 'สำรวจ' }[G.p.auto.mode] : 'ปิดออโต้', '#ffd88a'); if (UI.open === 'auto') UI.refresh(); }
    if (k === 'escape') UI.close(); });
  addEventListener('keyup', e => { KEYS[keyOf(e)] = false; });
  addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; });
  $('#pbody').addEventListener('click', onPanelClick);
  $('#pbody').addEventListener('contextmenu', e => { const el = e.target.closest('[data-act="inv"]'); if (!el) return; e.preventDefault(); const it = G.p.inv[+el.dataset.i]; if (it) { G.p.inv.splice(+el.dataset.i, 1); note('ทิ้ง ' + itemName(it), '#888'); UI.refresh(); hideTip(); } });
  $('#pbody').addEventListener('input', e => { const el = e.target; if (el.id === 'potHp') G.p.auto.potHp = +el.value; if (el.id === 'potMp') G.p.auto.potMp = +el.value; if (el.id === 'autoRange') { G.p.auto.range = +el.value; if (G.p.auto.range > 0 && !G.p.auto.anchor && !inTown()) G.p.auto.anchor = { x: G.p.x, y: G.p.y }; el.nextElementSibling.textContent = el.value > 0 ? el.value + ' ช่อง' : 'ไม่จำกัด'; return; } el.nextElementSibling.textContent = el.value + '%'; });
  $('#pbody').addEventListener('change', e => { if (e.target.type === 'range') e.target.blur(); });
  $('#pbody').addEventListener('mousemove', e => { const t = e.target.closest('[data-tip]'); if (!t) return hideTip(); const it = lookup(t.dataset.tip); if (it) showTip(itemTip(it), e); else hideTip(); });
  $('#pbody').addEventListener('mouseleave', hideTip);
  $('#px').addEventListener('click', () => UI.close());
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => UI.toggle(b.dataset.open, b.dataset.title)));
  document.querySelectorAll('[data-class]').forEach(b => b.addEventListener('click', () => pickClass(b.dataset.class)));
  // แชต: จัดการ Enter/Esc ที่ช่องพิมพ์โดยตรง (แก้บั๊กเดิมที่ stopPropagation ทำให้ window ไม่เห็น Enter จึงส่งข้อความไม่ได้)
  $('#chatin').addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing) return;
    const el = e.currentTarget;
    if (e.key === 'Enter') { e.preventDefault(); const t = el.value; el.value = ''; sendChat(t); el.blur(); }
    else if (e.key === 'Escape') el.blur();
  });

}

// ---------- ลูป ----------
let last = 0, saveT = 10, uiT = 0;
function loop(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  if (G && $('#start').hidden) {
    if (UI.open && UI.open !== 'auto' && UI.open !== 'quest' && UI.open !== 'help' && !G.p.auto.on) { /* เกมยังเดินต่อ แต่ไม่ขยับด้วยคีย์ */ }
    update(dt); netTick(dt);
    if (G.pend) { const pd = G.pend; if (pd.npc && Math.hypot(pd.npc.tx * TILE - G.p.x, pd.npc.ty * TILE - G.p.y) < 70) { G.pend = null; talkTo(pd.npc); } else if (pd.herb && dist(pd.herb, G.p) < 36) { G.pend = null; gatherHerb(pd.herb); } }
    render();
    saveT -= dt; if (saveT <= 0) { saveT = 15; saveGame(); }
    uiT -= dt; if (uiT <= 0 && (UI.open === 'shop' || UI.open === 'quest')) { uiT = 1; if (!document.querySelector('#pbody:hover')) UI.refresh(); }
  }
  requestAnimationFrame(loop);
}
function fit() { const g = $('#game'), s = Math.min(innerWidth / W, innerHeight / H); g.style.transform = `scale(${s})`; g.style.left = Math.max(0, (innerWidth - W * s) / 2) + 'px'; g.style.top = Math.max(0, (innerHeight - H * s) / 2) + 'px'; }
function drawStartPreview() {
  const c = $('#preview').getContext('2d'); c.imageSmoothingEnabled = false; const names = [['novice', 'นักผจญภัย'], ['mage', 'จอมเวท'], ['ranger', 'เรนเจอร์'], ['knight', 'อัศวิน']];
  c.clearRect(0, 0, 640, 200); names.forEach(([l, n], i) => { const s = heroSprite(l, 0, 0, 0); c.drawImage(s, 20 + i * 155, 0, s.width * 1.7, s.height * 1.7); c.font = '18px Pridi, serif'; c.fillStyle = i ? '#9a8a6a' : '#e8d090'; c.textAlign = 'center'; c.fillText(n, 20 + i * 155 + s.width * .85, 192); });
}
function boot() {
  initRender(); initSprites(); bindInput(); fit(); addEventListener('resize', fit); drawStartPreview();
  // ออนไลน์: ล็อกอิน (ชื่อใหม่ = สมัครอัตโนมัติ) · ออฟไลน์: เซฟในเบราว์เซอร์
  $('#login').onclick = netLogin; $('#ppass').addEventListener('keydown', e => { if (e.key === 'Enter') netLogin(); });
  $('#offline').onclick = () => { const sv = loadSave(); if (sv && confirm('พบเซฟออฟไลน์ของ ' + sv.p.name + ' Lv ' + sv.p.lv + ' · เล่นต่อจากเซฟนี้?')) return startFrom(sv); const n = ($('#pname').value || '').trim().slice(0, 16) || 'ผู้เดินทาง'; startFrom(null); G.p.name = n; };
  addEventListener('beforeunload', saveGame); addEventListener('pagehide', saveGame);
  initNet(); requestAnimationFrame(loop);
}
window.addEventListener('DOMContentLoaded', boot);
