# Data & Vendor Provenance (`worldCulture`)

## 1. World Historical Territories (`web/data/world/`)
- **Source**: A. Ourednik et al., [`aourednik/historical-basemaps`](https://github.com/aourednik/historical-basemaps) pinned at commit `da7a4b735ecef70aebdc9c73e409d8a2500d50f3` (`49` discrete historical snapshots from `3000 BCE` to `2010 CE`, verified by Git blob SHA-1 in `snapshots.json`).
- **License**: `GPL-3.0` (`web/data/world/DATA-LICENSE.txt`, `web/data/world/DATA-README.md`). Historical boundaries are schematic educational approximations, not survey-grade modern borders.
- **Modern Country & Land Outlines**: Natural Earth 1:110m (`world-atlas@2.0.2`), Public Domain / ISC (`web/data/world/NATURAL-EARTH-LICENSE.txt`).
- **South China Sea Nine-Dash Schematic (`nine-dash.json`)**: Derived from public Apache ECharts China boundary data (`Apache-2.0`), displayed for 1945+ educational reference.

## 2. China Historical Atlas (`web/vendor/jiangshan/`)
- **Source**: [`DeanChensj/jiangshan-map`](https://github.com/DeanChensj/jiangshan-map) pinned at commit `f1520c2ef5b3455b4ce34aba27359f1a12f198ac` (18 historical periods from `403 BCE` to `2026 CE`, 186 multi-phase snapshots, settlements, strategic passes, corridors, and person chronicles).
- **License**: `GPL-3.0` (`web/vendor/jiangshan/LICENSE`); administrative division polygons derived from CHGIS V6 and Robert M. Hartwell Historical GIS remain subject to their original academic, non-commercial terms.

## 3. 3D Digital Elevation Models (`web/data/china-dem.bin`, `web/data/world-dem.bin`, `web/assets/world-relief.webp`)
- **Source**: Public-domain USGS GMTED2010 + NOAA ETOPO1 global elevation & bathymetry rasters (`china-dem.bin`: `348x234` Int16 meters aligned to China Mercator stage; `world-dem.bin`: `360x180` Int16 meters equirectangular).

## 4. Self-Hosted Rendering Engines (`web/vendor/`)
- **Three.js (`0.170.0`) + `OrbitControls`**: `MIT` (`web/vendor/three/THREE-LICENSE.txt`).
- **D3 (`7.9.0`)**: `ISC` (`web/vendor/d3/D3-LICENSE.txt`).
