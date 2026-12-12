# Comet Studio Official Site

WebGL2 实时丝线艺术页。公开 README 只保留一句话。

## 结构

```
index.html
styles.css
silk.js
favicon.png
assets/logo.png
assets/poster.jpg
assets/og.jpg
assets/apple-touch-icon.png
.nojekyll
```

## 动画绑定

- 动画、着色器和后处理全部在 `silk.js`。
- `silk.js` 暴露 `window.SilkFilaments.mount(stage)`。
- `silk.js` 以 `<script src="silk.js" defer>` 在 `<head>` 中加载；尾部只保留挂载绑定：
  ```js
  window.addEventListener('DOMContentLoaded', () => {
    window.SilkFilaments.mount(document.querySelector('.stage'));
  });
  ```
- `mount()` 会创建 `<canvas>`、插入为 `.stage` 的第一个子元素，并建立 WebGL2 渲染。
- 减少动态效果、WebGL2 不可用或着色器失败时保留 `assets/poster.jpg` 海报。

## 页面规格

- 根字号：`clamp(14px, 14px + (100vw - 768px) * 0.0078125, 16px)`；`≤768px` 为 `14px`，`768–1024px` 连续过渡，`≥1024px` 为 `16px`，字体和 Logo 平滑缩放。
- 容器 padding：`42px`（手机）/ `96px`（`≥900px` 桌面），在 900px 跳变；`.size-anim` 应用于 `.container` 做 `0.45s` padding 过渡。padding 使用 px 端点，避免与根字号叠加产生尾巴。
- Logo：左上角，`5rem × 5rem`。
- NAVIGATE：grid 第二行，`align-self: center`、`justify-self: start`；标题与导航项间距 `1.2rem`，导航项之间 `0.5rem`；`1rem` 等宽字体。
- 悬停 / 聚焦：导航链接字号 `1rem → 2rem`，通过布局撑开周围元素；下划线由左侧展开；过渡 `0.4s`；减少动态效果时取消放大。
- 版权：左下角，`(C) Comet Studio <year>`，`0.8rem`；年份由 JS 动态设置为本机当前年份，最小 `2017`，小于 `2017` 按非法处理并回退到 `2017`。
- 背景：cover 铺满，锚点 `x = 0.8`、`y = 0.7`（从上往下）；海报作为首屏与回退。
- 动画：`SILK_SPEED = 3.0`，`GRAIN_FPS = 30.0`。

## 本地预览

```powershell
python -m http.server 8000
```

访问 <http://localhost:8000>。

## 发布

- Remote：`git@github.com:Cardidi/cms-website.git`
- Branch：`main`
- GitHub Pages：Settings → Pages → Deploy from a branch → `main` / `(root)`
- 自定义域名：`comet.studio`（CNAME）
- 站点地址：`https://comet.studio/`
