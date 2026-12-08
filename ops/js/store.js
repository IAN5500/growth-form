// 儲存層。第一版存在瀏覽器（localStorage），介面固定為 load()/save()，
// 之後換成雲端資料庫（例如 Supabase / Firebase）只需改這個檔案。
import { BRANDS, CLINICS, ITEMS } from './seed.js';

const KEY = 'clinic-ops-v1';

export function emptyState() {
  return {
    brands: BRANDS, clinics: CLINICS, items: ITEMS,
    kpi: [],         // { period, clinicId, itemId, leads, consults, deals, revenue, revisits, referrals, doctor?, demo? }
    meetings: [],    // { id, type, date, scope, title, attendees, agenda:[{text,source}], notes, createdAt }
    actions: [],     // { id, meetingId, text, owner, due, status, clinicId, createdAt, doneAt? }
    people: [],      // { id, name, role, clinicId }
    settings: { convDropPct: 20, revenueDropPct: 15 },
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    return { ...emptyState(), ...JSON.parse(raw) };
  } catch {
    return emptyState();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function downloadJson(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `clinic-ops-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
