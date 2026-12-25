export type Mode = "4" | "5" | "D";
export type Game = {
  id: string;
  mode: Mode;
  day: string;
  version: 1;
  n: number;
  b: number[];
  seed: number;
  score: number;
  steps: number;
  combo: number;
  best: number;
  peak: number;
  energy: number;
  uses: number[];
  prev?: Game;
  won: boolean;
  end: string;
  found: number[];
  guide: boolean;
};
export const costs = [15, 30, 50];
export const mult = (c: number) =>
  c >= 10 ? 20 : c >= 8 ? 18 : c >= 5 ? 15 : c >= 3 ? 12 : c === 2 ? 11 : 10;
function random(g: Game) {
  g.seed = (Math.imul(1664525, g.seed) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
function spawn(g: Game) {
  const free = g.b.map((_, i) => i).filter((i) => !g.b[i]);
  const i = free[Math.floor(random(g) * free.length)];
  g.b[i] = random(g) < 0.9 ? 2 : 4;
  g.peak = Math.max(g.peak, ...g.b);
  return i;
}
export function start(
  mode: Mode,
  id: string,
  day: string,
  seed: number,
  guide = false,
) {
  const n = mode === "5" ? 5 : 4;
  const g: Game = {
    id,
    mode,
    day: mode === "D" ? day : "",
    version: 1,
    n,
    b: Array(n * n).fill(0),
    seed: mode === "D" ? Number(day.replaceAll("-", "")) + 100000000 : seed,
    score: 0,
    steps: 0,
    combo: 0,
    best: 0,
    peak: 2,
    energy: 0,
    uses: [2, 2, 2],
    won: false,
    end: "",
    found: [],
    guide: guide && mode !== "D",
  };
  if (g.guide) {
    const i = n === 4 ? 4 : 10;
    g.b[i] = g.b[i + 2] = 2;
  } else {
    spawn(g);
    spawn(g);
  }
  return g;
}
// 0 left, 1 up, 2 right, 3 down
export function slide({ b, n }: Game, d: number) {
  const out = b.map(() => 0),
    merges: number[] = [],
    paths: number[][] = [];
  for (let row = 0; row < n; row++) {
    const index = (k: number) => {
      let j = d >= 2 ? n - 1 - k : k;
      return d % 2 ? j * n + row : row * n + j;
    };
    const line = Array.from({ length: n }, (_, k) => index(k)).filter(
      (i) => b[i],
    );
    for (let k = 0, p = 0; k < line.length; k++, p++) {
      const i = line[k],
        to = index(p);
      out[to] = b[i];
      paths.push([i, to]);
      if (b[i] === b[line[k + 1]]) {
        paths.push([line[++k], to]);
        out[to] *= 2;
        merges.push(to);
      }
    }
  }
  return { out, merges, paths, changed: out.some((x, i) => x !== b[i]) };
}
export const mobile = (g: Game) =>
  [0, 1, 2, 3].some((d) => slide(g, d).changed);
export function move(g: Game, d: number) {
  if (g.end || g.won || (g.day && g.steps >= 60)) return;
  const r = slide(g, d);
  if (!r.changed) return;
  g.prev = g.day ? undefined : { ...g, prev: undefined };
  g.b = r.out;
  g.steps++;
  const count = r.merges.length;
  g.combo = count ? g.combo + 1 : 0;
  g.best = Math.max(g.best, g.combo);
  const gain = Math.floor(
    (r.merges.reduce((s, i) => s + g.b[i], 0) * mult(g.combo)) / 10,
  );
  g.score += gain;
  if (!g.day && g.uses.some(Boolean))
    g.energy = Math.min(100, g.energy + 5 * count + (g.combo >= 3 ? 5 : 0));
  const old = g.peak,
    born = spawn(g);
  if (count) g.guide = false;
  if (!g.day && old < 2048 && g.peak >= 2048) g.won = true;
  return { ...r, born, gain };
}
export function reason(g: Game, t: number) {
  if (g.day || g.end || g.won) return "当前不可使用";
  if (!g.uses[t]) return "本局次数已用完";
  if (t === 0 && !g.prev) return "需要先移动一步，不能连撤";
  const e = t === 0 ? g.prev!.energy : g.energy;
  if (e < costs[t])
    return (
      (t === 0 ? "上一步只有" : "当前只有") +
      e +
      " 点，需要 " +
      costs[t] +
      " 点"
    );
  if (t === 1 && g.b.filter(Boolean).length < 2) return "至少保留一颗糖";
  if (t === 2 && (new Set(g.b).size === 1 || new Set(g.b).size === g.b.length))
    return "无法重排出可移动的新布局";
  return "";
}
export function use(g: Game, t: number, i = -1) {
  if (reason(g, t)) return false;
  if (t === 0) Object.assign(g, g.prev!, { found: g.found });
  if (t === 1) {
    if (!g.b[i]) return false;
    g.b = [...g.b];
    g.b[i] = 0;
  }
  if (t === 2) {
    const old = g.b,
      seed = g.seed;
    for (let k = 0; k < 32; k++) {
      const a = [...old];
      for (let j = a.length - 1; j > 0; j--) {
        const p = Math.floor(random(g) * (j + 1));
        [a[p], a[j]] = [a[j], a[p]];
      }
      if (!a.includes(0)) {
        const x = a.find((v, j) => a.indexOf(v) !== j)!;
        a.splice(a.indexOf(x), 1);
        a.splice(a.indexOf(x), 1);
        const j =
          Math.floor(random(g) * g.n) * g.n + Math.floor(random(g) * (g.n - 1));
        a.splice(j, 0, x, x);
      }
      if (a.some((v, j) => v !== old[j])) {
        g.b = a;
        break;
      }
    }
    if (g.b === old) {
      g.seed = seed;
      return false;
    }
  }
  if (t) g.combo = 0;
  g.energy -= costs[t];
  g.uses = [...g.uses];
  g.uses[t]--;
  g.prev = undefined;
  return true;
}
export function state(g: Game) {
  if (g.end) return "done";
  if (g.won) return "won";
  if (g.day && g.steps >= 60) return "finish";
  if (mobile(g)) return "play";
  return costs.some((_, t) => !reason(g, t)) ? "rescue" : "finish";
}
