// Keyboard & mouse cheat-sheet.
import { icon } from "../ui/icon.js";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const MOD = isMac ? "⌘" : "Ctrl";

const ROWS = [
  ["移动", [
    [["拖动", "←↑→↓", "WASD"], "平移地图"],
    [["滚轮", "+", "–"], "放大与缩小"],
    [["双击"], "双击位置放大"],
    [["双指"], "双指缩放与拖动平移"],
    [["小地图"], "点击或拖动跳转"],
  ]],
  ["探索", [
    [["点击城市"], "打开城市视图"],
    [["点击陆地"], "打开省区详情"],
    [["/", `${MOD} K`], "搜索城市与省区"],
    [["L", "Shift L"], "下一个 / 上一个专题"],
    [["图例"], "悬停或拖动图例筛选数值范围"],
    [["R"], "显示或隐藏资源"],
  ]],
  ["面板", [
    [["?"], "打开操作帮助"],
    [["Esc"], "依次关闭帮助、搜索、百科与详情"],
  ]],
];

export function initHelp() {
  const modal = document.getElementById("help");
  if (!modal) return { open() {}, close() {}, get isOpen() { return false; } };
  const card = modal.querySelector(".help-card");
  let restore = null;
  card.innerHTML = `
    <button class="icon-btn help-close" data-close aria-label="关闭帮助">${icon("close", "✕", { size: 13 })}</button>
    <h2 id="help-title">${icon("help", "?", { size: 22 })}<span>操作</span></h2>
    <div class="help-cols">${ROWS.map(([title, rows]) => `
      <section><h3>${title}</h3>${rows.map(([keys, what]) => `
        <div class="help-row"><span class="keys">${keys.map((k) => `<kbd>${k}</kbd>`).join("")}</span><span>${what}</span></div>`).join("")}
      </section>`).join("")}</div>
    <p class="help-foot">数据来源及口径见<b>百科</b>。
      地址栏链接可恢复当前视图。
      源码下载 <a href="https://github.com/cwyou123/huaxia-atlas-viewer/releases/download/site-source/huaxia-source.zip" download>huaxia-source.zip</a> （MIT，运行与重建方法见 README）。</p>`;

  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    if (restore && document.contains(restore)) restore.focus();
    restore = null;
  };
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) close();
  });
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault(); // the only focusable control is the close button
    card.querySelector("[data-close]").focus();
  });

  return {
    open() {
      if (!modal.hidden) return;
      restore = document.activeElement;
      modal.hidden = false;
      card.querySelector("[data-close]").focus();
    },
    close,
    toggle() { modal.hidden ? this.open() : close(); },
    get isOpen() { return !modal.hidden; },
  };
}
