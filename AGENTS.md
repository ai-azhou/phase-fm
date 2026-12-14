# 为这个仓库改造抽卡演出

从本目录运行命令。先看 `git status --short` 和 [README](README.md)，保留使用者已有修改。按本次委托的范围改动。下面记录当前设计和回归点，用户明确要改变的部分以新目标为准。

## 先运行，再取基准画面

1. 首次运行用 `npm ci`。运行 `npm test`，再用 `npm run dev -- --strictPort` 打开本机 5280。若已运行可复用。选用其他端口时为对应的取帧脚本设置 `PORT`。
2. 单独开终端。装有 Chrome 的机器可以执行 `PROOF=tests/shots/before npm run proof -- spin S`。用同一命令把 `before` 换成 `after`，对照相同帧编号。可选组为 `tower first spin B A S portrait bobo double`。浏览器检查使用隔离的 Playwright 上下文。
3. 从下表选择需要的文件和检查。先编辑源文件。Vite 每次都会重新生成 `dist/`，打包脚本会重写 `release/` 的目标文件。交付前按需要重建。将修改的入口、实际看过的画面、通过和未运行的检查讲清楚。

## 去哪里改

| 委托 | 源文件和操作 | 现场验收 |
| --- | --- | --- |
| 换主题、字标、入口按钮 | `src/scene/paint.js` 里是画布颜色、字体和图标，`src/ui/global.css` 的 `:root` 是控件颜色。入口大字在 `src/scene/cover.js`，移动端布局在 `src/ui/cover.css`。位置变化时对齐 `zones` 和 DOM 点击区 | `node tests/flow-cover.mjs` 和 `MOBILE=1 node tests/flow-cover.mjs`。检查鼠标、触屏、历史入口、减少动态和开场按压 |
| 入口换图、加特效 | `public/ui/cover.webp` 是 1672 × 941 的底图。`src/scene/cover-motion.js` 的轮廓、耳机、发丝、天线和频谱坐标相对原图。`cover-vinyl.js` 绘制黑胶纹路与反光 | 新构图要重画注册点和遮罩，即使像素尺寸相同也要对位。其他尺寸自动退回轻视差。移动指针到四角，检查边缘、唱片遮挡和文字可读性 |
| 换主角、发饰、动作或近景 | 先看 [立绘说明](docs/artwork.md) 和 [图层示例](examples/README.md)。`src/core/pool.js` 关联文件和卡片，`src/actors/image.js` 负责合成，`cels.js`、`wind.js`、`filaments.js`、`eyelids.js` 负责局部动作 | `node tests/cels-proof.mjs`。检查双眼、发根、衣摆、鞋底，三人同框后切左右脸和中景，单人另看配饰特写 |
| 改奶蛙 | `examples/透明立绘/bobo*.png` 是全身和高清近景原图。`src/actors/bobo.js` 用像素坐标定位眼睛和耳机，`cels.js` 定义竖向飘带，`src/stage/blocking.js` 定义耳罩和面部镜头 | `npm run proof -- bobo double`。检查耳机高光、两眼闭合、切回全身和紧接着的三人 S。重画角色后重新校正两套坐标 |
| 调整绫和莉希的模型面部 | 先读 [模型面部与舞台打光](docs/artwork.md#模型面部与舞台打光)，检查 `model.js`、`performer.js`、`complexion.js`、`blocking.js` 及两份 GLB 的头骨动作、发束、绑定法线与顶点色 | 运行 `node --test tests/performer-*.test.mjs` 及 `node tests/p2-proof.mjs`，同时检查单人和同组两位 3D，观察鬓发与眼尾、鼻底和下颌转暗的位置。保留立绘默认选项 |
| 接入模型 | GLB 和缩略图在 `public/actors/`。用 `withModel()` 给内置立绘加备用版本。检查 `src/actors/model.js`、`rig.js`、`loader.js` 和 [制作说明](tools/actors-guide.md) | 切换回立绘再重载，检查动作、取景和同组其他人。运行 `node tests/actors-qa.mjs http://127.0.0.1:5280/tests/actors-qa.html` |
| 改电视开场、落针、S 预告 | `tools/reel/lens.js` 管镜头，`vinyl.js` 管唱机，`src/core/reel.js` 选片。先按 [分镜说明](docs/direction.md) 试帧，再重建对应 MP4 | 跑 `npm run test:shots`。连续看含 S、全 B、最高 A、再含 S 四轮，注意金光、最后的等级闪切和电视塔 |
| 改换卡速度或 S 特写 | `src/stage/rotation.js` 积分角速度，`index.js` 合成轨道、俯仰和视角，`blocking.js` 定义站位与切镜。统一时钟在 `src/core/timing.js` | 检查 `spin` 和 `portrait`。过塔一刻两边的角度、速度和背景一致，前后都有位移。连抽 S 时从特写退回全景，仍需一次连续转场 |
| 改灯光、屏幕、字标或结算 | `src/stage/direction.js` 给出相对亮相时刻的光强与失焦，`lens.js` 管镜头后期，`prints.js` 管电视，`captions.js` 管立体字，`src/scene/effects.js` 管合成，`results.js` 管结算 | `npm run proof -- B A S`，按相同时间点比较人脸、背景、黑位与亮部，保持等级能从动作和光色分别认出 |
| 改卡池、交互、音乐或导出 | `src/core/pool.js` 决定结果，`player.js` 等点击，`film.js` 逐帧重演，`music.js` 调度声音，`src/media/` 编码，`src/ui/` 管工作台 | 按 [测试说明](docs/testing.md) 检查概率、保存后重开、真实播放及导出的帧率和音画入点 |

## 改造时保留的约定

- 全部画面按 1920 × 1080 设计。手机竖屏在画幅外放控件，横屏和视频保留完整画面。桌面导出 60 FPS，手机默认 30 FPS。
- S 支持一人和三人，三人数组为 `[中央, 左侧, 右侧]`，A 为单人，B 可以是单人或物件。每张都等用户点击继续。十连实际结果决定预告，不能从第九格或默认概率推断。
- 默认双金为第八抽奶蛙和第九抽夜航电台。改预设时同步 `src/core/pool.js`、帮助页、`tests/demo.test.mjs` 和取帧时间表。`currentProfile()` 只升级未动过的旧预设。`tests/flow-demo.mjs` 检查从使用说明启动演示后，个人编排仍能恢复。
- 一次抽取只决定一次卡片、顺序和随机种子。实时和导出共享时钟、场景及特效。动画随传入的秒数求值。用固定种子做噪声，避免按浏览器刷新次数积累位置。修改切点要同步音轨与测试中的时间基准。
- 新增角色使用唯一 ID，保留旧 ID、版本和历史快照兼容性。使用者提供的分层图按各自完整画布对齐。通用上传不要套用旧角色的专用眼睑或发丝坐标。
- 只把确实要随作品分发的素材放入 `public/`。网页会打包其中的媒体。私有测试素材放在已忽略的 `tests/shots/`。保存功能用独立测试数据验证。避免把使用者的卡池、参考录屏、个人路径、密钥或生成目录提交进 Git。
- 交付网页前执行 `npm test` 和目标构建。改了界面时检查桌面与触屏，改了镜头时检查连续播放及导出片段。新增文件类型还要确认 `tools/pack.mjs` 的 MIME 映射和 `tools/lan/serve.py` 的文件清单支持。
