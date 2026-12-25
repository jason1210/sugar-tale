import { test, expect, type Page } from "@playwright/test";
import type { Game } from "./engine";
const click = (p: Page, a: string) => p.locator('[data-a="' + a + '"]').click();
async function seed(p: Page, patch: Partial<Game>) {
  await p.evaluate(
    (patch) =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open("sugar");
        req.onsuccess = () => {
          const tx = req.result.transaction("profile", "readwrite"),
            s = tx.objectStore("profile"),
            r = s.get(1);
          r.onsuccess = () => {
            const x = r.result;
            Object.assign(x.slots[x.active], patch);
            s.put(x, 1);
          };
          tx.oncomplete = () => resolve();
        };
      }),
    patch,
  );
  await p.reload();
  await expect(p.locator(".grid")).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home")).toBeVisible();
});
test("A01 A12 A17 three saves, cancel, finish and share", async ({
  page: p,
}) => {
  await click(p, "go");
  await expect(p.locator(".sugar")).toHaveCount(2);
  await p.keyboard.press("ArrowLeft");
  await expect(p.locator(".stats h2").first()).toHaveText("4");
  await click(p, "pause");
  await click(p, "home");
  await click(p, "5");
  await click(p, "go");
  await expect(p.locator(".cell")).toHaveCount(25);
  await click(p, "pause");
  await click(p, "home");
  await click(p, "daily");
  await expect(p.locator(".tools")).toHaveCount(0);
  await click(p, "pause");
  await click(p, "home");
  await click(p, "4");
  await click(p, "go");
  await expect(p.locator(".stats h2").first()).toHaveText("4");
  await click(p, "pause");
  await click(p, "settle");
  await click(p, "back");
  await click(p, "settle");
  await click(p, "end");
  await p.reload();
  await click(p, "share");
  await expect(p.locator("canvas")).toBeVisible();
  const dl = p.waitForEvent("download");
  await click(p, "download");
  expect((await dl).suggestedFilename()).toContain("png");
  await click(p, "back");
  await click(p, "home");
  await click(p, "growth");
  await expect(p.getByText(/主动结束/)).toHaveCount(1);
});
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1366, 768],
])
  test("A13 " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height });
    await click(p, "5");
    await click(p, "go");
    const c = await p.context().newCDPSession(p);
    const rect = (await p.locator(".grid").boundingBox())!;
    const y = rect.y + rect.height / 2,
      x0 = rect.x + rect.width / 2;
    const touch = (x: number) =>
      c.send("Input.dispatchTouchEvent", {
        type: x ? "touchStart" : "touchEnd",
        touchPoints: x ? [{ x, y }] : [],
      });
    await touch(x0 + 70);
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x0 - 70, y }],
    });
    await touch(0);
    await expect(p.locator(".stats h2").first()).toHaveText("4");
    const b = Array(25).fill(0);
    b[0] = 65536;
    b[2] = 16384;
    b[3] = 2;
    await seed(p, { b, energy: 50, guide: false });
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await p
        .locator(".cell")
        .first()
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBe(true);
    await click(p, "pause");
    await p.keyboard.press("ArrowRight");
    await click(p, "back");
    await click(p, "item1");
    await click(p, "cell0");
    await click(p, "cancelTool");
    await click(p, "item1");
    await click(p, "cell0");
    await expect(p.locator("[data-a=apply1]")).toBeInViewport({ ratio: 1 });
    await click(p, "apply1");
    await expect(p.locator(".sugar")).toHaveCount(2);
  });
test("A14 A16 settings and permanent theme", async ({ page: p }) => {
  await click(p, "go");
  await seed(p, { b: [2, 4, 8, 16, 32, 32, 32, ...Array(9).fill(0)] });
  await p.keyboard.press("ArrowRight");
  await click(p, "pause");
  await click(p, "settings");
  await click(p, "optsound");
  await click(p, "optreduce");
  await click(p, "optnight");
  await p.reload();
  await expect(p.locator("body")).toHaveClass(/night still/);
  await click(p, "pause");
  await click(p, "settings");
  await expect(p.getByText(/合并音效.*关/)).toBeVisible();
  await click(p, "back");
  await click(p, "restart");
  await click(p, "again");
  await expect(p.locator(".sugar")).toHaveCount(2);
  await expect(p.locator("body")).toHaveClass(/night/);
});
test("A15 no storage", async ({ page: p }) => {
  await p.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", { value: null }),
  );
  await p.reload();
  await expect(p.locator("aside")).toContainText("本次可玩");
  await click(p, "go");
  await expect(p.locator(".grid")).toBeVisible();
});
test("A23 reload during last move", async ({ page: p }) => {
  await click(p, "daily");
  await seed(p, { steps: 59, b: [2, 2, ...Array(14).fill(0)] });
  await p.keyboard.press("ArrowLeft");
  await p.reload();
  await p.reload();
  await expect(p.locator("dialog h1")).toHaveText("4");
  await click(p, "home");
  await click(p, "growth");
  await click(p, "rankD");
  await expect(p.getByText(/挑战完成/)).toHaveCount(1);
});
test("A24 second tab blocked then takeover", async ({ page: p, context }) => {
  await click(p, "go");
  const second = await context.newPage();
  await second.goto("/");
  await expect(second.locator("aside")).toContainText("只读");
  await p.keyboard.press("ArrowLeft");
  await p.close();
  await second.getByRole("button", { name: /接管/ }).click();
  await expect(second.locator(".stats h2").first()).toHaveText("4");
});
test("A09 celebration does not recur after continue and reload", async ({
  page: p,
}) => {
  await click(p, "go");
  await seed(p, { peak: 1024, b: [1024, 1024, ...Array(14).fill(0)] });
  await p.keyboard.press("a");
  await click(p, "continue");
  await p.reload();
  await expect(p.locator(".stats h2").first()).toHaveText("2,048");
  await expect(p.locator("dialog")).not.toBeVisible();
  await p.keyboard.press("d");
  await expect(p.locator("[data-a=cell3]")).toHaveText("2048");
});
test("A11 cross-day resume and old date ranking", async ({ page: p }) => {
  await click(p, "daily");
  await seed(p, {
    day: "2020-01-01",
    steps: 59,
    b: [4, 4, ...Array(14).fill(0)],
  });
  await click(p, "pause");
  await click(p, "home");
  await click(p, "daily");
  await click(p, "old");
  await p.keyboard.press("a");
  await expect(p.locator("dialog")).toContainText("2020-01-01");
  await click(p, "home");
  await click(p, "growth");
  await click(p, "rankD");
  await expect(p.locator("dialog")).toContainText("2020-01-01");
});
test("A22 deadlock shuffle from dialog", async ({ page: p }) => {
  await click(p, "go");
  await seed(p, {
    b: [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2],
    uses: [0, 0, 1],
    energy: 50,
  });
  await p.locator("dialog [data-a=item2]").click();
  await click(p, "apply2");
  await expect(p.locator("dialog")).not.toBeVisible();
  await expect(p.locator(".energy")).toHaveText("本局道具已用完");
});
test("A24 lease fallback without Web Locks", async ({ page: p, context }) => {
  await context.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  await p.reload();
  await click(p, "go");
  const second = await context.newPage();
  await second.goto("/");
  await expect(second.locator("aside")).toContainText("只读");
});
