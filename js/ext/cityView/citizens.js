// City View "居民" rows: the metro's people as rows of small figures (citizens.json, ACS 1-year).
//
//   citizensHtml(m, data) → HTML      the rows (placeholders for the figure canvases)
//   mountCitizens(host, m, data)       paints the figures and wires the hover / focus read-out
//
// Each row: N figures (workforce 20, ages 10, commute 10 from the file; education and origins 10, rounded here with
// the same largest-remainder method), a caption ("each figure ≈ 72K workers"), a read-out line that a hovered or
// focused figure fills ("1 in 7 workers in San Jose is an engineer, coder or scientist (US: 1 in 14)"), and a thin
// 全国 bar for comparison. A row Census left out is said so, never drawn as zeros.
import { esc, int, pct } from "../../format.js";
import { compact } from "./fmt.js";
import { CATEGORY_COLOR, figureCanvas, loadPainter } from "./figures.js";

const ROWS = [
  { id: "workforce", title: "就业", sub: "按职业", noun: ["就业人员", "就业人员"], n: null },
  { id: "age", title: "年龄结构", sub: "按年龄", noun: ["居民", "居民"], n: null },
  { id: "commute", title: "通勤", sub: "通勤方式", noun: ["就业人员", "就业人员"], n: null },
  { id: "education", title: "教育", sub: "25岁以上居民", noun: ["25岁及以上居民", "25岁及以上居民"], n: 10 },
  { id: "nativity", title: "来源地", sub: "出生地", noun: ["居民", "居民"], n: 10 },
];

// [singular verb phrase, plural verb phrase] per category, for "1 in 7 workers in X is …" / "7 in 10 … are …".
const PHRASE = {
  workforce: {
    executive: ["is an executive or manager", "are executives or managers"],
    engineer: ["is an engineer, coder or scientist", "are engineers, coders or scientists"],
    scholar: ["is a teacher, lawyer, artist or media worker", "are teachers, lawyers, artists or media workers"],
    healer: ["works in health care", "work in health care"],
    service: ["works in food, cleaning, care or protective service", "work in food, cleaning, care or protective service"],
    clerk: ["works in sales or an office", "work in sales or offices"],
    farmer: ["farms, fishes or works in forestry", "farm, fish or work in forestry"],
    builder: ["builds, installs or repairs", "build, install or repair"],
    maker: ["works in a factory, transport or a warehouse", "work in factories, transport or warehouses"],
  },
  age: {
    child: ["为0–14岁少年儿童", "为0–14岁少年儿童"],
    young: ["为15–59岁人口", "为15–59岁人口"],
    midlife: ["is middle-aged (35–64)", "are middle-aged (35–64)"],
    elder: ["为60岁及以上人口", "为60岁及以上人口"],
  },
  commute: {
    drove_alone: ["drives to work alone", "drive to work alone"],
    carpool: ["carpools to work", "carpool to work"],
    transit: ["takes public transit to work", "take public transit to work"],
    walk: ["walks to work", "walk to work"],
    other: ["bikes or takes a taxi, motorcycle or other way to work", "bike or take a taxi, motorcycle or other way to work"],
    home: ["works from home", "work from home"],
  },
  education: {
    less_than_hs: ["has no high-school diploma", "have no high-school diploma"],
    high_school: ["finished high school (or a GED) but no college", "finished high school (or a GED) but no college"],
    some_college: ["has some college or an associate's degree", "have some college or an associate's degree"],
    bachelors: ["has a bachelor's degree (and no higher)", "have a bachelor's degree (and no higher)"],
    graduate: ["has a master's, professional degree or doctorate", "have a master's, professional degree or doctorate"],
  },
  nativity: {
    born_in_state: ["was born in the state they live in", "were born in the state they live in"],
    other_state: ["was born in another 全国 state", "were born in another 全国 state"],
    native_abroad: ["was born a 境外出生公民 or in a 全国 territory", "were born 全国 citizens abroad or in 全国 territories"],
    foreign_born: ["was born in another country", "were born in another country"],
  },
};

// Short legend labels (the file's labels are long).
const SHORT = {
  workforce: { executive: "管理人员", engineer: "工程技术人员", scholar: "教育与文艺", healer: "医疗", service: "服务业",
    clerk: "销售与办公", farmer: "农林渔业", builder: "建筑与维修", maker: "制造与运输" },
  age: { child: "0–14岁", young: "15–59岁", midlife: "其他成年组", elder: "60岁及以上" },
  commute: { drove_alone: "独自驾车", carpool: "拼车", transit: "公共交通", walk: "步行", other: "骑行及其他", home: "居家工作" },
  education: { less_than_hs: "未获高中毕业证", high_school: "高中", some_college: "部分大学教育", bachelors: "学士", graduate: "研究生" },
  nativity: { born_in_state: "本省", other_state: "其他省区", native_abroad: "境外出生公民", foreign_born: "其他国家" },
};

/** Largest-remainder rounding of counts into n figures (the pipeline's method, for rows without figures). */
export function largestRemainder(counts, keys, n) {
  const tot = keys.reduce((a, k) => a + (counts[k] || 0), 0);
  if (!(tot > 0)) return null;
  const raw = keys.map((k) => ((counts[k] || 0) / tot) * n);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, v) => a + v, 0);
  const order = raw.map((v, j) => [v - Math.floor(v), j]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; k < left; k++) out[order[k][1]]++;
  return Object.fromEntries(keys.map((k, j) => [k, out[j]]));
}

/** "1 in 7", "3 in 10", "fewer than 1 in 1,000". */
export function oneIn(share) {
  if (share == null || !Number.isFinite(share)) return null;
  if (share <= 0) return { text: "无人", plural: true };
  if (share < 0.001) return { text: "不足千分之一", plural: false };
  if (share >= 0.3) {
    const k = Math.round(share * 10);
    return k >= 10 ? { text: "几乎全部", plural: true } : { text: `每10人中约${k}人`, plural: k !== 1 };
  }
  const n = Math.round(1 / share);
  return { text: `每${int(n)}人中约1人`, plural: false };
}

function sentence(rowId, key, share, natShare, cityName, noun) {
  const a = oneIn(share);
  if (!a) return "";
  const ph = PHRASE[rowId]?.[key] || ["属于这一组", "属于这一组"];
  const us = oneIn(natShare);
  const lead = a.text.charAt(0).toUpperCase() + a.text.slice(1);
  return `${cityName}的${noun[1]}中，${lead}${a.plural ? ph[1] : ph[0]}${us ? `（全国：${us.text}）` : ""}`;
}

function rowModel(rowDef, row, nat, groups, figuresN) {
  const keys = (groups[rowDef.id] || []).map((g) => g.key);
  const n = figuresN[rowDef.id] ?? rowDef.n ?? 10;
  const figs = row.figures || largestRemainder(row.counts || {}, keys, n);
  const natFigs = nat?.figures || (nat ? largestRemainder(nat.counts || {}, keys, n) : null);
  return { keys, n, figs, natFigs };
}

// Specialists by row/key from the file (ratios from unrounded shares).
function specMap(city) {
  const m = new Map();
  for (const s of city?.specialists || []) m.set(`${s.row}|${s.key}`, s);
  return m;
}

/** The Citizens rows. data = citizens.json (or null / undefined while loading). */
export function citizensHtml(m, data) {
  const c = m.city;
  if (data === undefined) return `<p class="muted cv-note">正在加载居民明细…</p>`;
  if (!data || !data.cities) return `<p class="muted cv-note">居民明细暂缺。</p>`;
  const row0 = data.cities[c.id];
  if (!row0) {
    return `<p class="muted cv-note">${esc(c.name)}暂无可用的居民明细数据。</p>`;
  }
  const nat = data.national || {};
  const groups = data.groups || {};
  const specs = specMap(row0);
  const label = Object.fromEntries(Object.entries(groups).map(([r, gs]) => [r, Object.fromEntries(gs.map((g) => [g.key, g.label]))]));

  // Headline: median age, degrees, foreign-born, and the "great person" call-out (the strongest specialist).
  const med = row0.age?.median, usMed = nat.age?.median;
  const ba = row0.education?.bachelors_plus, usBa = nat.education?.bachelors_plus;
  const fb = row0.nativity?.foreign_born ?? row0.nativity?.shares?.foreign_born;
  const usFb = nat.nativity?.foreign_born ?? nat.nativity?.shares?.foreign_born;
  const chip = (v, us, fmt, lbl, tip) => (v == null ? "" : `<div class="cv-cz-chip" title="${esc(tip)}"><b>${fmt(v)}</b><span>${esc(lbl)}</span>${us != null ? `<small>全国 ${fmt(us)}</small>` : ""}</div>`);
  const top = (row0.specialists || []).find((s) => s.ratio >= (data.rule?.specialist_high ?? 1.5));
  const topRow = ROWS.find((r) => r.id === top?.row);
  const great = top && topRow ? `<div class="cv-great" style="--fc:${esc(CATEGORY_COLOR[top.row]?.[top.key] || "#c9a45c")}">
      <span class="cv-great-fig" data-great="${esc(top.row)}|${esc(top.key)}" aria-hidden="true"></span>
      <div><small>特色居民</small><b>${esc(label[top.row]?.[top.key] || top.key)}</b>
      <span>本地${esc(topRow.noun[1])}占比 ${pct(top.share, 1)}，全国占比 ${pct(top.national, 1)}，为全国的 ${top.ratio.toFixed(1)} 倍。</span></div></div>` : "";

  const rows = ROWS.map((rd) => {
    const row = row0[rd.id];
    const head = `<div class="cv-cz-h"><b>${esc(rd.title)}</b><span>${esc(rd.sub)}</span></div>`;
    if (!row) {
      return `<div class="cv-cz-row missing" data-row="${rd.id}">${head}
        <p class="muted cv-note">当前公开输入缺少此项城市明细，待补充同口径数据。</p></div>`;
    }
    const { keys, n, figs, natFigs } = rowModel(rd, row, nat[rd.id], groups, data.figures || {});
    if (!figs) return `<div class="cv-cz-row missing" data-row="${rd.id}">${head}<p class="muted cv-note">此项暂缺可比数据。</p></div>`;
    const per = row.total / n;
    const cells = [];
    for (const k of keys) {
      for (let j = 0; j < (figs[k] || 0); j++) {
        const sp = specs.get(`${rd.id}|${k}`);
        const mark = sp ? (sp.ratio >= 1 ? "up" : "down") : "";
        // One tab stop per category (its first figure), not one per figure.
        cells.push(`<span class="cv-fig${mark ? ` ${mark}` : ""}" tabindex="${j ? -1 : 0}" role="img" data-k="${esc(k)}" aria-label="${esc(label[rd.id]?.[k] || k)}"></span>`);
      }
    }
    // Legend: every category, with its share, the 全国占比 and a chevron for specialists. Categories that
    // round to no figure are still listed (greyed), so nothing silently disappears.
    const legend = keys.map((k) => {
      const sh = row.shares?.[k], us = nat[rd.id]?.shares?.[k];
      const sp = specs.get(`${rd.id}|${k}`);
      const chev = sp ? `<em class="${sp.ratio >= 1 ? "up" : "down"}" title="${sp.ratio.toFixed(1)}倍全国占比">${sp.ratio >= 1 ? "▲" : "▼"}</em>` : "";
      return `<span class="cv-cz-k${figs[k] ? "" : " zero"}" data-k="${esc(k)}" title="${esc(label[rd.id]?.[k] || k)}: ${sh != null ? pct(sh, 1) : "–"}${us != null ? ` (全国 ${pct(us, 1)})` : ""}${figs[k] ? "" : "。舍入后未显示人物图标。"}"><i style="background:${esc(CATEGORY_COLOR[rd.id]?.[k] || "#888")}"></i>${esc(SHORT[rd.id]?.[k] || k)} <small>${sh != null ? pct(sh, 0) : "–"}</small>${chev}</span>`;
    }).join("");
    // 全国 comparison bar (shares), aligned with the figures' order.
    const usBar = nat[rd.id]?.shares ? `<div class="cv-cz-us" title="全国构成，顺序相同"><span>全国</span><div>${keys.map((k) => {
      const s = nat[rd.id].shares[k] || 0;
      return s > 0 ? `<i style="flex:${s};background:${esc(CATEGORY_COLOR[rd.id]?.[k] || "#888")}" title="${esc(SHORT[rd.id]?.[k] || k)}: ${pct(s, 1)} 全国"></i>` : "";
    }).join("")}</div></div>` : "";
    const cap = `每个人物约代表 ${compact(per)} ${rd.noun[1]} · ${compact(row.total)} 合计${rd.n && !row.figures ? " · 此处按比例取整" : ""}`;
    const extra = rd.id === "age" && med != null ? ` · 年龄中位数 ${med.toFixed(1)}${usMed != null ? ` (全国 ${usMed.toFixed(1)})` : ""}` : "";
    return `<div class="cv-cz-row" data-row="${rd.id}" style="--n:${n}">${head}
      <div class="cv-figs" role="group" aria-label="${esc(rd.title)}: ${keys.filter((k) => figs[k]).map((k) => `${n}人中${figs[k]}人为${SHORT[rd.id]?.[k] || k}`).join(", ")}">${cells.join("")}</div>
      ${usBar}
      <div class="cv-cz-out" aria-live="polite" data-default="${esc(cap + extra)}">${esc(cap + extra)}</div>
      <div class="cv-cz-legend">${legend}</div>
    </div>`;
  }).join("");

  const unreliable = row0.reliable === false
    ? `<p class="cv-warn">该地区抽样误差较大，数据仅供参考。</p>` : "";
  return `
    <div class="cv-cz-top">
      ${chip(med, usMed, (v) => v.toFixed(1), "年龄中位数", "年龄中位数（ACS B01002）")}
      ${chip(ba, usBa, (v) => pct(v, 0), "拥有学位", "25岁及以上居民中拥有学士及以上学位的比例（ACS C15003）")}
      ${chip(fb, usFb, (v) => pct(v, 0), "出生于国外", "出生于其他国家的居民（ACS B05002）")}
    </div>
    ${great}
    ${unreliable}
    <div class="cv-cz${row0.reliable === false ? " unreliable" : ""}">${rows}</div>
    <p class="cv-note">${esc(data.vintage)}。年龄组为0–14、15–59、60岁及以上。图标按最大余数法四舍五入，每行合计10人。职业、通勤、教育与出生地明细暂缺。</p>`;
}

/** Paint the figure canvases and wire the read-outs. */
export function mountCitizens(host, m, data) {
  if (!host || !data?.cities?.[m.city.id]) return;
  const row0 = data.cities[m.city.id];
  const nat = data.national || {};
  const dpr = Math.min(3, Math.max(1, Math.round((devicePixelRatio || 1) * 2) / 2));
  const paintAll = () => {
    host.querySelectorAll(".cv-cz-row[data-row]").forEach((rowEl) => {
      const rid = rowEl.dataset.row;
      rowEl.querySelectorAll(".cv-fig").forEach((el) => {
        const src = figureCanvas(rid, el.dataset.k, 36, dpr);
        const cv = document.createElement("canvas");
        cv.width = src.width;
        cv.height = src.height;
        cv.getContext("2d").drawImage(src, 0, 0);
        el.replaceChildren(cv);
      });
    });
    const g = host.querySelector("[data-great]");
    if (g) {
      const [rid, k] = g.dataset.great.split("|");
      const src = figureCanvas(rid, k, 36, dpr);
      const cv = document.createElement("canvas");
      cv.width = src.width;
      cv.height = src.height;
      cv.getContext("2d").drawImage(src, 0, 0);
      g.replaceChildren(cv);
    }
  };
  paintAll();
  // Once the citizen painter (render/art/people.js) loads, repaint the figures.
  loadPainter().then(() => { if (host.isConnected) paintAll(); });

  host.querySelectorAll(".cv-cz-row[data-row]").forEach((rowEl) => {
    const rid = rowEl.dataset.row;
    const rd = ROWS.find((r) => r.id === rid);
    const row = row0[rid];
    const out = rowEl.querySelector(".cv-cz-out");
    if (!row || !out) return;
    const show = (k) => {
      rowEl.querySelectorAll("[data-k]").forEach((el) => el.classList.toggle("lit", el.dataset.k === k));
      rowEl.classList.toggle("focus", !!k);
      if (!k) {
        out.textContent = out.dataset.default;
        out.classList.remove("on");
        return;
      }
      const sh = row.shares?.[k], us = nat[rid]?.shares?.[k];
      out.innerHTML = `${esc(sentence(rid, k, sh, us, m.city.name, rd.noun))}<small>${sh != null ? pct(sh, 1) : "–"} 本地${us != null ? ` · ${pct(us, 1)} 全国` : ""}${row.counts?.[k] != null ? ` · ≈${compact(row.counts[k])} 人` : ""}</small>`;
      out.classList.add("on");
    };
    let pinned = null;
    rowEl.addEventListener("pointerover", (e) => {
      const el = e.target.closest("[data-k]");
      if (el && rowEl.contains(el)) show(el.dataset.k);
    });
    rowEl.addEventListener("pointerleave", () => show(pinned));
    rowEl.addEventListener("focusin", (e) => {
      const el = e.target.closest("[data-k]");
      if (el) show(el.dataset.k);
    });
    rowEl.addEventListener("focusout", () => show(pinned));
    // A tap pins the category (phones have no hover); another tap on it lets go.
    rowEl.addEventListener("click", (e) => {
      const el = e.target.closest("[data-k]");
      if (!el) return;
      pinned = pinned === el.dataset.k ? null : el.dataset.k;
      show(pinned);
    });
  });
}
