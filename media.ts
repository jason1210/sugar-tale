import { data } from "./store";
import type { Game } from "./engine";
let ctx: AudioContext | undefined,
  step = 0;
export function unlock() {
  if (!window.AudioContext || document.hidden) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}
function note(midi: number, duration: number, level: number, delay = 0) {
  if (!ctx || document.hidden) return;
  const o = ctx.createOscillator(),
    a = ctx.createGain(),
    t = ctx.currentTime + delay;
  o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(level, t + 0.014);
  a.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(a).connect(ctx.destination);
  o.start(t);
  o.stop(t + duration);
}
export function cue(win: boolean, combo: number) {
  if (data.options.sound) {
    note(win ? 76 : 68 + Math.min(10, combo), 0.24, 0.13);
    if (win || [3, 5, 8, 10].includes(combo)) note(83, 0.36, 0.08, 0.09);
    if (win) note(88, 0.6, 0.09, 0.2);
  }
  if (data.options.vibrate) navigator.vibrate?.(win ? 24 : 12);
}
const melody = [
  76, 79, 83, 0, 81, 76, 74, 0, 72, 76, 79, 84, 83, 79, 76, 0, 74, 78, 81, 0,
  86, 81, 79, 78, 76, 0, 72, 74, 71, 0, 67, 0,
];
setInterval(() => {
  if (!ctx || document.hidden || !data.options.music) return;
  const i = step++ % 32;
  if (i % 8 === 0) note([52, 48, 50, 43][i / 8], 2, 0.045);
  if (melody[i]) note(melody[i], 0.76, 0.035);
}, 335);
document.addEventListener("visibilitychange", () =>
  document.hidden ? ctx?.suspend() : ctx?.resume(),
);
export function card(g: Game) {
  const c = document.createElement("canvas");
  c.width = 800;
  c.height = 540;
  const p = c.getContext("2d")!;
  p.fillStyle = "#fff4df";
  p.fillRect(0, 0, 800, 540);
  p.textAlign = "center";
  [
    "方糖物语   ·   SUGAR TALE",
    g.day ? "每日挑战  " + g.day + "  v1" : g.n + " × " + g.n + "  自由模式",
    g.score.toLocaleString(),
    "最大方糖  " + g.peak + "     最长连击  " + g.best,
    "★   合出一点甜   ★",
  ].forEach((s, i) => {
    p.fillStyle = i === 2 ? "#b93c38" : "#592e20";
    p.font = "bold " + [42, 30, 94, 32, 28][i] + "px sans-serif";
    p.fillText(s, 400, [90, 165, 300, 392, 478][i]);
  });
  return c;
}
