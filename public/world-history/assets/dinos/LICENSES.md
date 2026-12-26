# Dinosaur 3D model licenses (all CC0 1.0 / public domain)

Every file in this folder is in the public domain under the Creative Commons CC0 1.0 Universal
Public Domain Dedication (https://creativecommons.org/publicdomain/zero/1.0/). Attribution is not
required; it is given anyway in the turntable credit line as a courtesy.

Models are used only for exact species matches (no stand-ins). All other species in the atlas use
the procedural sculpture in `web/js/world-dino-*.mjs`.

| File | Species | Source | License evidence |
|---|---|---|---|
| `tyrannosaurus.glb` | Tyrannosaurus rex | Quaternius, "Animated Dinosaur Pack" (`Trex.glb`) | quaternius.com/packs/animateddinosaurs.html shows "License CC0" and links to creativecommons.org/publicdomain/zero/1.0/. The GLB comes from the GitHub mirror trebeljahr/quaternius-showcase `public/glb/dinosaurs_pack/`, whose LICENSES.md lists `dinosaurs_pack` / Animated Dinosaur Pack / CC0-1.0. The Hugging Face dataset codepawl/quaternius-glb (cc0-1.0) mirrors the same files. |
| `triceratops.glb` | Triceratops horridus (life reconstruction) | Quaternius, "Animated Dinosaur Pack" (`Triceratops.glb`) | Same as above |
| `stegosaurus.glb` | Stegosaurus | Quaternius, "Animated Dinosaur Pack" (`Stegosaurus.glb`) | Same as above |
| `triceratops-fossil.glb` | Triceratops horridus Marsh, 1889 (fossil skeleton "Hatcher", NMNH) | Smithsonian 3D Digitization, National Museum of Natural History, Department of Paleobiology. Web derivative `triceratops-150k-1024-low.glb`, Draco-compressed | Smithsonian Open Access record `nmnhpaleobiology_3572783` has metadata usage `{"access":"CC0"}`. Its 3D media is 3d_voyager `3d_package:d8c623be-4ebc-11ea-b77f-2e728ce88125`, also usage `{"access":"CC0"}`. See https://3d.si.edu and https://www.si.edu/openaccess |

Source URLs:
- https://quaternius.com/packs/animateddinosaurs.html
- https://github.com/trebeljahr/quaternius-showcase (path `public/glb/dinosaurs_pack/`, LICENSES.md)
- https://huggingface.co/datasets/codepawl/quaternius-glb
- https://www.si.edu/openaccess (record `nmnhpaleobiology_3572783`)
- https://3d.si.edu (3D package `d8c623be-4ebc-11ea-b77f-2e728ce88125`)

Changes made by this project: Quaternius materials are replaced at runtime with a matte procedural
skin shader (no file changes). The fossil scan is shown as is, with a higher material roughness.
The GLB files are unmodified copies.
