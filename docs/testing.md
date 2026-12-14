# 运行与验收

从仓库根目录运行，生成的画面与测试文件放在 `tests/shots/`，不会随源代码提交。命令以 macOS 和 Linux 的 shell 为例。Windows PowerShell 可先设置环境变量，例如 `$env:MOBILE='1'`。测试使用新的浏览器上下文和样例存档。

## 一分钟检查

```sh
npm ci
npm test
npm run dev -- --strictPort
```

保留开发服务器，在另一终端执行下面的命令。Playwright 默认使用已安装的 Google Chrome。WebKit 选测需要先运行 `npx playwright install webkit`。

```sh
npm run test:shots
npm run proof -- spin S bobo double
node tests/flow-cover.mjs
MOBILE=1 node tests/flow-cover.mjs
node tests/cels-proof.mjs
node tests/actors-qa.mjs http://127.0.0.1:5280/tests/actors-qa.html
node tests/p2-proof.mjs
```

- `test:shots` 先在同一页面交替解码四轮开场，核对第三镜、末尾字母及塔底色彩。接着在两套十连的 18 次过塔边界前后取样，检查交接处无画面跳变，前后相邻帧继续移动。报告见 `tests/shots/joins.json`。
- `proof` 走正式导出时钟的渲染路径。省略组名检查全部。切点在 `tests/direction-proof.mjs`，图像写入 `tests/shots/direction/`。这些时刻对应原生默认十连。调整默认编排后要按 `score(run)` 重算抽帧时间。
- 入口检查覆盖待机、按压、减少动态、进入与返回。立绘检查覆盖裁片、覆盖范围及模型请求。3D 单独检查内嵌贴图、骨骼、动作、贴地和面部跟踪。

## 独立 HTML 与触控

```sh
npm run standalone
export TARGET=release/PHASE-FM.html
node tests/flow-layout.mjs
MOBILE=1 node tests/flow-layout.mjs
node tests/flow-performers.mjs
MOBILE=1 WEBKIT=1 node tests/flow-performers.mjs
node tests/flow-examples.mjs
node tests/flow-demo.mjs
MOBILE=1 WEBKIT=1 node tests/flow-demo.mjs
REPEAT=1 node tests/flow-pool.mjs
NAME=motion-desktop node tests/flow-timing.mjs
MOBILE=1 NAME=motion-touch node tests/flow-timing.mjs
```

`flow-demo` 先把第八和第九抽各换成一张 B，再从「使用说明」运行双金演示，重载后核对最近一轮和个人编排。`flow-examples` 通过普通上传控件读取仓库的 26 个样例。设置 `QA_ARTWORK` 可换成另一个具有相同目录结构的完整素材示例包。需要测静态站时，执行 `npm run build` 和 `npm run preview`，改用 `TARGET=http://127.0.0.1:5288/`。

## 真实 MP4

导出可能耗时数分钟。三份文件约 700 MiB，运行时还需要临时空间。以下命令沿用上面的 `TARGET`。测试脚本会等待保存完成，再重新打开工作台检查最近一轮。

```sh
NAME=deliver-high VIDEO=desktop node tests/flow-play.mjs
MOBILE=1 NAME=deliver-mobile VIDEO=mobile node tests/flow-play.mjs
NAME=deliver-mix QUALITY=high VIDEO=custom node tests/flow-custom.mjs
```

需要 FFmpeg、FFprobe 和带 NumPy、SciPy 的 Python 3 才能执行以下离线校验。按顺序运行。看终端输出确认指定的文件均已读到，未生成的档位会被跳过。

```sh
python3 -B tests/media/verify-delivery.py high mobile mix
python3 -B tests/media/verify-tiles.py high mobile mix
python3 -B tests/media/measure-sweep.py high mobile
```

检查结果在 `tests/shots/QA-delivery/`。默认双金编排的高清版为 5616 帧、标准版为 2808 帧，均为 93.6 秒。改编样片也含连续两张 S。过塔脚本追踪默认编排的金色屏幕，判断方向与穿越时间。自定义颜色或屏幕布局后需重新选择特征。全片验证记录视频时间戳、黑场、音效及语音入点。设备模拟不覆盖实体手机温度、内存和相册权限。

## 可选的私有预览包

普通静态和离线发布直接用 README 的命令。这个额外目标面向提供专用存储接口的桌面宿主。它会无损压缩 GLB 并让多个 MP4 复用相同片段。使用空的 `release/viewer/` 目录生成，避免上一次的分卷被误计入。

```sh
VIEWER=1 node tools/pack.mjs
node tests/pack-integrity.mjs
node tests/viewer-versions.mjs
```

第一项验证将逐字节核对恢复后的素材、检查版本总大小。第二项通过模拟接口迁移旧存档，在隔离 iframe 中验证切换和再编辑。以上命令不对外发布内容。
