import { type Game, type Mode, state } from "./engine";
export const today = (ms = Date.now()) =>
  new Date(ms + 28800000).toISOString().slice(0, 10);
export const badges = [
  "首次合并",
  "五连击",
  "合成 512",
  "皇冠方糖",
  "每日挑战",
];
type Row = Pick<Game, "id" | "day" | "score" | "peak" | "best" | "end">;
export const fresh = () => ({
  rev: 0,
  last: "4" as Mode,
  active: "" as Mode | "",
  slots: {} as Partial<Record<Mode, Game>>,
  seen: [] as number[],
  badges: [] as number[],
  record: 0,
  played: 0,
  intro: true,
  ranks: { "4": [], "5": [], D: [] } as Record<Mode, Row[]>,
  options: {
    sound: true,
    music: false,
    vibrate: false,
    reduce: false,
    night: false,
  },
});
export const data = fresh();
export function collect(g: Game) {
  const before = data.seen.length;
  for (const v of g.b)
    if (v && v <= 2048 && !data.seen.includes(v)) {
      data.seen.push(v);
      g.found.push(v);
    }
  data.record = Math.max(data.record, g.peak);
  const award = (i: number) => {
    if (!data.badges.includes(i)) data.badges.push(i);
  };
  if (g.score) award(0);
  if (g.peak >= 512) award(2);
  if (g.peak >= 2048) award(3);
  if (state(g) === "finish")
    finish(g, g.steps === 60 && g.day ? "挑战完成" : "无路可走");
  return before < 6 && data.seen.length >= 6
    ? "莓果星夜已解锁 · 去设置"
    : before < data.seen.length
      ? "图鉴新发现 · " + g.found.at(-1)
      : "";
}
export function finish(g: Game, end: string) {
  if (g.end) return;
  g.end = end;
  g.prev = undefined;
  data.played++;
  if (g.best >= 5 && !data.badges.includes(1)) data.badges.push(1);
  if (g.day && !data.badges.includes(4)) data.badges.push(4);
  const { id, day, score, peak, best, mode } = g;
  const rows = data.ranks[mode];
  if (rows.some((r) => r.id === id)) return;
  rows.push({ id, day, score, peak, best, end });
  rows.sort(
    (a, b) =>
      b.day.localeCompare(a.day) || b.score - a.score || b.peak - a.peak,
  );
  data.ranks[mode] = day
    ? rows.filter((r, i) => !i || rows[i - 1].day !== r.day).slice(0, 30)
    : rows.slice(0, 10);
}
// Keep a synchronous journal until the IDB transaction commits. A reload can interrupt pending transactions.
const journal = "sugar-pending-v1";
let ownsLock = false;
let db: IDBDatabase | undefined;
const warn = (msg: string) =>
  (document.querySelector("aside")!.textContent = msg);
function offline() {
  db = undefined;
  warn("本次可玩，关闭后进度可能丢失");
}
function blocked() {
  document.querySelector("main")!.inert = true;
  document.querySelector("dialog")?.close();
  document.querySelector("aside")!.innerHTML =
    '其他页面正在游戏，本页只读。关闭原页后 <button onclick="location.reload()">重新加载并接管</button>';
}
// On browsers without Web Locks, fence stale writers with a short IDB lease.
const owner = Math.random().toString(36) + Date.now();
function lease(release = false) {
  return new Promise<boolean>((resolve, reject) => {
    const tx = db!.transaction("profile", "readwrite"),
      s = tx.objectStore("profile"),
      req = s.get("lease");
    let accepted = false;
    req.onsuccess = () => {
      const other = req.result;
      if (other && other.owner !== owner && other.until > Date.now()) return;
      accepted = true;
      if (release) s.delete("lease");
      else s.put({ owner, until: Date.now() + 6000 }, "lease");
    };
    tx.oncomplete = () => resolve(accepted);
    tx.onabort = reject;
  });
}
function validGame(g: Game, m: Mode, previous = false): boolean {
  return (
    !!g &&
    g.mode === m &&
    g.version === 1 &&
    g.n === (m === "5" ? 5 : 4) &&
    Array.isArray(g.b) &&
    g.b.length === g.n ** 2 &&
    g.b.some(Boolean) &&
    g.b.every(
      (v) =>
        Number.isSafeInteger(v) &&
        (v === 0 || (v >= 2 && Number.isInteger(Math.log2(v)))),
    ) &&
    Array.isArray(g.uses) &&
    g.uses.length === 3 &&
    g.uses.every((x) => Number.isInteger(x) && x >= 0 && x <= 2) &&
    Array.isArray(g.found) &&
    g.found.every(Number.isSafeInteger) &&
    [g.score, g.energy, g.steps, g.combo, g.peak, g.best, g.seed].every(
      Number.isSafeInteger,
    ) &&
    (m === "D" ? /^\d{4}-\d{2}-\d{2}$/.test(g.day) : g.day === "") &&
    ["", "主动结束", "挑战完成", "无路可走"].includes(g.end) &&
    (!g.prev || (!previous && validGame(g.prev, m, true)))
  );
}
export async function load() {
  if (navigator.locks) {
    const ok = await new Promise<boolean>((resolve) =>
      navigator.locks
        .request("sugar-v1", { ifAvailable: true }, (lock) => {
          ownsLock = !!lock;
          resolve(!!lock);
          if (lock) return new Promise<void>(() => {});
        })
        .catch(() => resolve(true)),
    );
    if (!ok) {
      blocked();
      return false;
    }
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("sugar", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("profile");
      open.onerror = reject;
      open.onsuccess = () => {
        db = open.result;
        const read = db.transaction("profile").objectStore("profile").get(1);
        read.onerror = reject;
        read.onsuccess = () => {
          Object.assign(data, read.result);
          resolve();
        };
      };
    });
    if (!ownsLock) {
      if (!(await lease())) {
        blocked();
        return false;
      }
      const heartbeat = setInterval(async () => {
        try {
          if (!(await lease())) {
            clearInterval(heartbeat);
            blocked();
          }
        } catch {
          clearInterval(heartbeat);
          offline();
        }
      }, 2000);
      addEventListener("pagehide", () => {
        clearInterval(heartbeat);
        if (db) void lease(true);
      });
      addEventListener("pageshow", (e) => {
        if (e.persisted) location.reload();
      });
      // Reload after acquisition in case another tab saved during startup.
      await new Promise<void>((resolve, reject) => {
        const r = db!.transaction("profile").objectStore("profile").get(1);
        r.onsuccess = () => {
          Object.assign(data, r.result);
          resolve();
        };
        r.onerror = reject;
      });
    }
    if (ownsLock) {
      try {
        const pending = JSON.parse(localStorage.getItem(journal) ?? "null");
        if (pending && pending.rev > data.rev) {
          const tx = db!.transaction("profile", "readwrite");
          tx.objectStore("profile").put(pending, 1);
          await new Promise<void>((ok, fail) => {
            tx.oncomplete = () => ok();
            tx.onabort = fail;
          });
          Object.assign(data, pending);
        }
        localStorage.removeItem(journal);
      } catch {
        warn("无法恢复临时存档，快速刷新可能丢失进度");
      }
    }
    for (const m of ["4", "5", "D"] as Mode[]) {
      const g = data.slots[m];
      if (g !== undefined && !validGame(g, m)) {
        delete data.slots[m];
        warn(m + " 存档损坏，请重新开局");
      }
    }
    if (data.active && !data.slots[data.active]) data.active = "";
  } catch {
    offline();
  }
  return true;
}
export function save() {
  if (!db) return;
  try {
    const rev = data.rev++,
      snapshot = structuredClone(data);
    if (ownsLock)
      try {
        localStorage.setItem(journal, JSON.stringify(snapshot));
      } catch {
        warn("快速刷新可能丢失进度");
      }
    const tx = db.transaction("profile", "readwrite"),
      s = tx.objectStore("profile"),
      req = s.get(1);
    tx.oncomplete = () => {
      if (ownsLock && data.rev === snapshot.rev)
        try {
          localStorage.removeItem(journal);
        } catch {}
    };
    tx.onabort = offline;
    req.onsuccess = () => {
      if ((req.result?.rev ?? 0) !== rev) {
        blocked();
        return;
      }
      if (ownsLock) s.put(snapshot, 1);
      else {
        const guard = s.get("lease");
        guard.onsuccess = () => {
          if (guard.result?.owner === owner) s.put(snapshot, 1);
          else blocked();
        };
      }
    };
  } catch {
    offline();
  }
}
