// KPI 計算、異常偵測、CSV 匯入。純函式，不碰畫面，可單獨測試。

export const METRICS = ['leads', 'consults', 'deals', 'revenue', 'revisits', 'referrals'];
export const METRIC_LABEL = {
  leads: '名單／詢問', consults: '諮詢／初診', deals: '成交／手術',
  revenue: '營收', revisits: '回診', referrals: '跨科轉介',
};

export const sum = (rows) => {
  const t = Object.fromEntries(METRICS.map(m => [m, 0]));
  for (const r of rows) for (const m of METRICS) t[m] += Number(r[m]) || 0;
  return t;
};

export const ratio = (a, b) => (b > 0 ? a / b : null);

export function derived(t) {
  return {
    leadToConsult: ratio(t.consults, t.leads),
    consultToDeal: ratio(t.deals, t.consults),
    avgTicket: ratio(t.revenue, t.deals),
    revisitRate: ratio(t.revisits, t.deals),
  };
}

export const periods = (kpi) => [...new Set(kpi.map(r => r.period))].sort();

export function prevPeriod(p) {
  const [y, m] = p.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function filterRows(kpi, { period, clinicIds, itemIds }) {
  return kpi.filter(r =>
    (!period || r.period === period) &&
    (!clinicIds || clinicIds.includes(r.clinicId)) &&
    (!itemIds || itemIds.includes(r.itemId)));
}

// 依項目彙總：本期 vs 上期
export function byItem(kpi, period, clinicIds, items) {
  const prev = prevPeriod(period);
  return items.map(it => {
    const cur = sum(filterRows(kpi, { period, clinicIds, itemIds: [it.id] }));
    const pre = sum(filterRows(kpi, { period: prev, clinicIds, itemIds: [it.id] }));
    return { item: it, cur, pre, d: derived(cur), dp: derived(pre) };
  }).filter(x => x.cur.leads + x.cur.revenue + x.pre.leads + x.pre.revenue > 0);
}

// 異常規則 → 自動進會議議程
export function detectAnomalies(state, period, clinicIds) {
  const { convDropPct, revenueDropPct } = state.settings;
  const clinics = state.clinics.filter(c => !clinicIds || clinicIds.includes(c.id));
  const out = [];
  for (const c of clinics) {
    const items = state.items.filter(i => i.brandId === c.brandId);
    for (const x of byItem(state.kpi, period, [c.id], items)) {
      const name = `${c.name}｜${x.item.name}`;
      if (x.d.consultToDeal != null && x.dp.consultToDeal != null && x.dp.consultToDeal > 0) {
        const drop = (1 - x.d.consultToDeal / x.dp.consultToDeal) * 100;
        if (drop >= convDropPct) out.push({ level: 'high', clinicId: c.id, itemId: x.item.id,
          text: `${name}：諮詢→成交率 ${pct(x.dp.consultToDeal)} → ${pct(x.d.consultToDeal)}（下降 ${drop.toFixed(0)}%）。檢查諮詢話術、報價、排程是否卡住。` });
      }
      if (x.pre.revenue > 0) {
        const drop = (1 - x.cur.revenue / x.pre.revenue) * 100;
        if (drop >= revenueDropPct) out.push({ level: x.item.tier === 'core' ? 'high' : 'mid', clinicId: c.id, itemId: x.item.id,
          text: `${name}：營收 ${money(x.pre.revenue)} → ${money(x.cur.revenue)}（下降 ${drop.toFixed(0)}%）。` });
      }
      if (x.item.tier === 'flagship' && x.cur.deals === 0 && x.cur.consults > 0) {
        out.push({ level: 'mid', clinicId: c.id, itemId: x.item.id,
          text: `${name}：旗艦項目本期有 ${x.cur.consults} 位諮詢，但 0 例成交。` });
      }
      if (x.item.tier !== 'base' && x.cur.leads > 0 && x.d.leadToConsult != null && x.d.leadToConsult < 0.3) {
        out.push({ level: 'mid', clinicId: c.id, itemId: x.item.id,
          text: `${name}：名單→諮詢只有 ${pct(x.d.leadToConsult)}，回覆速度或預約流程可能卡住。` });
      }
    }
  }
  const order = { high: 0, mid: 1 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

export const pct = (v) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);
export const money = (v) => (v == null ? '—' : `$${Math.round(v).toLocaleString('zh-TW')}`);
export const num = (v) => (v == null ? '—' : Math.round(v).toLocaleString('zh-TW'));

// ---------- CSV ----------
export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(c => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(c => c.trim() !== '')) rows.push(row);
  return rows;
}

// 欄位別名：HIS 匯出的欄名不一致時，在這裡加別名
const HEADER_ALIASES = {
  period: ['月份', '期間', 'period', '年月'],
  clinic: ['診所', '院區', 'clinic'],
  item: ['項目', '療程', '獲利項目', 'item'],
  leads: ['名單數', '名單', '詢問數', 'leads'],
  consults: ['諮詢數', '初診數', '諮詢', 'consults'],
  deals: ['成交數', '手術數', '成交', 'deals'],
  revenue: ['營收', '金額', '收入', 'revenue'],
  revisits: ['回診數', '回診', 'revisits'],
  referrals: ['轉介數', '轉介', 'referrals'],
  doctor: ['醫師', 'doctor'],
};

const norm = (s) => String(s || '').replace(/\s|　/g, '').toLowerCase();

export function importKpiCsv(text, state) {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], errors: ['檔案沒有資料列'] };
  const header = table[0].map(norm);
  const col = {};
  for (const [key, names] of Object.entries(HEADER_ALIASES)) {
    const idx = header.findIndex(h => names.map(norm).includes(h));
    if (idx >= 0) col[key] = idx;
  }
  const errors = [];
  for (const need of ['period', 'clinic', 'item']) {
    if (col[need] == null) errors.push(`找不到必要欄位「${HEADER_ALIASES[need][0]}」`);
  }
  if (errors.length) return { rows: [], errors };

  const clinicBy = new Map(state.clinics.flatMap(c => [[norm(c.name), c], [norm(c.id), c]]));
  const rows = [];
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    const period = normalizePeriod(r[col.period]);
    if (!period) { errors.push(`第 ${line} 列：月份格式錯誤「${r[col.period]}」，請用 2026-11`); return; }
    const clinic = clinicBy.get(norm(r[col.clinic]));
    if (!clinic) { errors.push(`第 ${line} 列：找不到診所「${r[col.clinic]}」`); return; }
    const item = state.items.find(it => it.brandId === clinic.brandId &&
      (norm(it.name) === norm(r[col.item]) || norm(it.id) === norm(r[col.item])));
    if (!item) { errors.push(`第 ${line} 列：${clinic.name} 沒有項目「${r[col.item]}」`); return; }
    const rec = { period, clinicId: clinic.id, itemId: item.id };
    for (const m of METRICS) rec[m] = col[m] != null ? toNum(r[col[m]]) : 0;
    if (col.doctor != null && r[col.doctor]) rec.doctor = r[col.doctor].trim();
    rows.push(rec);
  });
  return { rows, errors };
}

function toNum(v) {
  const n = Number(String(v ?? '').replace(/[,$\s元]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function normalizePeriod(v) {
  const m = String(v || '').trim().match(/^(\d{3,4})\D?(\d{1,2})/);
  if (!m) return null;
  let y = Number(m[1]);
  if (y < 1911) y += 1911; // 民國年
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12) return null;
  return `${y}-${String(mo).padStart(2, '0')}`;
}

// 同一期間＋診所＋項目＋醫師：新資料覆蓋舊資料
export function mergeKpi(existing, incoming) {
  const k = (r) => `${r.period}|${r.clinicId}|${r.itemId}|${r.doctor || ''}`;
  const map = new Map(existing.filter(r => !r.demo).map(r => [k(r), r]));
  for (const r of incoming) map.set(k(r), r);
  return [...map.values()];
}
