# 替换人物与调整分层演出

## 先在网页试图

进入「卡池工作台」→「素材库」→「制作新卡」，上传透明 PNG 或 WebP。也可复制改编「夜航电台」，逐个替换中央、左侧、右侧的人物。素材和编排保存在当前浏览器。要让其他人克隆后也能使用，请把获得授权的素材放入工程，按下文登记。

1. **全身图**　建议从 1024 × 1536 开始，画全发梢和鞋底，去掉地影和背景。点双眼之间，拖动「脸部大小」使定位圈贴合脸部。单图上限为每边 8192 像素、总计 2400 万像素。纹理长边超过 4096 像素时会缩小。
2. **精细立绘**　单张上传不会自动拆层。可分别添加「头发」「衣摆」「闭眼」，三张图与全身图同尺寸、同原点。底图去除会摆动的发束和衣摆，补齐其下方的身体。在连接处留少量重叠。闭眼层用肤色盖住底图的睁眼部分，再画眼皮和睫毛。合成顺序由后至前为底图、衣摆、闭眼、头发。
3. **高清近景**　允许独立画幅，建议保留肩部、耳饰与两侧余量。重新点选双眼并调整定位圈。「近景闭眼」跟近景图对齐。未提供近景时会用全身图推近。
4. **试演**　依次看近景、切回全身、三人同框。确认双眼没有跳位，发丝远离瞳孔，眨眼时没有重影，衣摆不会露出缺口，鞋底与地影贴合。调整人物相对身高时用「舞台大小」。

如使用 GLB 或 VRM，可直接替换任意角色位。静态网格、带骨骼的人形和带动作片段的模型均可导入。请内嵌贴图，并检查动作循环。骨骼命名和动作选择见 [角色素材与模型动作接入指南](../tools/actors-guide.md)。

## 内置素材在哪里

[卡池定义](../src/core/pool.js) 中的人物默认都是 `kind: 'image'`。全身图在 `public/cast/<id>.webp`，高清近景另有 `<id>-face.webp`。三人卡的数组次序为中央、左、右。S 和 A 限人物，B 可以是人物或物件。B 级黄标唱机仍然是独立 3D 物件。

| 素材 | 全身图层 | 近景 | 备选 3D |
| --- | --- | --- | --- |
| S 奶蛙 `bobo` | 腰侧蓝色飘带、眨眼、耳机电平与反光 | 独立眼睑、耳罩灯和金属高光 | — |
| S 绫 `aya` | 马尾、衣角、飘带、发丝、眨眼 | 发丝、眼睑、饰品闪光 | 有 |
| S 莉希 `rix` | 左发束、飘带、发丝、眨眼 | 发束、发丝、眼睑、饰品闪光 | 有 |
| S 烬 `jin` | 后衣摆、刘海、飘带、发丝、眨眼 | 刘海、发丝、眼睑、饰品闪光 | — |
| A 诺瓦 `nova` | 双辫、发丝、飘带 | 沿用全身 | — |
| A NIX-08 `nix` | 头盔频谱、独立闭眼层 `nix-blink.webp` | 沿用全身 | 有 |
| B 伊可 `echo` | 鬓发、发丝、飘带 | 沿用全身 | — |

`withModel(image, animations)` 把 `public/actors/<id>.glb` 及同名 WebP 缩略图注册为备选版本。网页中点「3D 模型」切换，源码中调用 `actorVersion(spec, 'model')`，切回用 `actorVersion(spec, 'image')`。两版共用一个抽位，切换时分别保留取景、图层和模型动作。旧卡和历史回放保留保存时的版本。

只有重新制作 NIX 的模型或打灯时才需要运行 `node tools/nix-plate.mjs`。此脚本会临时使用本机 5375 端口，从 `public/actors/nix.glb` 生成并覆盖 `public/cast/nix.webp` 和 `nix-blink.webp`。改变头盔位置后请同步校正 [image.js](../src/actors/image.js) 的 `NIX_DISPLAY` 区域。

## 在源码中增加角色

可以先用网页试演，记下两张图各自的脸部位置和大小。下例演示在 `src/core/pool.js` 内新增人物，需要先放入相应文件并在 `builtins` 数组中加入 `person('luna', 'S', '露娜', luna)`。

```js
const luna = {
  ...actor('露娜', 'luna', [.50, .12], .095, [.49, .30], .22),
  cel: null,
  eyelids: null,
  hair: './cast/luna-hair.webp',
  cloth: './cast/luna-cloth.webp',
  blink: './cast/luna-blink.webp',
  portraitBlink: './cast/luna-face-blink.webp'
}
```

- `actor()` 会读取 `luna.webp` 和 `luna-face.webp`。没有近景时省略最后两个实参及 `portraitBlink`。没有的图层请删掉对应字段。保留原角色 ID 换原画时也先将 `cel`、`eyelids` 设为 `null`，以免继承旧画坐标。
- 原点是包含透明边距的图片左上角。全身 `face` 和近景 `portraitFace` 是双眼中点的 `[x / 图宽, y / 图高]`。脸高分别除以各自图高，得到 `faceSize` 和 `portraitFaceSize`。若有旧版卡片需要回放，给新角色使用独立的 ID 和文件名，保留旧文件。
- 若需让新人物也能切换模型，把定义包装成 `withModel(luna, ['Idle'])` 并在 `person()` 中使用其返回值。动作名要与 GLB 完全相同。自助上传的模型会自动读取片段。

## 微调内置人物

| 文件 | 可以调整的内容 |
| --- | --- |
| [cels.js](../src/actors/cels.js) | `patterns[id]` 为全身，`patterns[id + '-face']` 为近景。每行 `[x, top, bottom]` 以原图像素描述一个纵向截面，第一行为固定根部，之后 x 必须单调。奶蛙的飘带用 `vertical: true`，每行改为 `[y, left, right]`，y 单调。两侧和最末端均应穿过透明区，各裁片不得交叠。将主体精确开孔后，裁片与主体使用同一张贴图。 |
| [wind.js](../src/actors/wind.js) 和 [filaments.js](../src/actors/filaments.js) | 前者定义全身，后者定义近景。发丝 `strands` 是三次贝塞尔的四对像素坐标，最后两项为宽度系数和 `ink` 色号。闪光 `flares` 是 `[x, y, 半径]`，半径不超过 32 的闪光跟随眼睛开合。飘带 `straps` 使用底色、高光色、宽度和四对曲线坐标。 |
| [bobo.js](../src/actors/bobo.js) | 奶蛙的两套原图分别用 `eL`、`eR` 标眼心，`cupL`、`cupR` 标耳罩中心。`eyeRad` 和 `scale` 是对应的像素半径。眨眼用眉弓和面颊取色，两只耳罩有独立的电平变化。更换画稿后同步校正两套位置和半径。 |
| [eyelids.js](../src/actors/eyelids.js) | 12 帧眼睑。每组 `full`、`detail` 定义图宽、图高及眼部矩形 x、y、宽、高。`open`、`closed`、`cover` 从外眼角画向内眼角。`beats` 按秒安排眨眼时刻。 |
| [image.js](../src/actors/image.js) | 载入、图层合成、着色、相机定位及更新入口。内置裁片仅对 `cel === id` 的 1024 × 1536 全身素材启用，上传主图或另配头发、衣摆时使用自制图层。内置近景裁片还依赖匹配的近景眼睑配置。 |

调裁片时从小幅度开始。`wave` 为角速度，单位是弧度每秒。`phase` 为初始相位，`drop` 控制摆动弯度，`twist` 控制扭转和前后摆动。把衣角的角速度调得略低于发丝，避免同步摆动。用传入的时间和登场时刻计算位移，以便预览、跳转到指定帧和导出能得到相同姿态。

## 模型面部与舞台打光

绫和莉希的 GLB 在 `public/actors/`，原文件名和角色 ID 保持一致。两人仍然默认以立绘出场。修改前可先保留一份 GLB，再在相同的 S 级近景观察转头、闭眼、视线移动和唇角变化。

| 参数 | 调整位置 |
| --- | --- |
| 默认头姿和镜头 | 在 `FM Idle` 中调节颈部和头部，检查肩膀起伏时的视线、举手和耳环。用 [blocking.js](../src/stage/blocking.js) 里 `framing` 分支调整两人的近景机位。分开检查单人镜头和三人镜头。 |
| 眼型与眉睫、嘴唇、露齿、发束 | 两份 GLB 的面部网格与 `FM Eyes`。刘海和鬓发有独立的弧形发束。短笔触跟随上下眼睑，虹膜纹理单独移动。表情目标顺序是 `Blink`、`Glance`、`Smile`。重新导出时保留 `FM Idle` 以及表情通道。 |
| 刘海投影和眼窝底色 | 身体网格的 `COLOR_0` 存放随网格移动的局部阴影。保留归一化顶点色，避免眉眼、鼻尖和面颊之间的明暗过渡丢失。 |
| 发丝与材质分区 | [performer.js](../src/actors/performer.js) 根据 `_FM_SHADE` 区分发丝、皮肤、五金和角色。`fabric` 在绑定姿态定义梳理方向，`hair` 按入射角分配高光。检查转头时的闪烁和远景锯齿。 |
| 脸部光色 | [complexion.js](../src/actors/complexion.js) 在绑定坐标中定位鼻翼、下唇和颧侧，单位为身高的千分之一。下颌用 `fmBindNormal` 判断曲面转折，再按下巴到颈部的深度变化调整投影。改头部比例后核对眼心、鼻尖和嘴部位置，检查抬头时下巴的暗部有没有延伸到脸颊。 |
| 适用对象 | [model.js](../src/actors/model.js) 检查模型的 `asset.extras.phasePerformer` 和材质名。其他模型走通用渲染。保留单独的角色着色器缓存键，避免三人组复用到另一位的脸部坐标。 |

对照图取单人 S 演出的第 11.15 秒。校准头姿要分开看侧倾和俯仰。先看双眼连线，再看鼻底、嘴角与下巴相对眼睛的位置。莉希在八秒循环里的头骨平均俯仰从 −21.85° 改为 −9.1°，负值代表抬头。转向为 17.2°，侧倾为 −26.46°。这三个角度取整条骨链变换后的世界旋转。近景还会叠加舞台机位的运动，因此画面中双眼连线的斜率不能单独用来判断抬头幅度。

[眼型对照](gallery/eyes-compare.jpg) 把同一帧里的双眼连线旋至水平，再按瞳距等比缩放。上排是绫，下排是莉希。调绫时检查上睑遮住蓝色虹膜的比例与眼尾走向。调莉希时分别检查靠近镜头一侧的下睑弧度，以及远侧内眼角露出的眼白。两人的左右眼轮廓都单独建模。改眼角后要让角膜边缘留在闭合的眼皮内，在视线左右移动时重复检查。

[performer.js](../src/actors/performer.js) 中的 `eyeInk` 保留眼线、睫毛与瞳孔的深色。[lens.js](../src/stage/lens.js) 里 `darkInk` 减弱人物暗部受到的辉光。改动后同时检查亮相闪光结束时的近景和三人全景。

[闭眼对照](gallery/blink-compare.jpg) 选取两版模型各自相同的时刻。绫在 11.82 秒附近，莉希在 10.45 秒附近。立绘的眨眼节奏不同，左栏另取各自闭眼的帧。

`node --test tests/performer-*.test.mjs` 会读取两份 GLB 的顶点色、遮罩、表情和动作，检查头部朝向与循环衔接。用眼骨间距归一化后，还会核对角膜宽高、嘴部宽度和眼口距离。运行 `node tests/p2-proof.mjs` 后，可在 `tests/shots/cast-proof/` 查看正面、侧面、近景和缩略图。站内截图见 [绫](gallery/aya-compare.jpg) 和 [莉希](gallery/rix-compare.jpg)。

## 验证

在项目根目录安装依赖并启动开发服务器。下列浏览器检查使用本机 Chrome 和临时浏览器上下文。

```sh
npm ci
npm run dev
```

另开终端，在项目根目录运行以下命令。若 Vite 显示了不同端口，请替换 5280。

```sh
node --test tests/p2-library.test.mjs
PORT=5280 node tests/cels-proof.mjs
node tests/actors-qa.mjs http://127.0.0.1:5280/tests/actors-qa.html
TARGET=http://127.0.0.1:5280/ node tests/flow-performers.mjs
MOBILE=1 TARGET=http://127.0.0.1:5280/ node tests/flow-performers.mjs
PORT=5280 node tests/p2-proof.mjs
```

`tests/shots/cels/` 会生成七名内置人物、四张高清特写与 `report.json`。检查发根固定、裁片边缘透明度、贴图覆盖面积、同一时刻回放一致，且隔离载入这些人物时没有 GLB 请求。新增人物请在 [cels-proof.mjs](../tests/cels-proof.mjs) 登记 ID 并按对应图层写断言。最后一项单独检查绫和莉希的备选模型。
