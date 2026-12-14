# Innerscape

每个人生日里长出来的一片风景。

![小满的 Innerscape](poster/shots/g04.png)

现在的样板世界 · 小满的 Innerscape：https://geniusun.github.io/innerscape/

整座山铺满松林，只有一条笔直的路从山脚开到山顶她自己搭的屋子，正午的光顺着这条路落下来。「整座山，只有这一条是直的。」

更早的样板（铁砂桌，已停用）：https://geniusun.github.io/innerscape/v0/

## 跑起来

纯静态页面，无构建步骤：

```
python3 -m http.server 8000   # 然后打开 http://localhost:8000
```

## 操作

| | 电脑 | 手机 |
|---|---|---|
| 走 | W A S D（Shift 快走） | 左下摇杆 |
| 看 | 拖动画面上半边 | 拖动上半屏 |
| 手指当磁铁 | 按住脚边的铁砂拖动 | 同左 |
| 和精灵说话 | 点它，或走近后点「和××说话」 | 同左 |

链接参数：`?cam=hero|forest|dish|away|summit|climax` 直接从固定机位开始，`?hud=0` 隐藏全部界面（录屏用），
`?friend=1` 朋友视角（不显示出生日期），`?low` / `?high` 强制画质档。

## 里面有什么

- **铁砂**：上万簇实例化的尖刺，落点吸附在双极磁场的流线上，倾斜方向在顶点着色器里按真实的双极场计算。
  手指、梳理的痕迹、磁石转动、倒伏成同心纹，全在同一个顶点着色器里。
- **黄铜盘**：程序生成的锤印法线、划痕、包浆、指纹，没有贴图文件。
- **光**：一盏暖色台灯（唯一的主光，带阴影）+ 一扇冷色的窗；房间是程序画的，烘成环境反射。
- **镜头**：微距，按深度做的景深；少量泛光；ACES。
- **声音**：全部 WebAudio 合成，没有音频文件。
- **精灵对话**：占位实现（预设台词 + 关键词匹配），替换入口在 `js/dialogue.js` 的 `setResponder`。

## 文件

- `DESIGN-001.md` 总原则与禁用词；`DESIGN-001-v3-options.md` 三个方案（选了 B）；`TEXTURES.md` 质感词典。
- `DECLARE-B.md` 开工前的声明；`REVIEW.md` 每个镜头的打分和还差什么。
- `tools/snap.cjs`、`tools/sheet.cjs` 无显卡机器上的截图与对照表脚本。

## 署名

- three.js r187（MIT），放在 `vendor/`，不走 CDN。
- 美术流程用了 world-taste（MIT）。
- 参考照片只用来对照，来自 Wikimedia Commons（CC0 / CC BY / CC BY-SA / 公有领域），不随仓库和站点分发。
- 没有使用任何外部贴图、模型、音频文件。
