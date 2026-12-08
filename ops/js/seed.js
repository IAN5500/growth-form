// 初始主檔：體系、院區、獲利項目。全部可在「設定」頁修改。
// tier: core = 主要獲利、flagship = 旗艦（建立專業形象）、base = 常態門診（流量）

export const BRANDS = [
  { id: 'yuta', name: '佑達泌尿科', color: '#1F5F8B' },
  { id: 'hanen', name: '涵恩婦產科', color: '#B0476A' },
  { id: 'yanhui', name: '妍回美學', color: '#8E5BA8' },
  { id: 'lele', name: '樂樂耳鼻喉科', color: '#2E8B6F' },
  { id: 'qingxin', name: '青心／康雲', color: '#C0673A' },
  { id: 'peds', name: '陪你長大小兒科', color: '#2D5A3F' },
];

export const CLINICS = [
  { id: 'yuta-zb', brandId: 'yuta', name: '佑達 竹北', building: '竹北' },
  { id: 'yuta-hc', brandId: 'yuta', name: '佑達 新竹東區', building: '新竹' },
  { id: 'yuta-bt', brandId: 'yuta', name: '佑達 台中北屯', building: '台中北屯' },
  { id: 'yuta-nt', brandId: 'yuta', name: '佑達 台中南屯', building: '台中南屯' },
  { id: 'yuta-sn', brandId: 'yuta', name: '佑達 台中水湳', building: '台中水湳' },
  { id: 'hanen-nt', brandId: 'hanen', name: '涵恩 台中南屯', building: '台中南屯' },
  { id: 'hanen-zb', brandId: 'hanen', name: '涵恩 竹北', building: '竹北' },
  { id: 'yanhui-nt', brandId: 'yanhui', name: '妍回 台中南屯', building: '台中南屯' },
  { id: 'yanhui-bt', brandId: 'yanhui', name: '妍回 台中北屯', building: '台中北屯' },
  { id: 'yanhui-zb', brandId: 'yanhui', name: '妍回 竹北', building: '竹北' },
  { id: 'lele-bt', brandId: 'lele', name: '樂樂 台中北屯', building: '台中北屯' },
  { id: 'qingxin-zb', brandId: 'qingxin', name: '青心 竹北', building: '竹北' },
  { id: 'qingxin-bt', brandId: 'qingxin', name: '青心 台中北屯', building: '台中北屯' },
  { id: 'kangyun-nt', brandId: 'qingxin', name: '康雲 台中南屯', building: '台中南屯' },
  { id: 'peds-zb', brandId: 'peds', name: '陪你長大 竹北', building: '竹北' },
];

export const ITEMS = [
  // 佑達
  { id: 'yuta-circ', brandId: 'yuta', name: '包皮手術', tier: 'core' },
  { id: 'yuta-ed-med', brandId: 'yuta', name: '性功能治療（藥物）', tier: 'core' },
  { id: 'yuta-eswt', brandId: 'yuta', name: '低能量震波', tier: 'core' },
  { id: 'yuta-vas', brandId: 'yuta', name: '結紮手術', tier: 'core' },
  { id: 'yuta-std', brandId: 'yuta', name: '性病治療', tier: 'core' },
  { id: 'yuta-rezum', brandId: 'yuta', name: '水蒸氣攝護腺治療', tier: 'flagship' },
  { id: 'yuta-opd', brandId: 'yuta', name: '一般泌尿門診', tier: 'base' },
  // 涵恩
  { id: 'hanen-hys', brandId: 'hanen', name: '子宮鏡（瘜肉／肌瘤）', tier: 'core' },
  { id: 'hanen-gchair', brandId: 'hanen', name: 'G動椅', tier: 'core' },
  { id: 'hanen-mona', brandId: 'hanen', name: '蒙娜麗莎雷射', tier: 'core' },
  { id: 'hanen-vtight', brandId: 'hanen', name: '陰道緊實手術', tier: 'flagship' },
  { id: 'hanen-pop', brandId: 'hanen', name: '骨盆腔脫垂懸吊', tier: 'flagship' },
  { id: 'hanen-opd', brandId: 'hanen', name: '婦科門診', tier: 'base' },
  // 妍回
  { id: 'yanhui-inj', brandId: 'yanhui', name: '微整形注射', tier: 'core' },
  { id: 'yanhui-ebd', brandId: 'yanhui', name: '電波／音波', tier: 'core' },
  { id: 'yanhui-hair', brandId: 'yanhui', name: '除毛', tier: 'base' },
  { id: 'yanhui-eyebag', brandId: 'yanhui', name: '眼袋手術', tier: 'core' },
  { id: 'yanhui-facelift', brandId: 'yanhui', name: '拉皮手術', tier: 'core' },
  { id: 'yanhui-abdo', brandId: 'yanhui', name: '腹部拉皮', tier: 'flagship' },
  // 樂樂
  { id: 'lele-snore', brandId: 'lele', name: '止鼾雷射', tier: 'core' },
  { id: 'lele-itrf', brandId: 'lele', name: '下鼻甲 RF', tier: 'core' },
  { id: 'lele-pnn', brandId: 'lele', name: '後鼻神經燒灼', tier: 'flagship' },
  { id: 'lele-opd', brandId: 'lele', name: '耳鼻喉一般門診', tier: 'base' },
  // 青心／康雲
  { id: 'qx-hemo', brandId: 'qingxin', name: '痔瘡手術', tier: 'core' },
  { id: 'qx-hemo-tx', brandId: 'qingxin', name: '痔瘡治療（非手術）', tier: 'core' },
  { id: 'qx-scope', brandId: 'qingxin', name: '胃腸鏡', tier: 'core' },
  { id: 'qx-breast-mis', brandId: 'qingxin', name: '乳房微創手術', tier: 'core' },
  { id: 'qx-breast-exam', brandId: 'qingxin', name: '乳房檢查', tier: 'base' },
  { id: 'qx-fistula', brandId: 'qingxin', name: '肛門膿瘍／廔管', tier: 'flagship' },
  { id: 'qx-reduction', brandId: 'qingxin', name: '縮乳／平胸手術', tier: 'flagship' },
  { id: 'qx-gerd', brandId: 'qingxin', name: '胃食道逆流手術', tier: 'flagship' },
  // 陪你長大
  { id: 'peds-growth', brandId: 'peds', name: '長高門診', tier: 'core' },
  { id: 'peds-obesity', brandId: 'peds', name: '兒童肥胖門診', tier: 'core' },
  { id: 'peds-opd', brandId: 'peds', name: '小兒科一般門診', tier: 'base' },
];

export const TIER_LABEL = { core: '主要獲利', flagship: '旗艦', base: '常態門診' };

// 各項目示範用的基準量（每月每院區）：[名單, 客單價]
const DEMO_BASE = {
  core: [60, 45000], flagship: [12, 180000], base: [400, 900],
};

// 產生示範資料：最近 n 個月，只用來看介面，不是真實數字。
export function generateDemoKpi(months = 6, clinics = CLINICS, items = ITEMS) {
  const rows = [];
  const now = new Date();
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let m = months - 1; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    for (const c of clinics) {
      for (const it of items.filter(i => i.brandId === c.brandId)) {
        const [baseLeads, ticket] = DEMO_BASE[it.tier];
        const trend = 1 + (months - m) * 0.03;
        const leads = Math.round(baseLeads * (0.6 + rand() * 0.8) * trend);
        const consults = Math.round(leads * (0.45 + rand() * 0.35));
        const deals = Math.round(consults * (it.tier === 'base' ? 0.95 : 0.25 + rand() * 0.4));
        rows.push({
          period, clinicId: c.id, itemId: it.id,
          leads, consults, deals,
          revenue: Math.round(deals * ticket * (0.85 + rand() * 0.3)),
          revisits: Math.round(deals * (0.3 + rand() * 0.5)),
          referrals: Math.round(deals * rand() * 0.15),
          demo: true,
        });
      }
    }
  }
  return rows;
}
