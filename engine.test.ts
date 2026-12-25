import { it, expect, beforeEach } from "vitest";
import {
  move,
  start,
  slide,
  use,
  reason,
  state,
  mobile,
  type Game,
} from "./engine";
import { data, collect, fresh, finish, today } from "./store";
beforeEach(() => Object.assign(data, fresh()));
function game(row: number[], extra: Partial<Game> = {}) {
  const g = start("4", "id", "", 123);
  return { ...g, b: row.concat(Array(16 - row.length).fill(0)), ...extra };
}
it("A02 two pairs", () => {
  const g = game([2, 2, 2, 2]);
  expect(slide(g, 0).out.slice(0, 4)).toEqual([4, 4, 0, 0]);
  move(g, 0);
  expect([g.score, g.energy, g.combo]).toEqual([8, 10, 1]);
});
it("A03 one merge per tile", () => {
  const g = game([2, 2, 4]);
  expect(slide(g, 0).out.slice(0, 4)).toEqual([4, 4, 0, 0]);
  move(g, 0);
  expect(g.score).toBe(4);
});
it("A04 invalid input preserves state", () => {
  const g = game([2, 4], { combo: 2, day: "2026-12-25" }),
    copy = structuredClone(g);
  move(g, 0);
  move(g, 0);
  expect(g).toEqual(copy);
});
it("A05 round once, reset chain", () => {
  const g = game([4, 4, 8, 8], { combo: 2 });
  move(g, 0);
  expect([g.score, g.energy, g.combo]).toEqual([28, 15, 3]);
  move(g, 2);
  expect(g.combo).toBe(0);
});
it("A06 replay random stream", () => {
  const g = game([2, 2], { energy: 20 });
  move(g, 0);
  const b = g.b;
  expect(use(g, 0)).toBe(true);
  expect(g.energy).toBe(5);
  move(g, 0);
  expect(g.b).toEqual(b);
});
it("A07 invalid target and shuffle", () => {
  const g = game([2], { energy: 30 }),
    copy = structuredClone(g);
  expect(use(g, 1, 0)).toBe(false);
  expect(use(g, 2)).toBe(false);
  expect(g).toEqual(copy);
});
it("A08 full playable horizontal and vertical", () => {
  for (const i of [1, 4]) {
    const b = Array.from({ length: 16 }, (_, j) => 2 ** (j + 1));
    b[i] = 2;
    expect(state(game(b))).toBe("play");
  }
});
it("A09 continue past 2048", () => {
  const g = game([1024, 1024], { peak: 1024 });
  move(g, 0);
  expect(state(g)).toBe("won");
  g.won = false;
  move(g, 2);
  expect(g.won).toBe(false);
  expect(g.score).toBe(2048);
});
it("A10 fixed challenge and step cap", () => {
  const a = start("D", "x", "2026-12-25", 8),
    b = start("D", "y", "2026-12-25", 255, true);
  expect(a.b).toEqual(b.b);
  for (let i = 0; i < 130; i++) {
    move(a, i % 4);
    move(b, i % 4);
    expect(a.b).toEqual(b.b);
  }
  expect(a.steps).toBe(60);
  expect(a.energy).toBe(0);
  expect(use(a, 1, 0)).toBe(false);
});
it("A11 Beijing midnight and old result", () => {
  const t = Date.parse("2026-12-25T16:00:00Z");
  expect(today(t - 1)).toBe("2026-12-25");
  expect(today(t)).toBe("2026-12-26");
  const g = start("D", "id", today(t - 1), 1);
  finish(g, "挑战完成");
  expect(data.ranks.D[0].day).toBe(today(t - 1));
});
it("A12 stable ranking and duplicate result", () => {
  for (let i = 0; i < 15; i++) {
    const g = game([2], { id: String(i), score: i });
    finish(g, "主动结束");
    finish(g, "主动结束");
  }
  expect(data.ranks[4]).toHaveLength(10);
  expect(data.played).toBe(15);
  expect(data.ranks[4][0].score).toBe(14);
});
it("A18 guided boards", () => {
  for (const m of ["4", "5"] as const)
    for (const d of [0, 2]) {
      const g = start(m, "x", "", 3, true);
      expect(move(g, d)?.gain).toBe(4);
    }
});
it("A19 pre-move cost", () => {
  for (const energy of [10, 15]) {
    const g = game([2, 2], { energy });
    move(g, 0);
    expect(use(g, 0)).toBe(energy === 15);
    expect(g.energy).toBe(energy === 15 ? 0 : 15);
    expect(use(g, 0)).toBe(false);
  }
});
it("A20 permanent unlock with rollback", () => {
  data.seen = [2, 4, 8, 16, 32];
  const g = game([32, 32], { energy: 20, peak: 32 });
  move(g, 0);
  expect(collect(g)).toContain("解锁");
  use(g, 0);
  expect(g.peak).toBe(32);
  expect(data.seen).toHaveLength(6);
  move(g, 0);
  expect(collect(g)).toBe("");
});
it("A21 distinct dead board", () => {
  const g = game(
    Array.from({ length: 16 }, (_, i) => 2 ** (i + 1)),
    { uses: [0, 0, 2], energy: 50 },
  );
  expect(state(g)).toBe("finish");
  expect(reason(g, 2)).toBeTruthy();
  expect(use(g, 2)).toBe(false);
  expect(g.energy).toBe(50);
});
it("A22 guaranteed rescue", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const b = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2],
      g = game(b, { seed, uses: [0, 0, 2], energy: 50 });
    expect(state(g)).toBe("rescue");
    expect(use(g, 2)).toBe(true);
    expect(mobile(g)).toBe(true);
    expect(g.energy).toBe(0);
    expect([...g.b].sort()).toEqual([...b].sort());
  }
});
it("A23 last move rewards and idempotent finish", () => {
  const g = game([2, 2], { mode: "D", day: "2026-12-25", steps: 59 });
  move(g, 0);
  collect(g);
  collect(g);
  expect(data.ranks.D).toHaveLength(1);
  expect(data.ranks.D[0].score).toBe(4);
  expect(data.seen).toContain(4);
});
it("mass conservation all directions", () => {
  for (let i = 0; i < 256; i++) {
    const g = game(
      Array.from({ length: 16 }, (_, j) => ((i >> (j % 8)) & 1 ? 2 : 0)),
    );
    for (let d = 0; d < 4; d++)
      expect(slide(g, d).out.reduce((a, b) => a + b)).toBe(
        g.b.reduce((a, b) => a + b),
      );
  }
});
