# Innerscape

每个人生日里长出来的一片风景。

样板世界 001 · 玻璃原：https://geniusun.github.io/innerscape/

- 纯静态页面，无构建步骤。`python3 -m http.server` 后打开即可。
- three.js 放在 `vendor/`，不走 CDN。
- 精灵对话目前是占位实现（预设台词 + 关键词匹配），替换入口在 `js/dialogue.js` 的 `setResponder`。
- 设计稿见 `DESIGN-001.md`。
