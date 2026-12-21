# Extra organ and skeletal muscle models — attribution and license

This notice covers the eight locally built uncompressed glTF 2.0 assets in
`public/models/`:

- `stomach.glb`
- `thyroid.glb`
- `diaphragm.glb`
- `spleen.glb`
- `colon.glb`
- `bladder.glb`
- `lymph-nodes.glb`
- `muscles.glb`

The existing nine upstream organ models (`brain`, `eyeball`, `heart`,
`intestine`, `kidneys`, `liver`, `lungs`, `pancreas`, `skin`), `human-body.glb`,
and `skeleton.glb` retain their separate licenses and provenance notices.

## 1. BodyParts3D adaptations (CC BY-SA 2.1 Japan)

Seven of the eight files (`stomach.glb`, `thyroid.glb`, `diaphragm.glb`,
`spleen.glb`, `colon.glb`, `bladder.glb`, and `muscles.glb`) are derived from
**BodyParts3D / Anatomography**, © The Database Center for Life Science
(DBCLS), licensed under
[Creative Commons Attribution-Share Alike 2.1 Japan (CC BY-SA 2.1 JP)](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en)
([legal code](https://creativecommons.org/licenses/by-sa/2.1/jp/legalcode)).

- Original project: [BodyParts3D / Anatomography](https://lifesciencedb.jp/bp3d/)
  (LSDB Archive DOI: [10.18908/lsdba.nbdc00837-000](https://doi.org/10.18908/lsdba.nbdc00837-000)).
- Original citation: Mitsuhashi et al., “BodyParts3D: 3D structure database for
  anatomical concepts”, *Nucleic Acids Research* 37 (2009), D782–D785,
  [DOI 10.1093/nar/gkn613](https://doi.org/10.1093/nar/gkn613).
- Upstream STL mirrors used by OrganUI:
  - BodyParts3D 3.0 (`20110915`, `BodyParts3D_3.0_obj_95`):
    [Kevin-Mattheus-Moerman/BodyParts3D](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D)
    at commit `f0eeb6e843380cfe6b83797cf8c3e1af74de5e61`
  - BodyParts3D 4.3 (`FMA3.0` tree):
    [olivercase/body_parts_3d_api](https://github.com/olivercase/body_parts_3d_api)
    at commit `fd527e6f4daf732fd814314d9257df5877b844bc`

Retrieved OrganUI GLB sources:

| Output file | Source repository & commit | Source GLB path & Git blob SHA | Extracted nodes & modifications |
| --- | --- | --- | --- |
| `stomach.glb` | [organui/stomach-3d](https://github.com/organui/stomach-3d) (`a945af4e28cc37da63143c685293e7dae7e7f6d5`) | `public/models/stomach.glb` (`0cc11d7b4e316b34af16b7a85d22682fae9d9e0a`) | Selected `stomach` + lower `esophagus` stub clipped at source `y <= 1.28` (`gastroesophageal-junction`), welded vertices, recentered, recomputed smooth normals, anatomical PBR materials. |
| `spleen.glb` | [organui/stomach-3d](https://github.com/organui/stomach-3d) (`a945af4e28cc37da63143c685293e7dae7e7f6d5`) | `public/models/stomach.glb` (`0cc11d7b4e316b34af16b7a85d22682fae9d9e0a`) | Extracted `spleen` node, welded vertices, recentered, recomputed smooth normals, anatomical PBR material. |
| `thyroid.glb` | [organui/thyroid-3d](https://github.com/organui/thyroid-3d) (`2c5ef5a464cc6bfcb322c7d074dec79543346f86`) | `public/models/thyroid.glb` (`176dd2537634c2677b8f08dca35029c17eb62c33`) | Extracted `right-lobe`, `left-lobe`, `isthmus`, and 4 `*-parathyroid` glands (omitting cartilage, trachea, bone, and vessels), welded duplicate vertices, recentered, recomputed smooth normals. |
| `colon.glb` | [organui/intestines-3d](https://github.com/organui/intestines-3d) (`8386b2327715f32b2ec62b403b94a3e5f6a307e2`) | `public/models/intestines.glb` (`72f49c8247d88109653f8b435329ee7ccd5be85a`) | Extracted `appendix`, `ascending-colon`, `transverse-colon`, `descending-colon`, `rectum`, `mesocolic-taenia`, `omental-taenia`, and `free-taenia` (excluding small intestine), welded duplicate vertices, recentered, recomputed smooth normals. |
| `bladder.glb` | [organui/bladder-3d](https://github.com/organui/bladder-3d) (`36674f5d09ba1c9c58a3f76c944705c23ee91375`) | `public/models/bladder.glb` (`c2d7cd64a0f27ba4d3bf02aa268428ec696e1ef2`) | Extracted gender-neutral urinary tract nodes (`urinary-bladder`, `right-ureter`, `left-ureter`, `urethra`) — strictly excluding `prostate`, seminal vesicles, pelvic-floor muscles, and `rectum` for K1–K12 educational modesty; welded, recentered, recomputed smooth normals. |
| `diaphragm.glb` | [organui/muscles-3d](https://github.com/organui/muscles-3d) (`1c746c36d12a78c5f3fd452dbe5d29ae869cad04`) | `public/models/muscles.glb` (`6941ad294d3d506dfc6b83bc0adc7e03cfff53e4`) | Extracted `diaphragm`, welded vertices, recentered, recomputed smooth normals, anatomical PBR material. |
| `muscles.glb` | [organui/muscles-3d](https://github.com/organui/muscles-3d) (`1c746c36d12a78c5f3fd452dbe5d29ae869cad04`) | `public/models/muscles.glb` (`6941ad294d3d506dfc6b83bc0adc7e03cfff53e4`) | Kept 171 skeletal muscle meshes (omitting `diaphragm` and pelvic-floor/perineal nodes `pubococcygeus`, `puborectalis`, `iliococcygeus`, `coccygeus`, `external-anal-sphincter`). Split bilateral limb meshes across `x = 0`, applied piecewise torso interpolation and orthonormal bone-axis limb segment transforms registered to `scripts/body-landmarks.json` and `public/models/skeleton.glb`, clamped radially inside `public/models/human-body.glb` (including `Privacy shorts`), and recomputed smooth normals. |

These adapted models and derived renders are shared under **CC BY-SA 2.1 Japan**.
DBCLS and OrganUI do not endorse this project.

## 2. HuBMAP Human Reference Atlas adaptation (CC BY 4.0)

| Output file | Source repository & commit | Source GLB path & Git blob SHA | Extracted nodes & modifications |
| --- | --- | --- | --- |
| `lymph-nodes.glb` | [organui/lymph-3d](https://github.com/organui/lymph-3d) (`ce6d0cf9c1b632d0e109fc84139e14d0b5cbd651`), adapted from [hubmapconsortium/ccf-3d-reference-object-library](https://github.com/hubmapconsortium/ccf-3d-reference-object-library) (`f1a3a63f110e27ff0736047d52d04dba5d3087f9`) `VH_Male/v1.2/NIH_M_Lymph_Node.glb` ([DOI 10.48539/HBM299.VVXH.634](https://doi.org/10.48539/HBM299.VVXH.634)) | `public/models/lymph-node.glb` (`54815b6bdd1d1cd77be4587968747bfc498bb660`) | Extracted `capsule`, `afferent-vessels`, and `efferent-vessel`; grid-cluster decimated into a compact lymph node prototype; arranged into body-proportioned bilateral `cervical-nodes`, `axillary-nodes`, and `inguinal-nodes` clusters connected by tubular schematic collecting trunks and a `thoracic-duct` / cisterna chyli mesh. |

License: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
([legal code](https://creativecommons.org/licenses/by/4.0/legalcode)).
Citation: Kristen Browne and Heidi Schlehlein, 2022, *3D Reference Organ for
Lymph Node, Male v1.2*, HuBMAP CCF 3D Reference Object Library (NIH award
OT2OD026671). Neither HuBMAP, NIH, nor the creators endorse this project.

## Reproducibility

All eight files are reproduced deterministically by:

```sh
node scripts/build-extra-models.mjs --sources /path/to/anatomy-sources
```

No `KHR_draco_mesh_compression` or external runtime decoders are used. The
combined assembly brings independently authored anatomical datasets into one
educational coordinate frame; it is not a medically registered clinical scan.
