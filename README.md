# 方糖物语 · Sugar Tale

使用方向键、WASD 或单指滑动，让相同的数字相遇。首次普通局向左或向右即可合并。4×4 和 5×5 独立续玩。收集六种方糖后可在设置切换莓果星夜。每日挑战按北京时间换题，60 次有效移动冲高分。

## 运行与部署

使用 Node 22 和 npm。在本目录运行以下命令。

```sh
npm ci
npm run dev
```

发布前执行以下检查。Linux 首次安装 Chromium 可能需要系统依赖。

```sh
npm test
npm run build
npx playwright install --with-deps chromium
npm run e2e
```

上传 dist 目录中的全部文件至同一静态站点，保留 assets 路径。推荐 HTTPS，系统分享、振动和跨标签锁受浏览器能力限制。无需后端、账号或环境变量。存档与设置按浏览器和站点隔离，清除站点数据会丢失进度。分享仅在玩家操作后生成。首次操作后允许 Web Audio，背景音乐和振动默认关闭。

## 实现

- engine.ts 处理四方向移动、随机序列、连击、解围与道具。挑战 v1 使用北京时间日期数字加一亿作为种子，按行枚举空格，先抽位置再抽数字。
- store.ts 将局面、成长与榜单一起提交到 IndexedDB。整个玩家档案独占写入，第二个标签需在前页关闭后重新加载接管。有 Web Locks 时用同步日志保护尚未提交的末步，否则用短租约和版本检查。
- main.ts 管理界面、手势、动画、弹窗与输入缓冲。style.css、hero0.svg、hero2.svg 使用双主题定稿。media.ts 负责程序合成的原创音乐、操作反馈和本地图片。
- engine.test.ts 与 game.spec.ts 分别提供规则和 Chromium 回归测试。覆盖范围见 ACCEPTANCE.md。
