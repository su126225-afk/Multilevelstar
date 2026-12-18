// Teacher panel → "Marathon" tab: kontent, loginlar (pullik kirish), qoidalar, o'quvchilar holati.
import { store } from './store.js';
import { esc } from './logic.js';
import { CONFIG } from './config.js';
import { missedDays, todayStr, dm } from './marlogic.js';
import { $, actions, toast, icon, confirmBox, modal } from './ui.js';

let ST = null, BODY = null;
const refresh = () => marathonTab(BODY);
const dmy = d => d ? `${dm(d)}.${String(d).slice(0, 4)}` : '—';
const siteUrl = () => (CONFIG.printSite || (location.origin + location.pathname)).replace(/#.*$/, '').replace(/\/?$/, '/') + '#/marathon';
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export async function marathonTab(body) {
  BODY = body;
  const [st, groups, mj] = await Promise.all([store.marAdminLoad(), store.listGroups().catch(() => []), fetch('marathon.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)]);
  ST = st; ST._mj = mj;
  const today = todayStr(), daysSynced = Object.keys(st.days).length, bundled = mj?.days?.length || 0;
  const accs = st.accounts || [];
  const stuOf = a => st.students.find(s => s.account_id === a.id);
  const doneDaysOf = s => Object.entries(st.days).filter(([d, tasks]) => tasks.length && tasks.every(t => st.progress.some(p => p.student_id === s.id && p.day === Number(d) && p.task === t))).length;
  const active = accs.filter(a => a.active && a.expires_on >= today).length;
  body.innerHTML = `
    <div class="panel"><div class="row between wrapx"><div><b>1. Kontent</b><div class="muted" style="font-size:14px">Serverda ${daysSynced} kunlik reja bor · sayt faylida (marathon.json) ${bundled} kun. Yangi kunlar qo'shilganda shu tugmani bosing.</div></div>
      <button class="btn sm" data-act="marCheck">Tekshirish</button> <button class="btn primary sm" data-act="marSync">${icon('arrow', 14)} Kontentni yuklash / yangilash</button></div></div>

    <div class="panel mt"><b>2. Yangi o'quvchi (login + parol)</b>
      <div class="row wrapx mt" style="gap:10px;align-items:flex-end">
        <div style="flex:2;min-width:200px"><label class="lbl">Ism familiya</label><input class="inp" id="accName" placeholder="Aliyev Vali"></div>
        <div style="flex:1;min-width:140px"><label class="lbl">Guruh</label><select class="inp" id="accGroup">${groups.map(g => `<option value="${esc(g.code)}">${esc(g.code)}${g.name ? ' · ' + esc(g.name) : ''}</option>`).join('')}</select></div>
        <div style="width:110px"><label class="lbl">Muddat (kun)</label><input class="inp" id="accDays" type="number" min="1" max="365" value="35"></div>
        <button class="btn primary" data-act="accCreate">${icon('plus', 15)} Login yaratish</button></div>
      <small class="muted">${groups.length ? 'Login va parol avtomatik yaratiladi. Tayyor xabarni nusxalab, o\'quvchiga Telegram\'da yuborasiz.' : 'Avval "Groups" tabida guruh yarating.'}</small></div>

    <div class="panel mt"><b>3. Qoidalar va reklama</b>
      <div class="row wrapx mt" style="align-items:center;gap:10px">Oxirgi <input class="inp" id="marWin" type="number" min="2" max="60" value="${st.settings.window_days}" style="width:80px"> kun ichida <input class="inp" id="marLim" type="number" min="1" max="10" value="${st.settings.miss_limit}" style="width:80px"> kun dars qilinmasa — qulflash.
        <button class="btn sm" data-act="marSettings">Saqlash</button></div>
      <label class="row mt" style="gap:10px;align-items:center"><input type="checkbox" data-act="marPromo" ${st.settings.promo_on !== false ? 'checked' : ''}> <span>Saytga kirganda marafon reklamasi (pop-up) chiqsin <small class="muted">— qabul yopilgach o'chiring</small></span></label></div>

    <div class="panel mt"><div class="row between wrapx"><b>4. Izohlar (${(st.comments || []).length})</b><small class="muted">O'quvchilar marafon haqida yozgan fikrlari — faqat siz ko'rasiz</small></div>
      ${st.commentsMissing ? `<div class="muted mt">Izohlar jadvali hali yaratilmagan: Supabase → SQL Editor da <b>marathon-comments.sql</b> ni ishga tushiring.</div>`
        : (st.comments || []).length ? `<div class="mt" style="display:grid;gap:8px;max-height:420px;overflow:auto">${(st.comments || []).map(c => `<div class="panel" style="padding:10px 12px"><div class="row between wrapx" style="gap:8px"><span><b>${esc(c.student_name)}</b> <small class="muted">${esc(c.group_code || '')}${c.day ? ' · ' + c.day + '-kun' : ''} · ${esc(String(c.created_at || '').slice(0, 16).replace('T', ' '))}</small></span><button class="btn sm danger" data-act="marCommentDel" data-id="${c.id}" title="O'chirish">${icon('trash', 14)}</button></div><div style="white-space:pre-wrap;margin-top:4px">${esc(c.body)}</div></div>`).join('')}</div>` : '<div class="muted mt">Hozircha izoh yo\'q.</div>'}</div>

    <h2 class="ptitle mt2" style="font-size:22px">O'quvchilar: ${accs.length} ta login · ${active} ta faol</h2>
    ${accs.length ? `<div class="tablewrap mt"><table><thead><tr><th>Login</th><th>Ism</th><th>Guruh</th><th>Muddat</th><th>Ochiq kun</th><th>Bajarilgan</th><th>Holat</th><th class="r"></th></tr></thead><tbody>
    ${accs.map(a => {
      const s = stuOf(a), exp = a.expires_on < today, miss = s ? missedDays(st, s, today) : [];
      const status = !a.active ? '<span class="badge draft">O\'chirilgan</span>' : exp ? '<span class="badge" style="color:var(--bad);border-color:var(--bad)">Muddati tugagan</span>'
        : s?.locked ? `<span class="badge" style="color:var(--bad);border-color:var(--bad)">${icon('lock', 12)} Qulflangan</span><br><small class="muted">${esc(s.lock_reason)}</small>` : s ? '<span class="badge ok">Faol</span>' : '<span class="badge">Hali kirmagan</span>';
      return `<tr>
      <td><b>${esc(a.login)}</b></td><td>${esc(a.student_name)}</td><td>${esc(a.group_code)}</td>
      <td class="${exp ? 'err' : ''}" style="margin:0">${dmy(a.expires_on)}</td>
      <td>${s ? `<div class="row" style="gap:6px"><input class="inp" type="number" min="1" max="35" value="${s.open_upto}" id="mo-${s.id}" style="width:66px"><button class="btn sm" data-act="marOpenTo" data-id="${s.id}">OK</button></div>` : '—'}</td>
      <td>${s ? `${doneDaysOf(s)} kun${miss.length ? `<br><small class="muted">qoldirgan: ${miss.map(dm).join(', ')}</small>` : ''}` : '—'}</td>
      <td>${status}</td>
      <td class="r"><div class="row" style="justify-content:flex-end;gap:6px;flex-wrap:wrap">
        ${s?.locked ? `<button class="btn sm primary" data-act="marUnlock" data-id="${s.id}">Qulfni ochish</button>` : ''}
        <button class="btn sm" data-act="accReset" data-id="${a.id}" title="Yangi parol berish">Yangi parol</button>
        <button class="btn sm" data-act="accExtend" data-id="${a.id}" title="Muddatni 30 kunga uzaytirish">+30 kun</button>
        <button class="btn sm" data-act="accToggle" data-id="${a.id}">${a.active ? "O'chirish" : 'Yoqish'}</button>
        <button class="btn sm danger" data-act="accDel" data-id="${a.id}" title="Butunlay o'chirish">${icon('trash', 14)}</button></div></td></tr>`;
    }).join('')}
    </tbody></table></div>` : '<div class="empty mt">Hozircha login yaratilmagan.</div>'}`;
}

function showCreds(a, r, title) {
  const msg = `Assalomu alaykum, ${a.student_name}!\n35 kunlik Multilevel marafonga xush kelibsiz 🎉\n\nSayt: ${siteUrl()}\nLogin: ${r.login}\nParol: ${r.password}\nMuddat: ${dmy(a.expires_on)} gacha\n\nParolni hech kimga bermang.`;
  modal(`<div class="row between"><h2>${esc(title)}</h2><button class="icon-btn" data-act="closeModal">${icon('x', 18)}</button></div>
    <p class="muted">Parol faqat hozir ko'rinadi — xabarni nusxalab, o'quvchiga yuboring.</p>
    <pre class="acc-msg" id="accMsg">${esc(msg)}</pre>
    <div class="ctas"><button class="btn primary" data-act="accCopy">Nusxalash</button><button class="btn" data-act="closeModal">Yopish</button></div>`);
}
actions.accCopy = async () => {
  const t = $('#accMsg')?.textContent || '';
  try { await navigator.clipboard.writeText(t); toast('Nusxalandi — Telegram\'ga joylang', 'ok'); }
  catch { const r = document.createRange(); r.selectNodeContents($('#accMsg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Belgilandi — Ctrl+C bosing'); }
};
actions.accCreate = async el => {
  const n = $('#accName').value.trim().replace(/\s+/g, ' '), g = $('#accGroup')?.value || '', days = Number($('#accDays').value) || 35;
  if (n.length < 3) return toast('Ism familiyani kiriting', 'bad');
  if (!g) return toast('Guruhni tanlang', 'bad');
  el.disabled = true;
  try {
    const r = await store.marAccCreate(n, g, days);
    await refresh();
    showCreds({ student_name: n, expires_on: addDays(todayStr(), days) }, r, 'Login tayyor');
  } catch (e) { toast(e.message, 'bad'); el.disabled = false; }
};
actions.accReset = async el => {
  const a = ST.accounts.find(x => x.id === el.dataset.id); if (!a) return;
  if (!(await confirmBox('Yangi parol', `${a.student_name} uchun yangi parol yaratiladi. Eski parol ishlamay qoladi va u barcha qurilmalardan chiqariladi.`, 'Yaratish'))) return;
  try { const r = await store.marAccReset(a.id); showCreds(a, r, 'Yangi parol'); } catch (e) { toast(e.message, 'bad'); }
};
actions.accExtend = async el => {
  const a = ST.accounts.find(x => x.id === el.dataset.id); if (!a) return;
  const base = a.expires_on > todayStr() ? a.expires_on : todayStr();
  try { await store.marAccPatch(a.id, { expires_on: addDays(base, 30), active: true }); toast(`Muddat: ${dmy(addDays(base, 30))} gacha`, 'ok'); } catch (e) { toast(e.message, 'bad'); }
  refresh();
};
actions.accToggle = async el => {
  const a = ST.accounts.find(x => x.id === el.dataset.id); if (!a) return;
  try { await store.marAccPatch(a.id, { active: !a.active }); toast(a.active ? "O'chirildi — kira olmaydi" : 'Yoqildi', 'ok'); } catch (e) { toast(e.message, 'bad'); }
  refresh();
};
actions.accDel = async el => {
  const a = ST.accounts.find(x => x.id === el.dataset.id); if (!a) return;
  if (!(await confirmBox("Loginni o'chirish", `${a.student_name} (${a.login}) va uning marafondagi barcha natijalari butunlay o'chadi.`, "O'chirish", true))) return;
  try { await store.marAccDelete(a.id); toast("O'chirildi", 'ok'); } catch (e) { toast(e.message, 'bad'); }
  refresh();
};

const fetchJson = async name => {
  const r = await fetch(name + '?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
const taskTitle = (mj, day, id) => mj.days.find(d => d.day === day)?.tasks.find(t => t.id === id)?.title || id;
const sameTasks = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

actions.marSync = async el => {
  const mj = ST?._mj; if (!mj?.days?.length) return toast('marathon.json topilmadi', 'bad');
  el.disabled = true;
  const issues = [], info = [];
  try {
    const refs = new Set();
    mj.days.forEach(d => d.tasks.forEach(t => { if (t.ref) refs.add(t.ref); }));
    let nTests = 0, skipped = 0, bundle = null;
    try { bundle = (await fetchJson('tests.json')).tests; }
    catch (e) { issues.push(`tests.json o'qilmadi (${e.message}). Fayl GitHub'da bormi va nomi aynan tests.json mi?`); }
    if (bundle) {
      const inFile = new Set(bundle.map(t => t.id));
      const testRefs = new Set(); mj.days.forEach(d => d.tasks.forEach(t => { if (t.ref && (t.type === 'reading' || t.type === 'listening')) testRefs.add(t.ref); }));
      const noFile = [...testRefs].filter(id => !inFile.has(id));
      if (noFile.length) issues.push(`tests.json da yo'q testlar: ${noFile.length} ta. Fayl eski bo'lishi mumkin (faylda ${bundle.length} ta test bor).`);
      const prot = new Set(await store.keyEditedIds().catch(() => []));
      const cand = bundle.filter(t => refs.has(t.id) || t.data?.marathon);
      const list = cand.filter(t => !prot.has(t.id)); skipped = cand.length - list.length;
      for (let i = 0; i < list.length; i += 4) {
        const batch = list.slice(i, i + 4).map(t => ({ published: true, ...t }));
        try { await store.saveTests(batch); nTests += batch.length; }
        catch { for (const t of batch) { try { await store.saveTests([t]); nTests++; } catch (e) { issues.push(`Test saqlanmadi: ${t.title} — ${e.message}`); } } }
      }
    }
    let nW = 0;
    for (const w of mj.writing || []) { try { await store.saveWritingTask({ published: true, image_url: '', ...w }); nW++; } catch (e) { issues.push(`Writing saqlanmadi: ${w.title} — ${e.message}`); } }
    try { await store.marSaveDays(Object.fromEntries(mj.days.map(d => [d.day, d.tasks.map(t => t.id)]))); }
    catch (e) { issues.push(`Kunlar ro'yxati saqlanmadi: ${e.message}`); }
    // saqlangandan keyin bazani tekshirish
    try {
      const ids = new Set(await store.testIds());
      const miss = [];
      mj.days.forEach(d => d.tasks.forEach(t => { if (t.ref && (t.type === 'reading' || t.type === 'listening') && !ids.has(t.ref)) miss.push(`Kun ${d.day}: ${t.title}`); }));
      if (miss.length) issues.push(`Bazada hali yo'q (${miss.length}): ${miss.slice(0, 10).join('; ')}${miss.length > 10 ? '…' : ''}`);
    } catch (e) { info.push('Bazani tekshirib bo\'lmadi: ' + e.message); }
    const msg = `${mj.days.length} kun, ${nTests} test, ${nW} writing${skipped ? `, ${skipped} test o'tkazildi (kalit tahrirlangan)` : ''}`;
    if (issues.length) {
      modal(`<h2>Sinxronlash: muammolar bor</h2><p class="muted">Saqlandi: ${esc(msg)}</p><ul style="line-height:1.7;padding-left:20px">${issues.map(x => `<li>${esc(x)}</li>`).join('')}</ul><button class="btn primary" data-act="closeModal">OK</button>`, true);
      toast('Muammolar bor — oynani o\'qing', 'bad');
    } else toast(`Tayyor: ${msg} · bazada tekshirildi ✓`, 'ok');
  } catch (e) { toast(e.message, 'bad'); }
  refresh();
};

actions.marCheck = async el => {
  const mj = ST?._mj; if (!mj?.days?.length) return toast('marathon.json topilmadi', 'bad');
  el.disabled = true; el.textContent = 'Tekshirilmoqda…';
  const lines = [], rows = [];
  try {
    let bundle = null;
    try { bundle = (await fetchJson('tests.json')).tests; lines.push([true, `tests.json: ${bundle.length} ta test (marathon testlari: ${bundle.filter(t => t.data?.marathon).length})`]); }
    catch (e) { lines.push([false, `tests.json o'qilmadi: ${e.message}`]); }
    lines.push([true, `marathon.json: ${mj.days.length} kun, ${(mj.writing || []).length} writing`]);
    const inFile = new Set((bundle || []).map(t => t.id));
    let dbIds = new Set(); try { dbIds = new Set(await store.testIds()); lines.push([true, `Bazada: ${dbIds.size} ta test`]); } catch (e) { lines.push([false, `Bazani o'qib bo'lmadi: ${e.message}`]); }
    let wIds = new Set(); try { wIds = new Set((await store.listWritingTasks()).map(w => w.id)); } catch { /* ignore */ }
    const serverDays = ST.days || {};
    for (const d of mj.days) {
      const probs = [];
      for (const t of d.tasks) {
        if (t.ref && (t.type === 'reading' || t.type === 'listening')) {
          if (!inFile.has(t.ref)) probs.push(`${t.title}: tests.json da yo'q`);
          if (!dbIds.has(t.ref)) probs.push(`${t.title}: bazada yo'q`);
        } else if (t.type === 'writing' && t.ref && wIds.size && !wIds.has(t.ref)) probs.push(`${t.title}: bazada yo'q (writing)`);
      }
      const srv = serverDays[d.day] || [], mine = d.tasks.map(t => t.id);
      if (!srv.length) probs.push('kun reja serverda yo\'q');
      else if (!sameTasks(srv, mine)) probs.push(`vazifalar ro'yxati farq qiladi (serverda ${srv.length} ta, faylda ${mine.length} ta)`);
      rows.push([d.day, probs]);
    }
  } catch (e) { lines.push([false, e.message]); }
  const bad = rows.filter(r => r[1].length);
  modal(`<h2>Kontent holati</h2>
    <ul style="line-height:1.7;padding-left:20px">${lines.map(([ok, t]) => `<li>${ok ? '✓' : '✗'} ${esc(t)}</li>`).join('')}</ul>
    ${bad.length ? `<p><b>${bad.length} ta kunda muammo bor:</b></p><ul style="line-height:1.7;padding-left:20px">${bad.map(([d, p]) => `<li><b>Kun ${d}:</b> ${p.map(esc).join(' · ')}</li>`).join('')}</ul><p class="muted">Tuzatish: GitHub'dagi tests.json va marathon.json yangi ekanini tekshiring, so'ng "Kontentni yuklash / yangilash" ni bosing.</p>`
      : `<p>✓ ${rows.length} kunning hammasi joyida: testlar ham faylda, ham bazada bor, kunlar ro'yxati mos.</p>`}
    <button class="btn primary" data-act="closeModal">OK</button>`, true);
  el.disabled = false; el.textContent = 'Tekshirish';
};
actions.marCommentDel = async el => {
  if (!(await confirmBox("Izohni o'chirish", "Bu izoh butunlay o'chadi.", "O'chirish", true))) return;
  try { await store.marCommentDelete(el.dataset.id); toast("O'chirildi", 'ok'); } catch (e) { toast(e.message, 'bad'); }
  refresh();
};
actions.marSettings = async () => {
  const w = Number($('#marWin').value), l = Number($('#marLim').value);
  if (!(w >= 2 && w <= 60 && l >= 1 && l <= 10)) return toast("Qiymatlar noto'g'ri", 'bad');
  try { await store.marSaveSettings({ window_days: w, miss_limit: l }); toast('Saqlandi', 'ok'); } catch (e) { toast(e.message, 'bad'); }
  refresh();
};
actions.marPromo = async el => {
  try { await store.marSaveSettings({ promo_on: el.checked }); toast(el.checked ? 'Reklama yoqildi' : "Reklama o'chirildi", 'ok'); } catch (e) { toast(e.message, 'bad'); }
};
actions.marOpenTo = async el => {
  const v = Number($('#mo-' + el.dataset.id).value);
  if (!(v >= 1 && v <= 35)) return toast("1–35 oralig'ida", 'bad');
  try { await store.marPatchStudent(el.dataset.id, { open_upto: v }); toast(`${v}-kungacha ochildi`, 'ok'); } catch (e) { toast(e.message, 'bad'); }
  refresh();
};
actions.marUnlock = async el => {
  if (!(await confirmBox('Qulfni ochish', "O'quvchi qaytadan boshlaydi: bugundan boshlab qoldirilgan kunlar hisoblanadi.", 'Ochish'))) return;
  try { await store.marUnlock(el.dataset.id); toast('Qulf ochildi', 'ok'); } catch (e) { toast(e.message, 'bad'); }
  refresh();
};
