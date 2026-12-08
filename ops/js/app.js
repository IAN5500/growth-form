import { html, render, useState, useMemo, useEffect } from '../vendor/preact-htm.js';
import { load, save, uid, downloadJson, emptyState } from './store.js';
import { generateDemoKpi, TIER_LABEL } from './seed.js';
import {
  sum, derived, periods, prevPeriod, filterRows, byItem, detectAnomalies,
  importKpiCsv, mergeKpi, pct, money, num, METRIC_LABEL,
} from './kpi.js';

const ROLES = {
  boss: { label: '老闆／高層', pages: ['dash', 'meet', 'actions', 'import', 'settings'], allClinics: true },
  manager: { label: '院區主管', pages: ['dash', 'meet', 'actions', 'import'] },
  doctor: { label: '醫師', pages: ['dash', 'meet', 'actions'] },
  staff: { label: '櫃台／諮詢／護理', pages: ['actions', 'meet'] },
};
const PAGE_LABEL = { dash: 'KPI 儀表板', meet: '會議', actions: '待辦追蹤', import: '資料匯入', settings: '設定' };
const MEETING_TYPES = {
  weekly: { label: '院區週會', hint: '每週固定，30 分鐘：上週待辦 → 數字異常 → 本週行動' },
  monthly: { label: '經營月會', hint: '每月第一週，90 分鐘：各體系獲利項目漏斗、旗艦進度、人力' },
  brand: { label: '體系會議', hint: '同科別跨院區，對齊 SOP、話術、定價、內容' },
};
const STATUS = ['待辦', '進行中', '卡關', '完成'];
const today = () => new Date().toISOString().slice(0, 10);

function App() {
  const [state, setState] = useState(load);
  const [role, setRole] = useState(() => sessionGet('role') || 'boss');
  const [clinicId, setClinicId] = useState(() => sessionGet('clinic') || state.clinics[0]?.id);
  const [me, setMe] = useState(() => sessionGet('me') || '');
  const [page, setPage] = useState('dash');
  const [saved, setSaved] = useState(true);

  const update = (fn) => setState(s => { const n = fn(structuredClone(s)); setSaved(save(n)); return n; });
  useEffect(() => { sessionSet('role', role); sessionSet('clinic', clinicId); sessionSet('me', me); }, [role, clinicId, me]);

  const r = ROLES[role];
  const pages = r.pages;
  const curPage = pages.includes(page) ? page : pages[0];
  const scope = r.allClinics ? null : [clinicId];
  const ctx = { state, update, role, scope, clinicId, me };

  return html`
    <header class="top">
      <div class="brand">診所營運中台<span class="ver">v0.1</span></div>
      <div class="who">
        <select value=${role} onChange=${e => setRole(e.target.value)} aria-label="角色">
          ${Object.entries(ROLES).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}
        </select>
        ${!r.allClinics && html`
          <select value=${clinicId} onChange=${e => setClinicId(e.target.value)} aria-label="院區">
            ${state.clinics.map(c => html`<option value=${c.id}>${c.name}</option>`)}
          </select>`}
        <input class="me" placeholder="我的名字" value=${me} onInput=${e => setMe(e.target.value)} />
      </div>
    </header>
    <nav class="tabs">
      ${pages.map(p => html`<button class=${p === curPage ? 'on' : ''} onClick=${() => setPage(p)}>${PAGE_LABEL[p]}</button>`)}
    </nav>
    ${!saved && html`<div class="warn">瀏覽器無法儲存資料（可能是無痕模式）。請到「設定」匯出備份。</div>`}
    ${state.kpi.some(k => k.demo) && html`<div class="note">目前顯示的是<b>示範資料</b>，不是真實數字。匯入 HIS 資料後會自動取代。</div>`}
    <main>
      ${curPage === 'dash' && html`<${Dashboard} ...${ctx} />`}
      ${curPage === 'meet' && html`<${Meetings} ...${ctx} />`}
      ${curPage === 'actions' && html`<${Actions} ...${ctx} />`}
      ${curPage === 'import' && html`<${Import} ...${ctx} />`}
      ${curPage === 'settings' && html`<${Settings} ...${ctx} />`}
    </main>`;
}

function sessionGet(k) { try { return localStorage.getItem('clinic-ops-ui-' + k); } catch { return null; } }
function sessionSet(k, v) { try { localStorage.setItem('clinic-ops-ui-' + k, v ?? ''); } catch {} }

// ================= 儀表板 =================
function Dashboard({ state, update, scope }) {
  const ps = periods(state.kpi);
  const [period, setPeriod] = useState(ps[ps.length - 1]);
  const [brandId, setBrandId] = useState('');
  const [clinicSel, setClinicSel] = useState('');

  if (!ps.length) return html`
    <div class="empty">
      <p>還沒有 KPI 資料。</p>
      <p>請到「資料匯入」上傳 HIS 匯出的 CSV，或先載入示範資料看看畫面。</p>
      <button class="primary" onClick=${() => update(s => ({ ...s, kpi: generateDemoKpi(6, s.clinics, s.items) }))}>載入示範資料</button>
    </div>`;

  const p = ps.includes(period) ? period : ps[ps.length - 1];
  let clinics = state.clinics.filter(c => !scope || scope.includes(c.id));
  if (brandId) clinics = clinics.filter(c => c.brandId === brandId);
  if (clinicSel) clinics = clinics.filter(c => c.id === clinicSel);
  const cids = clinics.map(c => c.id);
  const brandIds = new Set(clinics.map(c => c.brandId));
  const items = state.items.filter(i => brandIds.has(i.brandId));

  const cur = sum(filterRows(state.kpi, { period: p, clinicIds: cids }));
  const pre = sum(filterRows(state.kpi, { period: prevPeriod(p), clinicIds: cids }));
  const d = derived(cur), dp = derived(pre);
  const rows = byItem(state.kpi, p, cids, items);
  const anomalies = detectAnomalies(state, p, cids);
  const trend = ps.slice(-6).map(x => ({ p: x, v: sum(filterRows(state.kpi, { period: x, clinicIds: cids })).revenue }));
  const maxT = Math.max(...trend.map(t => t.v), 1);

  const clinicRank = clinics.map(c => {
    const t = sum(filterRows(state.kpi, { period: p, clinicIds: [c.id] }));
    const tp = sum(filterRows(state.kpi, { period: prevPeriod(p), clinicIds: [c.id] }));
    return { c, t, tp, d: derived(t) };
  }).sort((a, b) => b.t.revenue - a.t.revenue);

  return html`
    <div class="filters">
      <label>月份 <select value=${p} onChange=${e => setPeriod(e.target.value)}>${ps.slice().reverse().map(x => html`<option value=${x}>${x}</option>`)}</select></label>
      ${!scope && html`
        <label>體系 <select value=${brandId} onChange=${e => { setBrandId(e.target.value); setClinicSel(''); }}>
          <option value="">全部</option>${state.brands.map(b => html`<option value=${b.id}>${b.name}</option>`)}
        </select></label>
        <label>院區 <select value=${clinicSel} onChange=${e => setClinicSel(e.target.value)}>
          <option value="">全部</option>${state.clinics.filter(c => !brandId || c.brandId === brandId).map(c => html`<option value=${c.id}>${c.name}</option>`)}
        </select></label>`}
    </div>

    <section class="tiles">
      <${Tile} label="營收" v=${money(cur.revenue)} delta=${chg(cur.revenue, pre.revenue)} />
      <${Tile} label="成交／手術" v=${num(cur.deals)} delta=${chg(cur.deals, pre.deals)} />
      <${Tile} label="名單→諮詢" v=${pct(d.leadToConsult)} delta=${chg(d.leadToConsult, dp.leadToConsult)} />
      <${Tile} label="諮詢→成交" v=${pct(d.consultToDeal)} delta=${chg(d.consultToDeal, dp.consultToDeal)} />
      <${Tile} label="客單價" v=${money(d.avgTicket)} delta=${chg(d.avgTicket, dp.avgTicket)} />
      <${Tile} label="跨科轉介" v=${num(cur.referrals)} delta=${chg(cur.referrals, pre.referrals)} />
    </section>

    <div class="grid2">
      <section class="card">
        <h2>需要處理（自動偵測，${anomalies.length} 項）</h2>
        ${anomalies.length === 0 ? html`<p class="muted">本期沒有偵測到異常。</p>` : html`
          <ul class="alerts">${anomalies.slice(0, 12).map(a => html`<li class=${a.level}>${a.text}</li>`)}</ul>
          ${anomalies.length > 12 && html`<p class="muted">還有 ${anomalies.length - 12} 項，建立會議時會全部帶入議程。</p>`}`}
      </section>
      <section class="card">
        <h2>近 6 個月營收</h2>
        <div class="bars">
          ${trend.map(t => html`<div class="bar"><div class="fill" style=${`height:${(t.v / maxT) * 100}%`} title=${money(t.v)}></div><span>${t.p.slice(5)}月</span></div>`)}
        </div>
      </section>
    </div>

    <section class="card">
      <h2>獲利項目漏斗（${p}，與上月比較）</h2>
      <div class="tablewrap"><table>
        <thead><tr><th>項目</th><th>類型</th><th>名單</th><th>諮詢</th><th>成交</th><th>名單→諮詢</th><th>諮詢→成交</th><th>客單價</th><th>營收</th><th>營收變化</th></tr></thead>
        <tbody>${rows.sort((a, b) => b.cur.revenue - a.cur.revenue).map(x => html`
          <tr>
            <td>${x.item.name}</td>
            <td><span class=${'tier ' + x.item.tier}>${TIER_LABEL[x.item.tier]}</span></td>
            <td>${num(x.cur.leads)}</td><td>${num(x.cur.consults)}</td><td>${num(x.cur.deals)}</td>
            <td>${pct(x.d.leadToConsult)}</td><td>${pct(x.d.consultToDeal)}</td>
            <td>${money(x.d.avgTicket)}</td><td>${money(x.cur.revenue)}</td>
            <td><${Delta} v=${chg(x.cur.revenue, x.pre.revenue)} /></td>
          </tr>`)}</tbody>
      </table></div>
    </section>

    ${clinics.length > 1 && html`
      <section class="card">
        <h2>院區排名</h2>
        <div class="tablewrap"><table>
          <thead><tr><th>院區</th><th>營收</th><th>變化</th><th>成交</th><th>諮詢→成交</th><th>轉介</th></tr></thead>
          <tbody>${clinicRank.map(x => html`<tr>
            <td>${x.c.name}</td><td>${money(x.t.revenue)}</td><td><${Delta} v=${chg(x.t.revenue, x.tp.revenue)} /></td>
            <td>${num(x.t.deals)}</td><td>${pct(x.d.consultToDeal)}</td><td>${num(x.t.referrals)}</td></tr>`)}</tbody>
        </table></div>
      </section>`}`;
}

const chg = (a, b) => (a == null || b == null || b === 0 ? null : a / b - 1);
const Delta = ({ v }) => v == null ? html`<span class="muted">—</span>` :
  html`<span class=${v >= 0 ? 'up' : 'down'}>${v >= 0 ? '▲' : '▼'} ${Math.abs(v * 100).toFixed(1)}%</span>`;
const Tile = ({ label, v, delta }) => html`<div class="tile"><div class="tl">${label}</div><div class="tv">${v}</div><${Delta} v=${delta} /></div>`;

// ================= 會議 =================
function Meetings({ state, update, scope, clinicId, role }) {
  const [openId, setOpenId] = useState(null);
  const visible = state.meetings
    .filter(m => !scope || m.scope === 'all' || scope.includes(m.scope) || state.clinics.find(c => c.id === scope[0])?.brandId === m.scope)
    .sort((a, b) => b.date.localeCompare(a.date));
  const open = state.meetings.find(m => m.id === openId);
  if (open) return html`<${MeetingDetail} m=${open} state=${state} update=${update} back=${() => setOpenId(null)} canEdit=${role !== 'staff'} />`;

  const create = (type) => {
    const id = uid();
    const ps = periods(state.kpi);
    const p = ps[ps.length - 1];
    const sc = scope ? scope[0] : 'all';
    const cids = scope || null;
    const overdue = state.actions.filter(a => a.status !== '完成' && (!cids || cids.includes(a.clinicId)));
    const agenda = [
      ...overdue.map(a => ({ text: `【追蹤】${a.text}（${a.owner || '未指派'}，${a.due || '無期限'}，${a.status}）`, source: 'action', clinicId: a.clinicId })),
    ];
    // 會議要開得完：數字異常只帶最嚴重的 10 項，其餘留在儀表板
    const an = p ? detectAnomalies(state, p, cids) : [];
    agenda.push(...an.slice(0, 10).map(a => ({ text: `【數字】${a.text}`, source: 'kpi', clinicId: a.clinicId })));
    if (an.length > 10) agenda.push({ text: `【數字】另有 ${an.length - 10} 項較輕微的異常，請各負責人會後在儀表板自行檢視`, source: 'kpi' });
    update(s => {
      s.meetings.push({ id, type, date: today(), scope: sc, title: `${MEETING_TYPES[type].label} ${today()}`,
        attendees: '', agenda, notes: '', createdAt: Date.now() });
      return s;
    });
    setOpenId(id);
  };

  return html`
    ${role !== 'staff' && html`
      <section class="card">
        <h2>開一場會議</h2>
        <p class="muted">議程會自動帶入：尚未完成的待辦，以及最新月份的 KPI 異常。</p>
        <div class="mtypes">${Object.entries(MEETING_TYPES).map(([k, v]) => html`
          <button class="mtype" onClick=${() => create(k)}><b>${v.label}</b><span>${v.hint}</span></button>`)}</div>
      </section>`}
    <section class="card">
      <h2>會議紀錄</h2>
      ${visible.length === 0 ? html`<p class="muted">還沒有會議。</p>` : html`
        <ul class="list">${visible.map(m => {
          const acts = state.actions.filter(a => a.meetingId === m.id);
          const done = acts.filter(a => a.status === '完成').length;
          return html`<li onClick=${() => setOpenId(m.id)}>
            <b>${m.title}</b><span class="muted">${scopeName(state, m.scope)}｜決議 ${acts.length} 項，完成 ${done}</span></li>`;
        })}</ul>`}
    </section>`;
}

function scopeName(state, sc) {
  if (sc === 'all') return '全集團';
  return state.clinics.find(c => c.id === sc)?.name || state.brands.find(b => b.id === sc)?.name || sc;
}

function MeetingDetail({ m, state, update, back, canEdit }) {
  const set = (patch) => update(s => { Object.assign(s.meetings.find(x => x.id === m.id), patch); return s; });
  const acts = state.actions.filter(a => a.meetingId === m.id);
  const [draft, setDraft] = useState({ text: '', owner: '', due: '', clinicId: state.clinics.some(c => c.id === m.scope) ? m.scope : '' });
  const [newAgenda, setNewAgenda] = useState('');

  const addAction = () => {
    if (!draft.text.trim()) return;
    update(s => { s.actions.push({ id: uid(), meetingId: m.id, ...draft, status: '待辦', createdAt: Date.now() }); return s; });
    setDraft({ ...draft, text: '', owner: '', due: '' });
  };
  const agendaToAction = (a) => setDraft({ ...draft, text: a.text.replace(/^【.+?】/, ''), clinicId: a.clinicId || draft.clinicId });

  return html`
    <button class="link" onClick=${back}>← 返回會議列表</button>
    <section class="card">
      <input class="title" value=${m.title} disabled=${!canEdit} onChange=${e => set({ title: e.target.value })} />
      <div class="row">
        <label>日期 <input type="date" value=${m.date} disabled=${!canEdit} onChange=${e => set({ date: e.target.value })} /></label>
        <label>範圍 <select value=${m.scope} disabled=${!canEdit} onChange=${e => set({ scope: e.target.value })}>
          <option value="all">全集團</option>
          <optgroup label="體系">${state.brands.map(b => html`<option value=${b.id}>${b.name}</option>`)}</optgroup>
          <optgroup label="院區">${state.clinics.map(c => html`<option value=${c.id}>${c.name}</option>`)}</optgroup>
        </select></label>
        <label class="grow">出席 <input value=${m.attendees} disabled=${!canEdit} placeholder="例：王店長、李醫師、陳諮詢師" onChange=${e => set({ attendees: e.target.value })} /></label>
      </div>
      <p class="muted">${MEETING_TYPES[m.type]?.hint}</p>
    </section>

    <section class="card">
      <h2>議程（${m.agenda.length}）</h2>
      <ol class="agenda">${m.agenda.map((a, i) => html`<li class=${a.source}>
        <span>${a.text}</span>
        ${canEdit && html`<span class="acts">
          <button class="mini" onClick=${() => agendaToAction(a)}>轉成決議</button>
          <button class="mini ghost" onClick=${() => set({ agenda: m.agenda.filter((_, j) => j !== i) })}>刪除</button></span>`}
      </li>`)}</ol>
      ${canEdit && html`<div class="row">
        <input class="grow" placeholder="新增議程…" value=${newAgenda} onInput=${e => setNewAgenda(e.target.value)}
          onKeyDown=${e => { if (e.key === 'Enter' && newAgenda.trim()) { set({ agenda: [...m.agenda, { text: newAgenda, source: 'manual' }] }); setNewAgenda(''); } }} />
      </div>`}
    </section>

    <section class="card">
      <h2>討論紀錄</h2>
      <textarea rows="6" disabled=${!canEdit} value=${m.notes} placeholder="重點、共識、不同意見…" onChange=${e => set({ notes: e.target.value })}></textarea>
    </section>

    <section class="card">
      <h2>決議與待辦（每項都要有負責人、期限）</h2>
      ${canEdit && html`<div class="row actform">
        <input class="grow" placeholder="要做什麼（具體、可驗收）" value=${draft.text} onInput=${e => setDraft({ ...draft, text: e.target.value })} />
        <input placeholder="負責人" value=${draft.owner} onInput=${e => setDraft({ ...draft, owner: e.target.value })} />
        <input type="date" value=${draft.due} onInput=${e => setDraft({ ...draft, due: e.target.value })} />
        <select value=${draft.clinicId} onChange=${e => setDraft({ ...draft, clinicId: e.target.value })}>
          <option value="">（不限院區）</option>${state.clinics.map(c => html`<option value=${c.id}>${c.name}</option>`)}
        </select>
        <button class="primary" disabled=${!draft.text.trim() || !draft.owner.trim() || !draft.due} onClick=${addAction}>新增</button>
      </div>`}
      <${ActionTable} acts=${acts} state=${state} update=${update} />
    </section>`;
}

// ================= 待辦追蹤 =================
function Actions({ state, update, scope, me, role }) {
  const [filter, setFilter] = useState(role === 'staff' ? 'mine' : 'open');
  let acts = state.actions.filter(a => !scope || !a.clinicId || scope.includes(a.clinicId));
  if (filter === 'mine') acts = acts.filter(a => me && a.owner.includes(me));
  if (filter === 'open') acts = acts.filter(a => a.status !== '完成');
  if (filter === 'overdue') acts = acts.filter(a => isOverdue(a));
  const all = state.actions.filter(a => !scope || !a.clinicId || scope.includes(a.clinicId));
  const doneOnTime = all.filter(a => a.status === '完成' && a.doneAt && a.due && new Date(a.doneAt).toISOString().slice(0, 10) <= a.due).length;
  const doneTotal = all.filter(a => a.status === '完成').length;

  return html`
    <section class="tiles">
      <${Tile} label="未完成" v=${all.filter(a => a.status !== '完成').length} />
      <${Tile} label="已逾期" v=${all.filter(isOverdue).length} />
      <${Tile} label="卡關" v=${all.filter(a => a.status === '卡關').length} />
      <${Tile} label="準時完成率" v=${doneTotal ? pct(doneOnTime / doneTotal) : '—'} />
    </section>
    <div class="filters">
      ${[['open', '未完成'], ['overdue', '已逾期'], ['mine', '指派給我'], ['all', '全部']].map(([k, l]) =>
        html`<button class=${'chip ' + (filter === k ? 'on' : '')} onClick=${() => setFilter(k)}>${l}</button>`)}
      ${filter === 'mine' && !me && html`<span class="muted">請在右上角輸入你的名字</span>`}
    </div>
    <section class="card"><${ActionTable} acts=${acts} state=${state} update=${update} showMeeting /></section>`;
}

const isOverdue = (a) => a.status !== '完成' && a.due && a.due < today();

function ActionTable({ acts, state, update, showMeeting }) {
  const setStatus = (id, status) => update(s => {
    const a = s.actions.find(x => x.id === id);
    a.status = status; a.doneAt = status === '完成' ? Date.now() : undefined;
    return s;
  });
  if (!acts.length) return html`<p class="muted">沒有項目。</p>`;
  const sorted = acts.slice().sort((a, b) => (a.status === '完成') - (b.status === '完成') || (a.due || '9').localeCompare(b.due || '9'));
  return html`<div class="tablewrap"><table>
    <thead><tr><th>待辦</th><th>負責人</th><th>期限</th><th>院區</th>${showMeeting && html`<th>來源會議</th>`}<th>狀態</th></tr></thead>
    <tbody>${sorted.map(a => html`<tr class=${isOverdue(a) ? 'overdue' : a.status === '完成' ? 'done' : ''}>
      <td>${a.text}</td><td>${a.owner}</td><td>${a.due}${isOverdue(a) ? ' ⚠' : ''}</td>
      <td>${state.clinics.find(c => c.id === a.clinicId)?.name || '—'}</td>
      ${showMeeting && html`<td>${state.meetings.find(m => m.id === a.meetingId)?.title || '—'}</td>`}
      <td><select value=${a.status} onChange=${e => setStatus(a.id, e.target.value)}>${STATUS.map(s => html`<option value=${s}>${s}</option>`)}</select></td>
    </tr>`)}</tbody></table></div>`;
}

// ================= 匯入 =================
function Import({ state, update, scope }) {
  const [result, setResult] = useState(null);
  const onFile = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const text = await f.text();
    let { rows, errors } = importKpiCsv(text, state);
    if (scope) {
      const out = rows.filter(r => !scope.includes(r.clinicId));
      if (out.length) errors = [...errors, `略過 ${out.length} 列非本院區的資料`];
      rows = rows.filter(r => scope.includes(r.clinicId));
    }
    setResult({ name: f.name, rows, errors });
    e.target.value = '';
  };
  const commit = () => {
    update(s => ({ ...s, kpi: mergeKpi(s.kpi, result.rows) }));
    setResult({ ...result, committed: true });
  };
  return html`
    <section class="card">
      <h2>匯入 HIS 月報（CSV）</h2>
      <ol class="steps">
        <li>從 HIS 匯出當月各項目的統計，存成 CSV（Excel → 另存新檔 → CSV UTF-8）。</li>
        <li>欄位：<code>月份, 診所, 項目, 名單數, 諮詢數, 成交數, 營收, 回診數, 轉介數, 醫師</code>（醫師可省略）。</li>
        <li>診所、項目名稱要和「設定」頁一致。月份可寫 2026-11 或 115/11。</li>
        <li>同月份＋院區＋項目重複匯入會覆蓋舊資料，可放心重匯。</li>
      </ol>
      <p><a href="templates/kpi-import-template.csv" download>下載範本 CSV</a></p>
      <p class="muted">只匯入<b>統計數字</b>，不要放病患姓名、病歷號或任何個資。</p>
      <input type="file" accept=".csv,text/csv" onChange=${onFile} />
    </section>
    ${result && html`<section class="card">
      <h2>${result.name}</h2>
      <p>可匯入 <b>${result.rows.length}</b> 列，問題 <b>${result.errors.length}</b> 項。</p>
      ${result.errors.length > 0 && html`<ul class="alerts">${result.errors.slice(0, 30).map(e => html`<li class="mid">${e}</li>`)}</ul>`}
      ${result.committed ? html`<p class="ok">已匯入。示範資料已清除。</p>` :
        html`<button class="primary" disabled=${!result.rows.length} onClick=${commit}>確認匯入 ${result.rows.length} 列</button>`}
    </section>`}`;
}

// ================= 設定 =================
function Settings({ state, update }) {
  const [txt, setTxt] = useState('');
  const restore = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.clinics) || !Array.isArray(data.kpi)) throw new Error();
      if (confirm('這會覆蓋目前所有資料，確定還原？')) update(() => ({ ...emptyState(), ...data }));
    } catch { alert('檔案格式不正確'); }
  };
  const addClinic = () => {
    const [brandId, name] = txt.split('|').map(s => s && s.trim());
    if (!state.brands.find(b => b.id === brandId) || !name) { alert('格式：體系代碼|院區名稱，例：yuta|佑達 板橋'); return; }
    update(s => { s.clinics.push({ id: `${brandId}-${uid()}`, brandId, name }); return s; });
    setTxt('');
  };
  return html`
    <section class="card">
      <h2>異常門檻</h2>
      <div class="row">
        <label>諮詢→成交率下降超過 <input type="number" value=${state.settings.convDropPct} onChange=${e => update(s => { s.settings.convDropPct = +e.target.value; return s; })} />%</label>
        <label>營收下降超過 <input type="number" value=${state.settings.revenueDropPct} onChange=${e => update(s => { s.settings.revenueDropPct = +e.target.value; return s; })} />%</label>
      </div>
    </section>
    <section class="card">
      <h2>院區（${state.clinics.length}）</h2>
      <div class="tablewrap"><table><thead><tr><th>院區</th><th>體系</th><th>代碼</th><th></th></tr></thead><tbody>
        ${state.clinics.map(c => html`<tr>
          <td><input value=${c.name} onChange=${e => update(s => { s.clinics.find(x => x.id === c.id).name = e.target.value; return s; })} /></td>
          <td>${state.brands.find(b => b.id === c.brandId)?.name}</td><td class="muted">${c.id}</td>
          <td><button class="mini ghost" onClick=${() => confirm(`刪除 ${c.name}？`) && update(s => { s.clinics = s.clinics.filter(x => x.id !== c.id); return s; })}>刪除</button></td>
        </tr>`)}
      </tbody></table></div>
      <div class="row"><input class="grow" placeholder="新增院區：體系代碼|院區名稱（體系代碼：${state.brands.map(b => b.id).join('、')}）" value=${txt} onInput=${e => setTxt(e.target.value)} /><button onClick=${addClinic}>新增</button></div>
    </section>
    <section class="card">
      <h2>獲利項目（${state.items.length}）</h2>
      <div class="tablewrap"><table><thead><tr><th>項目</th><th>體系</th><th>類型</th></tr></thead><tbody>
        ${state.items.map(it => html`<tr>
          <td><input value=${it.name} onChange=${e => update(s => { s.items.find(x => x.id === it.id).name = e.target.value; return s; })} /></td>
          <td>${state.brands.find(b => b.id === it.brandId)?.name}</td>
          <td><select value=${it.tier} onChange=${e => update(s => { s.items.find(x => x.id === it.id).tier = e.target.value; return s; })}>
            ${Object.entries(TIER_LABEL).map(([k, v]) => html`<option value=${k}>${v}</option>`)}</select></td>
        </tr>`)}
      </tbody></table></div>
    </section>
    <section class="card">
      <h2>備份</h2>
      <p class="muted">第一版資料只存在這台電腦的瀏覽器。請每週匯出備份，換電腦時用還原。</p>
      <div class="row">
        <button onClick=${() => downloadJson(state)}>匯出備份</button>
        <label class="btn">還原備份<input type="file" accept=".json" hidden onChange=${restore} /></label>
        <button class="ghost" onClick=${() => confirm('清除所有 KPI 資料？') && update(s => ({ ...s, kpi: [] }))}>清除 KPI 資料</button>
      </div>
    </section>`;
}

const root = document.getElementById('root');
root.textContent = '';
render(html`<${App} />`, root);
