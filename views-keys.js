// Teacher panel → test "Kalit" (javoblar) muharriri.
// Faqat javoblarni o'zgartiradi: savollar, audio, vaqtlar, marathon/qstart maydonlari saqlanib qoladi.
import { store } from './store.js';
import { esc } from './logic.js';
import { $, $$, actions, inputs, toast, go, confirmBox } from './ui.js';

const GAP_RE = /\[\[(.+?)\]\]/g;
const TFNG = ['True', 'False', 'Not Given'], YNNG = ['Yes', 'No', 'Not Given'];
let K = null;

const ctxOf = (txt, idx, len) => {
  const clean = s => String(s).replace(/\[\[.+?\]\]/g, '___').replace(/[#*]/g, '').replace(/\s+/g, ' ');
  return '…' + clean(txt.slice(Math.max(0, idx - 55), idx)) + ' [ ___ ] ' + clean(txt.slice(idx + len, idx + len + 35)) + '…';
};

function collect(t) {
  const rows = []; let n = Math.max(0, (Number(t.data?.qstart) || 1) - 1);
  (t.data?.parts || []).forEach((p, pi) => {
    let gi = 0;
    for (const m of String(p.text || '').matchAll(GAP_RE)) { n++; rows.push({ n, kind: 'gap', pi, field: 'text', gi: gi++, val: m[1].trim(), orig: m[1].trim(), ctx: ctxOf(p.text, m.index, m[0].length), part: p.title }); }
    (p.blocks || []).forEach((b, bi) => {
      let bg = 0;
      for (const m of String(b.body || '').matchAll(GAP_RE)) { n++; rows.push({ n, kind: 'gap', pi, bi, field: 'body', gi: bg++, val: m[1].trim(), orig: m[1].trim(), ctx: ctxOf(b.body, m.index, m[0].length), part: p.title }); }
      const choices = b.options?.length ? b.options : (p.options || []);
      (b.questions || []).forEach((q, qi) => { n++; rows.push({ n, kind: 'q', pi, bi, qi, type: q.type, val: q.answer ?? '', orig: q.answer ?? '', text: q.text || '', options: q.options, choices, part: p.title }); });
    });
  });
  return rows;
}

export async function keysEditor(root, id) {
  if (!store.isAdmin()) return go('#/admin');
  root.innerHTML = '<div class="loading">Loading…</div>';
  const t = await store.getTest(id);
  if (!t) { root.innerHTML = '<div class="wrap page"><div class="empty">Test not found.</div></div>'; return; }
  K = { t, rows: collect(t) };
  draw(root);
}

function widget(r, i) {
  const base = `data-in="key" data-i="${i}"`;
  const sel = (opts, labelOf = x => x) => `<select class="sel" ${base} style="width:100%"><option value=""></option>${opts.map(o => `<option value="${esc(o)}" ${String(r.val).toLowerCase() === String(o).toLowerCase() ? 'selected' : ''}>${esc(labelOf(o))}</option>`).join('')}</select>`;
  if (r.kind === 'q' && r.type === 'mcq') return sel((r.options || []).map(o => o.label), l => { const o = r.options.find(x => x.label === l); return `${l}) ${(o?.text || '').slice(0, 40)}`; });
  if (r.kind === 'q' && r.type === 'match') return sel((r.choices || []).map(o => o.label), l => { const o = r.choices.find(x => x.label === l); return o?.text ? `${l}) ${o.text.slice(0, 40)}` : l; });
  if (r.kind === 'q' && r.type === 'tfng') return sel(TFNG);
  if (r.kind === 'q' && r.type === 'ynng') return sel(YNNG);
  return `<input class="inp" ${base} value="${esc(r.val)}" placeholder="javob / variant" style="width:100%">`;
}

function draw(root) {
  const { t, rows } = K, edited = !!t.data?.keyEdited;
  const changed = rows.filter(r => String(r.val) !== String(r.orig)).length;
  root.innerHTML = `<div class="wrap page">
    <a class="muted" href="#/admin">← Teacher panel</a>
    <div class="row between wrapx mt"><div><h1 class="ptitle" style="font-size:26px">Kalit: ${esc(t.title)}</h1>
      <p class="muted" style="font-size:14px">${rows.length} ta javob. Faqat javoblar o'zgaradi — savollar, audio, vaqtlar va Marafon bog'lanishi o'zgarmaydi. Oldin topshirilgan natijalar qayta hisoblanmaydi.</p></div>
      <div class="row"><button class="btn primary" data-act="keySave" id="keySaveBtn">Saqlash <span id="keyCnt">${changed ? '(' + changed + ')' : ''}</span></button></div></div>
    ${edited ? `<div class="panel mt" style="border-color:var(--warn,#c90)"><b>Bu test qo'lda tahrirlangan.</b> Sinxronlashda (tests.json dan yuklash) bu testga tegilmaydi. Fayldagi versiyaga qaytarmoqchi bo'lsangiz: <button class="btn sm" data-act="keyUnlock">Faylga qaytarishga ruxsat berish</button></div>` : `<p class="muted" style="font-size:13px">Saqlangach bu test "qo'lda tahrirlangan" deb belgilanadi va keyingi sinxronlash uni ustidan yozmaydi.</p>`}
    <div class="tablewrap mt"><table style="table-layout:fixed;width:100%"><colgroup><col style="width:48px"><col style="width:130px"><col><col style="width:300px"></colgroup><thead><tr><th>№</th><th>Qism</th><th>Savol / joy</th><th>Javob</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr data-row="${i}"><td><b>${r.n}</b></td><td class="muted" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.part || '')}</td>
      <td style="font-size:14px;white-space:normal;word-break:break-word;overflow:hidden">${r.kind === 'gap' ? `<span class="muted">${esc(r.ctx)}</span>` : esc((r.text || '').slice(0, 160))}</td>
      <td>${widget(r, i)}${r.kind === 'gap' || r.type === 'fill' ? '<br><small class="muted">variantlar: / bilan ajrating</small>' : ''}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="row mt2"><div class="grow"></div><button class="btn primary" data-act="keySave">Saqlash</button></div></div>`;
}

inputs.key = el => {
  const r = K?.rows[+el.dataset.i]; if (!r) return;
  r.val = el.value;
  const row = el.closest('tr'); if (row) row.style.background = String(r.val) !== String(r.orig) ? 'rgba(255,200,0,.12)' : '';
  const c = K.rows.filter(x => String(x.val) !== String(x.orig)).length;
  const cnt = $('#keyCnt'); if (cnt) cnt.textContent = c ? '(' + c + ')' : '';
};

function apply(t, rows) {
  const data = JSON.parse(JSON.stringify(t.data || {}));
  for (const r of rows) if (r.kind === 'q') data.parts[r.pi].blocks[r.bi].questions[r.qi].answer = String(r.val).trim();
  const groups = new Map();
  for (const r of rows) if (r.kind === 'gap') { const k = r.pi + '|' + (r.bi ?? '') + '|' + r.field; (groups.get(k) || groups.set(k, []).get(k)).push(r); }
  for (const [, list] of groups) {
    const r0 = list[0], holder = r0.field === 'text' ? data.parts[r0.pi] : data.parts[r0.pi].blocks[r0.bi];
    let i = 0; holder[r0.field] = String(holder[r0.field]).replace(GAP_RE, () => `[[${String(list[i++].val).trim()}]]`);
  }
  data.keyEdited = true; data.keyEditedAt = new Date().toISOString();
  return { ...t, data };
}

actions.keySave = async () => {
  const bad = K.rows.filter(r => !String(r.val).trim() || /\]\]|\[\[/.test(String(r.val)));
  if (bad.length) return toast(`Bo'sh yoki noto'g'ri javob: ${bad.slice(0, 8).map(r => r.n).join(', ')}`, 'bad');
  const ch = K.rows.filter(r => String(r.val) !== String(r.orig));
  if (!ch.length && K.t.data?.keyEdited) return toast("O'zgarish yo'q");
  if (!(await confirmBox('Kalitni saqlaysizmi?', ch.length ? `${ch.length} ta javob o'zgaradi: ${ch.slice(0, 12).map(r => r.n + ' → ' + r.val).join(', ')}${ch.length > 12 ? '…' : ''}` : "Hech narsa o'zgarmagan, faqat tahrirlangan deb belgilanadi.", 'Saqlash'))) return;
  try {
    const saved = await store.saveTest(apply(K.t, K.rows));
    toast('Kalit saqlandi', 'ok');
    K.t = saved?.data ? saved : apply(K.t, K.rows); K.rows = collect(K.t); draw($('#view'));
  } catch (e) { toast(e.message, 'bad'); }
};
actions.keyUnlock = async () => {
  if (!(await confirmBox('Faylga qaytarishga ruxsat berasizmi?', "Keyingi sinxronlashda bu test tests.json dagi versiya bilan almashtiriladi (qo'lda kiritilgan javoblar yo'qoladi).", 'Ruxsat berish'))) return;
  try {
    const t = JSON.parse(JSON.stringify(K.t)); delete t.data.keyEdited; delete t.data.keyEditedAt;
    const saved = await store.saveTest(t); K.t = saved?.data ? saved : t; draw($('#view')); toast('Tayyor', 'ok');
  } catch (e) { toast(e.message, 'bad'); }
};
