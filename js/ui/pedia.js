// The Almanac: what every number means and exactly where it comes from.
import { resolveTables } from "../terrain.js";
import { esc } from "../format.js";
import { parseHex, luminance } from "../color.js";
import { icon, glyph } from "./icon.js";

const COVER_ICON = { forest_deciduous: "l-forest", forest_evergreen: "l-forest", forest_mixed: "l-forest", cropland: "l-farmland", pasture: "l-farmland", urban: "l-developed" };
// Glyph colour that reads on a resource medallion (dark on light faces such as nuclear yellow or silver).
const inkOn = (hex) => {
  try { return /^#[0-9a-f]{6}$/i.test(hex || "") && luminance(parseHex(hex)) > 0.4 ? "#1c1710" : "#f8f0d8"; } catch { return "#f8f0d8"; }
};
const CATEGORY = { energy: "能源", mineral: "矿产", agri: "第一产业" };

export function initPedia(data) {
  const modal = document.getElementById("pedia");
  const card = modal.querySelector(".modal-card");
  const nav = document.getElementById("pedia-nav");
  const body = document.getElementById("pedia-body");
  const srcName = (id) => data.sources?.find((s) => s.id === id)?.title || id || "";
  let restoreFocus = null;

  const h2 = (ic, fb, text) => `<h2>${icon(ic, fb, { size: 24 })}<span>${esc(text)}</span></h2>`;

  const pages = {
    "关于地图": () => `
      ${h2("pedia", "📖", "关于地图")}
      <p>真实中国地理与公开统计构成的六边形文明图志。地图、城市、数字与设施均列明来源。</p>
      <h4>地图与城市</h4><p>采用 Albers 等积投影，${data.world.grid.cols}×${data.world.grid.rows} 个格网，每格对角 ${data.world.grid.radius * 2} 公里。城市数值覆盖市域，下辖区县来自人口普查整理资料。部分地名缺少统计档案。</p>
      <p>34个省级区域用于地图显示。人口和经济的大陆31省统计单列年份，港澳台缺少同表口径的指标留空。省级GDP为2024年，城市GDP与职工平均工资为2022年，人口为2020年。</p>
      <h4>操作</h4><p>拖动或方向键 / WASD 平移，滚轮、加减键或双击缩放。点击城市打开城市视图，点击陆地打开省区。/ 或 ⌘K 搜索，L 切换专题，R 显隐资源，? 查看快捷键，Esc 关闭面板。</p>
      <p>地址栏保存当前视图、专题和选择。分享可复制链接或下载1600×900图片。</p>`,
    "产出": () => `${h2("y-production","⚙️","产出")}
      <p>沿用原版五种产出的图标与颜色。中国版的粮食、生产、财富分别对应第一产业增加值、第二产业增加值和GDP，单位为人民币。科学对应收录城市的高等学校在校生，文化对应收录的世界遗产条目数。</p>
      <table>${data.nation.yields.map(y=>`<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y,26)}</td><td><b>${esc(y.label)}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <p>统计年份各异。省级2024年、城市2022年，城市与省区的同类值适合各自层级比较。职工平均工资、户籍人口与常住人口保留各自口径。</p>`,
    "省区": () => `${h2("terrain","🗺️","省区")}<p>点击没有城市的陆地格网打开省区面板，展示人口、产业增加值、名录装机、地表覆盖及城市列表。排名只比较有数据的区域，1为最高。</p><p>人口使用第七次人口普查，经济使用2024年省级GDP表。统计空缺显示为“–”。地图为格网示意，小岛、微型行政区与南海附图仍有覆盖限制。</p>`,
    "地形": () => {
      const t=data.w?.tables || resolveTables(data.world.tables);
      const row=x=>`<tr><td class="nm">${x.color?`<span class="swatch" style="background:${esc(x.color)}"></span>`:""}<b>${esc(x.name)}</b></td><td>${esc(x.rule||"")}</td></tr>`;
      return `${h2("terrain","🗺️","地形")}<p>海拔与起伏来自NOAA ETOPO1，地表覆盖来自MODIS MCD12Q1 2021年IGBP地类。树木、田块、草地、山峰、湿地与城市纹理由原版画笔绘制。邻国以雾化土地显示。</p><h4>地表覆盖</h4><table>${t.cover.filter(x=>x.id>0).map(row).join("")}</table><h4>起伏</h4><table>${t.relief.map(row).join("")}</table><h4>水域</h4><table>${t.water.map(row).join("")}</table>`;
    },
    "专题": () => `${h2("layers","▤","专题")}<p>专题按一个指标重新设色。图例包含直方图，可悬停或拖动选中数值范围。每项下方列出口径和缺失情况。</p>${data.lenses.lenses.map(l=>`<div class="lens-entry"><div class="le-ic">${glyph(l,26)}</div><div><h4>${esc(l.name)}</h4><p>${esc(l.description)}<br><i class="le-ramp" style="background:linear-gradient(90deg,${l.ramp.join(",")})"></i><span class="muted">${esc(l.note||"")}</span></p></div></div>`).join("")}`,
    "资源": () => `${h2("resources","⛏️","资源")}<p>电站来自WRI历史名录，展示装机MW。缩小时显示优先资源，放大后展开更多设施。R键显示或隐藏。公路铁路来自Natural Earth，港口与机场名录暂缺可比吞吐量。</p><table>${(data.resources?.types||[]).map(t=>`<tr><td class="ic">${glyph(t,24)}</td><td><b>${esc(t.name)}</b><br>${esc(t.description)}</td><td>${(data.resources.items||[]).filter(i=>i.type===t.id).length}</td></tr>`).join("")}</table><p>商路使用CEADs 2017年省际投入产出表的中间采购金额，双向合计取40组，含商品与服务。路径按省会连接示意。</p>`,
    "来源": () => `${h2("pedia","📖","来源")}${data.sources.map(src=>`<h4>${esc(src.title)}</h4><p>${esc(src.description)}<br><span class="muted">${esc(src.publisher)} · ${esc(src.license)} · ${esc(src.vintage)} · <a href="${esc(src.homepage)}" target="_blank" rel="noopener">原始来源</a></span></p><table>${(src.files||[]).map(f=>`<tr><td><code>${esc(f.url)}</code>${f.sha256?`<br><small>SHA-256 ${esc(f.sha256)}</small>`:""}</td><td>${f.bytes?(f.bytes/1e6).toFixed(1)+" MB":"公开页面"}</td></tr>`).join("")}</table>`).join("")}`,
  };

  const refresh = (name) => {
    body.innerHTML = pages[name]();
  };
  const show = (name) => {
    name = ({"About this map":"关于地图",Yields:"产出",States:"省区",Terrain:"地形",Lenses:"专题",Resources:"资源",Sources:"来源"})[name] || name;
    if (!pages[name]) name = "关于地图";
    refresh(name);
    body.scrollTop = 0;
    nav.querySelectorAll("button").forEach((b) => {
      const on = b.dataset.page === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-current", on ? "page" : "false");
    });
  };
  nav.innerHTML = `<div class="hd">百科</div>` + Object.keys(pages).map((p) => `<button data-page="${esc(p)}">${esc(p)}</button>`).join("");
  nav.onclick = (e) => {
    const b = e.target.closest("button[data-page]");
    if (b) show(b.dataset.page);
  };
  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    if (restoreFocus && document.contains(restoreFocus)) restoreFocus.focus();
    restoreFocus = null;
  };
  modal.onclick = (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) close();
  };
  // Keep Tab inside the dialog.
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = [...card.querySelectorAll("button, a[href], [tabindex]:not([tabindex='-1'])")].filter((x) => x.offsetParent);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  return {
    open(page = "关于地图") {
      if (modal.hidden) restoreFocus = document.activeElement;
      show(page);
      modal.hidden = false;
      (nav.querySelector("button.active") || card.querySelector("[data-close]"))?.focus();
    },
    close,
    refreshData() {
      const page = nav.querySelector("button.active")?.dataset.page;
      if (!modal.hidden && ["专题", "资源", "来源"].includes(page)) refresh(page);
    },
    get isOpen() {
      return !modal.hidden;
    },
  };
}
