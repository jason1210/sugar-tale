import "./style.css";
import dayArt from "./hero0.svg";
import nightArt from "./hero2.svg";
import {
  type Game,
  type Mode,
  start,
  move,
  state,
  use,
  reason,
  costs,
  mult,
} from "./engine";
import { today, load, data, save, collect, finish, badges } from "./store";
import { card, cue, unlock } from "./media";
const main = document.querySelector("main")!,
  dialog = document.querySelector("dialog")!,
  opts = data.options;
let selected: Mode = "4",
  tool = false,
  target = -1,
  queue = -1,
  busy = false,
  msg = "",
  timer = 0;
const current = () => (data.active ? data.slots[data.active] : undefined);
const label = (m: Mode) =>
  m === "D" ? "每日挑战" : m === "4" ? "4×4 标准" : "5×5 休闲";
const icon = (path: string) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const settingsIcon = icon(
  "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
);
const book = icon("M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14");
const btn = (a: string, s: string, c = "") =>
  `<button data-a="${a}" class="${c}">${s}</button>`;
const palette = [
  "ffe5ad ff9e99 a1e2cf ffd37a ffb684 e2b5f9 f698b6 85d5ef eeb085 f2abdf fed565",
  "ffcb82 efa4dc 9ce3e3 d0b7ff feb890 9abffa fda0b6 ffe690 fb99b7 98e5fa ffe390",
];
function tile(v: number, i: number, n: number) {
  const color = palette[+opts.night].split(" ")[(Math.log2(v) - 1) % 11];
  return `<button tabindex="${tool && v ? 0 : -1}" class="cell ${v ? "sugar" : ""} ${target === i ? "chosen" : ""} ${v > 2048 ? "rare" : ""}" style="--color:#${color};font-size:${Math.min(46, (85 / (n * String(v).length * 0.68)) * (n === 5 ? 0.89 : 1), (46 / n) * 1.05)}cqw" data-a="cell${i}" ${tool && v ? "" : "disabled"}>${v || ""}</button>`;
}
function home() {
  const g = data.slots[selected],
    daily = data.slots.D,
    live = g && !g.end;
  return `<div class="home"><header>${btn("growth", book + " 成长中心")}${btn("settings", settingsIcon + " 设置")}</header>
 <div class="brand"><small>★　SUGAR TALE　★</small><h1>方糖物语</h1><p>合 出 一 点 甜</p></div>
 <img alt="方糖小伙伴" src="${opts.night ? nightArt : dayArt}">
 <div class="choices"><div class="row tabs">${(["4", "5"] as Mode[]).map((m) => btn(m, (selected === m ? "✓ " : "") + label(m), selected === m ? "on" : "")).join("")}</div>
 <p>${live ? "当前 " + g.score + " 分　·　最大方糖 " + g.peak : "最高分　" + (data.ranks[selected][0]?.score ?? 0)}</p>
 ${btn("go", (live ? "继续游戏" : "开始游戏") + "　→", "primary")}
 ${btn("daily", "☆　每日挑战 <small>" + (daily && !daily.end ? "续玩 · " + (60 - daily.steps) + " 步" : "60 步 · 今日最佳 " + (data.ranks.D.find((r) => r.day === today())?.score ?? 0)) + "</small>", "daily")}
 ${g?.end ? btn("result", "查看上局成绩", "plain") : ""}</div></div>`;
}
const names = ["时光糖", "糖果锤", "搅拌器"];
function tools(g: Game) {
  return `<div class="row tools">${names.map((s, t) => btn("item" + t, `<b>${["←", "◇", "⇄"][t]} ${s}</b><small>${costs[t]} 点 · 余 ${g.uses[t]}</small>`, reason(g, t) ? "muted" : "")).join("")}</div>`;
}
function board(g: Game) {
  const goal = [128, 512, 1024, 2048].find((v) => v > g.peak) ?? g.peak * 2;
  return `<header><strong>方糖物语</strong>${btn("pause", "Ⅱ　暂停")}</header>
 <section class="stats"><div><small>本局得分</small><h2>${g.score.toLocaleString()}</h2></div><div><small>${g.day ? "当日最佳" : "最高分"}</small><h2>${(data.ranks[g.mode].find((r) => r.day === g.day)?.score ?? 0).toLocaleString()}</h2></div><div><small>${g.day ? "剩余步数" : "下一目标"}</small><h2>${g.day ? 60 - g.steps : goal}</h2></div></section>
 <div class="hint" role="status">${tool ? "选择一颗方糖，再确认消除" : msg || (g.guide ? "← 左右滑动，让两颗 2 碰在一起 →" : g.combo ? "★ " + g.combo + " 连击　×" + mult(g.combo) / 10 : "滑动棋盘或按方向键 · WASD")}</div>
 <div class="grid" style="--n:${g.n}">${g.b.map((v, i) => tile(v, i, g.n)).join("")}</div>
 ${g.day ? `<p>${g.day}　每日挑战 · 60 步冲高分 · 禁道具</p>` : tool ? `<p>${target < 0 ? "消耗 30 点" : "消除 " + g.b[target] + "　剩余 " + (g.energy - 30) + " 点"}</p><div class="row">${btn("cancelTool", "取消")}${target >= 0 ? btn("apply1", "确认消除", "primary") : ""}</div>` : `<div class="energy">${g.uses.some(Boolean) ? `糖罐 <meter min="0" max="100" value="${g.energy}"></meter> ${g.energy} / 100` : "本局道具已用完"}</div>${tools(g)}`}`;
}
function paint() {
  document.body.classList.toggle("night", opts.night);
  document.body.classList.toggle("still", opts.reduce);
  const g = current();
  main.innerHTML = g ? board(g) : home();
}
let back = () => dialog.close();
function pop(title: string, html: string, cancel = () => dialog.close()) {
  queue = -1;
  back = cancel;
  dialog.innerHTML = `<h2>${title}</h2>${html}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector("button")?.focus();
}
dialog.oncancel = (e) => {
  e.preventDefault();
  back();
};
const close = () => btn("back", "返回");
function pause(g: Game) {
  pop(
    "休息一下",
    `<p>${label(g.mode)}　·　${g.steps} 步</p>${btn("back", "继续游戏", "primary")}${btn("help", "玩法说明")}${btn("settings", "设置")}${btn("home", "保存回首页")}${g.day ? "" : btn("settle", "结算本局")}${btn("restart", "放弃并重开", "plain")}`,
  );
}
function settings() {
  const list = {
    sound: "合并音效",
    music: "背景音乐",
    vibrate: "振动反馈",
    reduce: "减少动态效果",
    night: "莓果星夜",
  };
  pop(
    "游戏设置",
    `<p>当前主题 · ${opts.night ? "莓果星夜" : "香草糖屋"}</p>` +
      Object.entries(list)
        .filter(([k]) => k !== "vibrate" || navigator.vibrate)
        .map(([k, s]) =>
          btn(
            "opt" + k,
            s +
              "　" +
              (k === "night" && data.seen.length < 6
                ? "收集 " + data.seen.length + "/6"
                : opts[k as keyof typeof opts]
                  ? "✓ 开"
                  : "关"),
          ),
        )
        .join("") +
      "<p>存档仅保存在本机浏览器。清除数据或更换设备后无法恢复。</p>" +
      close(),
    () => (current() ? pause(current()!) : dialog.close()),
  );
}
function growth(m: Mode = selected) {
  pop(
    "成长中心",
    `<p>结算 ${data.played} 局　·　最高方糖 ${data.record}</p><h3>方糖图鉴　${data.seen.length}/11</h3><div class="album">${Array.from({ length: 11 }, (_, i) => tile(data.seen.includes(2 ** (i + 1)) ? 2 ** (i + 1) : 0, i, 4)).join("")}</div><p>${data.seen.length >= 6 ? "莓果星夜已解锁" : "再发现 " + (6 - data.seen.length) + " 种方糖解锁莓果星夜"}</p>${badges.map((b, i) => '<span class="badge">' + (data.badges.includes(i) ? "★ " : "☆ ") + b + "</span>").join("")}<h3>本地排行榜</h3><div class="row">${(["4", "5", "D"] as Mode[]).map((k) => btn("rank" + k, label(k), k === m ? "on" : "")).join("")}</div>${data.ranks[m].map((r, i) => `<p>${r.day || "#" + (i + 1)}　${r.score} 分　最大 ${r.peak} · ${r.end}</p>`).join("") || "<p>等你来打破纪录</p>"}${close()}`,
  );
}
function check(g: Game) {
  const phase = state(g);
  if (phase === "won")
    pop(
      "皇冠方糖 · 2048",
      btn("continue", "继续挑战", "primary") + btn("settle", "结算本局"),
      () => {},
    );
  if (phase === "rescue")
    pop(
      "试试解围",
      "<p>棋盘已满，糖罐剩余 " +
        g.energy +
        " 点</p>" +
        tools(g) +
        btn("settle", "结束本局"),
      () => {},
    );
  if (phase === "done")
    pop(
      "本局结算",
      `<p>${g.day || label(g.mode)} · ${g.end}</p><h1>${g.score}</h1><p>最高方糖 ${g.peak}　最长连击 ${g.best}</p><p>新发现　${g.found.join(" · ") || "暂无"}</p>${btn("again", "再来一局", "primary")}${btn("share", "预览分享卡")}${btn("home", "回首页")}`,
      () => act("home"),
    );
}
function update(g: Game) {
  dialog.close();
  tool = false;
  target = -1;
  msg = collect(g);
  if (g.guide || !g.steps) msg = "";
  save();
  paint();
  check(g);
}
function enter(m: Mode, reset = false) {
  data.active = m;
  if (m !== "D") data.last = selected = m;
  let g = data.slots[m];
  if (!g || reset) {
    g = data.slots[m] = start(
      m,
      crypto.randomUUID?.() ?? Date.now().toString(),
      today(),
      (Math.random() * 2 ** 32) >>> 0,
      data.intro,
    );
    if (m !== "D") data.intro = false;
  }
  update(g);
}
let canvas: HTMLCanvasElement;
function act(a: string) {
  const g = current()!;
  if (a === "back") return back();
  if (a === "4" || a === "5") {
    selected = a;
    paint();
    return;
  }
  if (a === "settings" || a === "unlockTheme") return settings();
  if (a.startsWith("opt")) {
    const k = a.slice(3) as keyof typeof opts;
    if (k === "night" && data.seen.length < 6) return;
    opts[k] = !opts[k];
    save();
    paint();
    settings();
    return;
  }
  if (a === "growth") return growth();
  if (a.startsWith("rank")) return growth(a.slice(-1) as Mode);
  if (a === "go" || a === "result")
    return enter(selected, a === "go" && !!data.slots[selected]?.end);
  if (a === "daily") {
    const d = data.slots.D;
    if (d && !d.end && d.day !== today())
      return pop(
        "还有旧挑战",
        "<p>开启今日挑战会覆盖旧局，旧局不计分。</p>" +
          btn("old", "继续 " + d.day) +
          btn("new", "放弃旧局，开始今日挑战") +
          close(),
      );
    return enter("D", !!d?.end);
  }
  if (a === "old" || a === "new") return enter("D", a === "new");
  if (!g) return;
  const restore = () => (state(g) === "play" ? dialog.close() : check(g));
  if (a === "pause") {
    if (!tool && state(g) !== "play") return check(g);
    if (tool) {
      tool = false;
      target = -1;
      paint();
    }
    return pause(g);
  }
  if (a === "help")
    return pop(
      "玩法说明",
      "<p>滑动或按方向键、WASD，让相同数字相遇。每颗方糖每步只合并一次。连续合并得分最高翻倍，无需抢时间。</p><p>普通局合成一对充能 5 点，三连起每步再加 5 点。每种道具限两次。合成 2048 可继续。每日挑战限 60 步，不使用道具。</p>" +
        close(),
      () => pause(g),
    );
  if (a === "home") {
    data.active = "";
    dialog.close();
    save();
    paint();
    return;
  }
  if (a === "continue") {
    g.won = false;
    g.prev = undefined;
    update(g);
    return;
  }
  if (a === "restart" || a === "settle") {
    const restart = a === "restart";
    return pop(
      restart ? "放弃当前进度？" : "结束并计入排行榜？",
      `<p>${restart ? "旧局将被覆盖，不计入榜单。" : "本局将无法继续。"}</p>` +
        btn("back", "取消") +
        btn(
          restart ? "again" : "end",
          restart ? "确认重开" : "确认结算",
          "primary",
        ),
      () => (state(g) === "play" ? pause(g) : check(g)),
    );
  }
  if (a === "again") return enter(g.mode, true);
  if (a === "end") {
    finish(g, "主动结束");
    update(g);
    cue(true, 0);
    return;
  }
  if (a.startsWith("item")) {
    if (!dialog.open && state(g) !== "play") return check(g);
    const t = Number(a.at(-1)),
      why = reason(g, t);
    if (why) return pop(names[t], "<p>" + why + "</p>" + close(), restore);
    if (t === 1) {
      dialog.close();
      tool = true;
      paint();
      return;
    }
    pop(
      names[t],
      "<p>" +
        (t ? "重新排列方糖，清空连击" : "撤回上一步") +
        "，剩余 " +
        ((t ? g : g.prev!).energy - costs[t]) +
        " 点</p>" +
        btn("back", "取消") +
        btn("apply" + t, "确认使用", "primary"),
      restore,
    );
    return;
  }
  if (a.startsWith("cell") && tool) {
    target = Number(a.slice(4));
    paint();
    return;
  }
  if (a === "cancelTool") {
    update(g);
    return;
  }
  if (a.startsWith("apply")) {
    if (use(g, Number(a.at(-1)), target)) update(g);
    else pop("未扣费", "无法生成新布局" + close(), restore);
    return;
  }
  if (a === "share") {
    canvas = card(g);
    pop(
      "成绩分享卡",
      '<div id="card"></div>' +
        btn("download", "下载图片", "primary") +
        ("canShare" in navigator ? btn("send", "系统分享") : "") +
        close(),
      () => check(g),
    );
    dialog.querySelector("#card")!.append(canvas);
  }
  if (a === "download") {
    const link = document.createElement("a");
    link.download = "Sugar-Tale.png";
    link.href = canvas.toDataURL();
    link.click();
  }
  if (a === "send")
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const files = [new File([blob], "Sugar-Tale.png", { type: "image/png" })];
      try {
        if (navigator.canShare({ files })) await navigator.share({ files });
        else act("download");
      } catch {
        /* cancellation keeps the preview */
      }
    });
}
function direction(d: number) {
  const g = current();
  if (!g || tool || dialog.open || main.inert || g.end || g.won) return;
  if (busy) {
    queue = d;
    return;
  }
  const old = [...g.b],
    peak = g.peak;
  const result = move(g, d);
  if (!result) return;
  const info = collect(g);
  save();
  msg = info.includes("解锁")
    ? btn("unlockTheme", info, "plain")
    : [
        result.gain
          ? "+" + result.gain + "　" + g.combo + " 连击 ×" + mult(g.combo) / 10
          : "",
        g.steps === 1 && g.energy
          ? "糖罐充能可用道具"
          : info ||
            (g.peak >= 128 && g.peak > peak
              ? "达成 " + g.peak
              : g.steps === 1 && g.energy
                ? "糖罐充能可用道具"
                : ""),
      ]
        .filter(Boolean)
        .join(" · ");
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    msg = "";
    if (current() === g && !tool) paint();
  }, 1500);
  paint();
  if (result.gain || g.end || info) cue(!!g.end || g.won, g.combo);
  if (opts.reduce || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    check(g);
    return;
  }
  busy = true;
  const grid = main.querySelector<HTMLElement>(".grid")!,
    cells = Array.from(grid.querySelectorAll<HTMLElement>(".cell"));
  const rects = cells.map((c) => ({
    left: c.offsetLeft,
    top: c.offsetTop,
    width: c.offsetWidth,
    height: c.offsetHeight,
  }));
  for (const [i, j] of result.paths) {
    if (i === j) continue;
    const from = rects[i],
      to = rects[j];
    const temp = document.createElement("div");
    temp.innerHTML = tile(old[i], i, g.n);
    const ghost = temp.firstElementChild as HTMLElement;
    ghost.style.cssText += `;position:absolute;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
    grid.append(ghost);
    ghost.animate(
      [
        { transform: "none" },
        {
          transform: `translate(${to.left - from.left}px,${to.top - from.top}px)`,
        },
      ],
      { duration: 110, easing: "ease-out" },
    ).onfinish = () => ghost.remove();
    if (!result.merges.includes(j))
      cells[j].animate([{ opacity: 0 }, { opacity: 0 }], 110);
  }
  for (const j of [...result.merges, result.born])
    cells[j].animate(
      [
        { transform: "scale(.88)", opacity: j === result.born ? 0 : 1 },
        { transform: "scale(1.07)" },
        { transform: "none" },
      ],
      { duration: 80, delay: 100, fill: "backwards" },
    );
  setTimeout(() => {
    busy = false;
    if (current() === g && !dialog.open && !tool) check(g);
    const next = queue;
    queue = -1;
    if (next >= 0) direction(next);
  }, 180);
}
async function boot() {
  if (!(await load())) return;
  Object.assign(opts, data.options);
  data.options = opts;
  selected = data.last;
  paint();
  if (current()) check(current()!);
  document.addEventListener("click", (e) => {
    const a = (e.target as Element).closest("button")?.dataset.a;
    if (a && !main.inert) {
      unlock();
      queue = -1;
      act(a);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (
      main.inert ||
      dialog.open ||
      !current() ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    if (e.key === "Escape") {
      act(tool ? "cancelTool" : "pause");
      return;
    }
    const d = [
      "arrowleft",
      "arrowup",
      "arrowright",
      "arrowdown",
      "a",
      "w",
      "d",
      "s",
    ].indexOf(e.key.toLowerCase());
    if (d >= 0) {
      e.preventDefault();
      unlock();
      direction(d % 4);
    }
  });
  let point: Touch | undefined;
  document.addEventListener("touchstart", (e) => {
    point =
      e.touches.length === 1 && (e.target as Element).closest(".grid")
        ? e.touches[0]
        : undefined;
  });
  document.addEventListener("touchcancel", () => (point = undefined));
  document.addEventListener("touchend", (e) => {
    if (!point) return;
    const dx = e.changedTouches[0].clientX - point.clientX,
      dy = e.changedTouches[0].clientY - point.clientY;
    point = undefined;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= 20)
      direction(
        Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : dy > 0 ? 3 : 1,
      );
  });
}
void boot();
