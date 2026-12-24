# 山海时序 · 世界与中国 2D/3D 历史地图 (`/world-history/` & `/china-map/`)

- `/world-history/`：统一历史地图主入口（默认打开**世界全局 · 万国时序**，支持 `2D 舆图 ↔ 3D 历史地球` 及顶部一键切换 `中国详图`）。
- `/china-map/`（及 `/jiangshan-map/`）：自动保留全部查询参数转入**中国详图 · 江山时序**（支持 `2D 舆图 ↔ 3D 山河地形沙盘`）。
- 构建流程：`pnpm build` 执行 `scripts/prepare-jiangshan-map.mjs` 与 `scripts/prepare-world-history.mjs`，自动装配 `vendor/jiangshan-map` 子模块、下载并 SHA-1 校验 49 期 `Historical Basemaps` GeoJSON 快照，以及自托管 `D3 7.9.0` 与 `Three.js 0.170.0`。
