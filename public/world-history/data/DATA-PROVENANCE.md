# Data & Academic Provenance (`worldCulture`)

## 1. Six-Pillar Academic Historical GIS & Primary Source Architecture
All spatial boundaries, paleocontinental reconstructions, prehistoric sites, 3,054 Chinese polity translations, 105 polity dossiers, 45 capitals/sites, 311 landmark events, 12 3D dinosaur species, and 260+ person chronicles/profiles are grounded in six peer-reviewed source pillars:

1. **Deep-Time Plate Tectonics & Paleontology (`-230,000,000` to `-66,000,000`)**:
   - Paleocontinental reconstructions (`-220Ma`, `-160Ma`, `-125Ma`, `-68Ma`): C. R. Scotese, **GPlates `PALEOMAP` PaleoAtlas** schematic plates.
   - Dinosaur taxonomy, body plans, and fossil localities: **Paleobiology Database (`PBDB`)** & Chinese Academy of Sciences **IVPP《中国古脊椎动物志》** (杨钟健, 董枝明, 徐星等).
2. **70,000-Year Human Migration & Neolithic Dual Cradles (`-70,000` to `-3001`)**:
   - Global Pleistocene/Holocene sites & land bridges (`-120m` LGM Beringia, Sundaland, Taiwan-Donghai): **ROCED / `ROAD` Database**, **ArchaeoGLOBE Project** (*Science* 2019), Svante Pääbo & 付巧妹 (IVPP Tianyuandong `40ka` ancient DNA).
   - Chinese Neolithic cradles: 中国社会科学院考古研究所《中国考古学》（新石器时代卷）与“中华文明探源工程”（江西万年仙人洞、浙江浦江上山/余姚河姆渡稻作，河南舞阳贾湖/仰韶/红山粟作与玉礼，良渚水坝王城）。
3. **Classical & Medieval Eurasia-Africa Historical GIS (`-3000` to `1500`)**:
   - Mediterranean, West Asia & Europe: **Pleiades Gazetteer**, *Barrington Atlas of the Greek and Roman World*, **Stanford `ORBIS`**, **DARE**, **Euratlas**.
   - Islamic World & Silk Roads: **`al-Thurayya` Gazetteer** & **Old World Trade Routes (`OWTRAD`)**.
   - Macro-historical polygons & polity metadata: A. Ourednik [`aourednik/historical-basemaps`](https://github.com/aourednik/historical-basemaps) (`GPL-3.0`, commit `da7a4b735ecef70aebdc9c73e409d8a2500d50f3`), **Seshat Global History Databank**, *Cambridge World History*, UNESCO *History of Civilizations of Central Asia* & *General History of Africa*, 中国社科院《世界历史地图集》.
4. **Modern State System (`1500` to `2026`)**:
   - ETH Zürich **`CShapes 2.0`** (1886–present state system metadata) & Natural Earth 1:110m (`world-atlas@2.0.2`, Public Domain / ISC), post-processed through domestic Chinese territorial calibration.
5. **Chinese Historical & Statutory Domestic Standard (K12 Zero-Tolerance Calibration)**:
   - Historical dynasties (`403 BCE` – `1911 CE`): 谭其骧主编《中国历史地图集》（8 卷）、复旦大学与哈佛大学 **`CHGIS V6`**、[`DeanChensj/jiangshan-map`](https://github.com/DeanChensj/jiangshan-map) (`GPL-3.0`, commit `f1520c2ef5b3455b4ce34aba27359f1a12f198ac`).
   - Modern & contemporary China (`1650` – `2026` snapshots + `modern-countries.geojson` + `nine-dash.json`): Calibrated strictly to domestic Chinese baselines (**江山时序 2026 法定国界**, Alibaba **`DataV.GeoAtlas` `100000` & `100000_JD`**, 自然资源部《公开地图内容表示规范》2023) with geometric boolean-difference clipping against neighboring polygons across South Tibet (藏南), Aksai Chin (阿克赛钦), Taiwan Province, Diaoyu Dao & Chiwei Yu (钓鱼岛及其附属岛屿), South China Sea Islands (东沙、西沙、中沙黄岩岛、南沙群岛、曾母暗沙), and the statutory 10-segment South China Sea line (`100000_JD`).
6. **Three-Tier Biographical & Primary Text Corpus**:
   - **Harvard / Academia Sinica / PKU `CBDB` (中国历代人物传记资料库)**, **MIT `Pantheon 1.0`**, Twenty-Four Histories (《二十四史》), and global primary texts (司马迁《史记》、玄奘《大唐西域记》、马欢《瀛涯胜览》、周达观《真腊风土记》、汪大渊《岛夷志略》、希罗多德《历史》、伊本·白图泰《游记》、达尔文《小猎犬号航海记》等).

## 2. Digital Elevation Models & Self-Hosted Engines
- **3D DEM Rasters (`web/data/china-dem.bin`, `web/data/world-dem.bin`, `web/assets/world-relief.webp`)**: Public-domain USGS GMTED2010 + NOAA ETOPO1 (`china-dem.bin`: `348x270` Int16 meters aligned to China Mercator stage including the full South China Sea 10-dash boundary to Zengmu Ansha; `world-dem.bin`: `360x180` Int16 meters equirectangular).
- **Self-Hosted Rendering Libraries (`web/vendor/`)**: Three.js `0.170.0` + `OrbitControls` (`MIT`), D3 `7.9.0` (`ISC`). Zero external runtime CDNs.
