# Comet Studio Official Site

WebGL2 实时丝线艺术页。公开 README 只保留一句话。

## 结构

```
index.html
favicon.png
assets/logo.png
assets/poster.jpg
assets/og.jpg
assets/apple-touch-icon.png
.nojekyll
```

## 页面规格

- 根字号 `14px`；容器 `padding: 3rem`，grid `auto 1fr auto`。
- Logo：左上角，`5rem × 5rem`。
- NAVIGATE：grid 第二行，`align-self: center`、`justify-self: start`；标题与导航项间距 `1.2rem`，导航项之间 `0.5rem`；`1rem` 等宽字体。
- 悬停 / 聚焦：导航链接字号 `1rem → 2rem`，通过布局撑开周围元素；下划线由左侧展开；过渡 `0.4s`；减少动态效果时取消放大。
- 版权：左下角，`(C) Comet Studio 2026`，`0.8rem`。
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
