// STRUCTURE ONLY — no translatable prose lives here.
// Every organ and hotspot is identified by a stable id plus its Terminologia
// Anatomica (TA2) Latin term, which is the canonical key locale files translate
// against. Positions, colours, and model paths are locale-independent.

export type OrganId =
  | "heart"
  | "brain"
  | "lungs"
  | "liver"
  | "kidneys"
  | "eyeball"
  | "intestine"
  | "pancreas"
  | "skin"
  | "stomach"
  | "muscles"
  | "bones"
  | "thyroid"
  | "diaphragm"
  | "spleen"
  | "colon"
  | "bladder"
  | "lymph-nodes";

export type HotspotStructure = {
  id: string;
  /** Terminologia Anatomica term — the canonical identity across all locales. */
  ta: string;
  position: [number, number, number];
  color: string;
};

export type OrganStructure = {
  id: OrganId;
  model: string;
  icon: string;
  accent: string;
  /** Whether `/anatomy/<id>/*.webp` illustrations exist. */
  illustrated: boolean;
  /** Latin binomial — intentionally identical in every locale. */
  scientificName: string;
  hotspots: HotspotStructure[];
};

export const organStructures: OrganStructure[] = [
  {
    id: "heart",
    model: "/models/heart.glb",
    icon: "♥",
    accent: "#ee7c6a",
    illustrated: true,
    scientificName: "Cor",
    hotspots: [
      { id: "aorta", ta: "Aorta", position: [-0.35, 1.65, 0.55], color: "#ee7c6a" },
      { id: "left-atrium", ta: "Atrium sinistrum", position: [0.82, 0.65, 0.5], color: "#f2a33b" },
      { id: "right-atrium", ta: "Atrium dextrum", position: [-0.9, 0.35, 0.55], color: "#6393d8" },
      { id: "left-ventricle", ta: "Ventriculus sinister", position: [0.7, -0.75, 0.65], color: "#f2a33b" },
      { id: "right-ventricle", ta: "Ventriculus dexter", position: [-0.65, -0.68, 0.66], color: "#ee7c6a" },
      { id: "mitral", ta: "Valva atrioventricularis sinistra", position: [0.18, -1.35, 0.48], color: "#d89bc4" },
    ],
  },
  {
    id: "brain",
    model: "/models/brain.glb",
    icon: "◉",
    accent: "#c58696",
    illustrated: true,
    scientificName: "Encephalon",
    hotspots: [
      { id: "frontal", ta: "Lobus frontalis", position: [-0.7, 0.65, 0.8], color: "#ee7c6a" },
      { id: "parietal", ta: "Lobus parietalis", position: [0.15, 1.1, 0.65], color: "#f2a33b" },
      { id: "temporal", ta: "Lobus temporalis", position: [0.75, -0.1, 0.82], color: "#6393d8" },
      { id: "cerebellum", ta: "Cerebellum", position: [0.72, -0.9, 0.55], color: "#d89bc4" },
    ],
  },
  {
    id: "lungs",
    model: "/models/lungs.glb",
    icon: "◍",
    accent: "#dd8f8b",
    illustrated: true,
    scientificName: "Pulmones",
    hotspots: [
      { id: "trachea", ta: "Trachea", position: [0, 1.6, 0.2], color: "#6393d8" },
      { id: "right-lung", ta: "Pulmo dexter", position: [-1.2, 0.1, 0.7], color: "#ee7c6a" },
      { id: "left-lung", ta: "Pulmo sinister", position: [1.2, 0.1, 0.7], color: "#f2a33b" },
      { id: "bronchus", ta: "Bronchus principalis", position: [-0.03, 0.3, 0.35], color: "#d89bc4" },
      { id: "base", ta: "Basis pulmonis", position: [-1.14, -1.2, 1], color: "#7fa88a" },
    ],
  },
  {
    id: "liver",
    model: "/models/liver.glb",
    icon: "≈",
    accent: "#b86858",
    illustrated: true,
    scientificName: "Hepar",
    hotspots: [
      { id: "right-lobe", ta: "Lobus hepatis dexter", position: [-0.75, 0.35, 0.75], color: "#ee7c6a" },
      { id: "left-lobe", ta: "Lobus hepatis sinister", position: [0.85, 0.25, 0.75], color: "#f2a33b" },
      { id: "portal", ta: "Vena portae hepatis", position: [0.1, -0.3, 0.82], color: "#6393d8" },
    ],
  },
  {
    id: "kidneys",
    model: "/models/kidneys.glb",
    icon: "∞",
    accent: "#c96963",
    illustrated: true,
    scientificName: "Renes",
    hotspots: [
      { id: "cortex", ta: "Cortex renalis", position: [-0.9, 0.55, 0.7], color: "#ee7c6a" },
      { id: "medulla", ta: "Medulla renalis", position: [0.85, 0.2, 0.7], color: "#f2a33b" },
      { id: "ureter", ta: "Ureter", position: [0.4, -1.1, 0.5], color: "#6393d8" },
    ],
  },
  {
    id: "eyeball",
    model: "/models/eyeball.glb",
    icon: "⊙",
    accent: "#7294b9",
    illustrated: true,
    scientificName: "Oculus",
    hotspots: [
      { id: "cornea", ta: "Cornea", position: [-0.94, 0.05, 1.47], color: "#6393d8" },
      { id: "iris", ta: "Iris", position: [-1.22, -0.53, 1.15], color: "#f2a33b" },
      { id: "optic", ta: "Nervus opticus", position: [1.61, -0.18, 0.54], color: "#d89bc4" },
    ],
  },
  {
    id: "intestine",
    model: "/models/intestine.glb",
    icon: "§",
    accent: "#d78b77",
    illustrated: true,
    scientificName: "Intestinum",
    hotspots: [
      { id: "duodenum", ta: "Duodenum", position: [0.6, 0.8, 0.75], color: "#f2a33b" },
      { id: "jejunum", ta: "Jejunum", position: [-0.45, 0.1, 0.82], color: "#ee7c6a" },
      { id: "colon", ta: "Colon", position: [0.75, -0.55, 0.72], color: "#6393d8" },
    ],
  },
  {
    id: "pancreas",
    model: "/models/pancreas.glb",
    icon: "◈",
    accent: "#c69a5e",
    illustrated: true,
    scientificName: "Pancreas",
    hotspots: [
      { id: "head", ta: "Caput pancreatis", position: [-1.32, -0.36, 0.55], color: "#ee7c6a" },
      { id: "body", ta: "Corpus pancreatis", position: [0.05, 0.25, 0.45], color: "#f2a33b" },
      { id: "tail", ta: "Cauda pancreatis", position: [1.55, 0.3, 0.35], color: "#6393d8" },
      { id: "duct", ta: "Ductus pancreaticus", position: [-0.61, 0.39, 0.5], color: "#d89bc4" },
    ],
  },
  {
    id: "skin",
    model: "/models/skin.glb",
    icon: "▦",
    accent: "#c99277",
    illustrated: true,
    scientificName: "Integumentum",
    hotspots: [
      { id: "epidermis", ta: "Epidermis", position: [-0.05, 0.88, 1.4], color: "#ee7c6a" },
      { id: "dermis", ta: "Dermis", position: [0.29, 0.05, 1.4], color: "#f2a33b" },
      { id: "hypodermis", ta: "Tela subcutanea", position: [-0.39, -1.15, 1.4], color: "#6393d8" },
      { id: "follicle", ta: "Folliculus pili", position: [0.89, -0.44, 1.4], color: "#d89bc4" },
    ],
  },
  {
    id: "stomach",
    model: "/models/stomach.glb",
    icon: "◔",
    accent: "#d98160",
    illustrated: false,
    scientificName: "Gaster",
    hotspots: [
      { id: "cardia", ta: "Cardia", position: [-0.97, 1.22, -0.81], color: "#6393d8" },
      { id: "fundus", ta: "Fundus gastricus", position: [1.26, 1.25, 0.05], color: "#f2a33b" },
      { id: "body", ta: "Corpus gastricum", position: [0.81, -0.21, 1.14], color: "#ee7c6a" },
      { id: "pylorus", ta: "Pylorus", position: [-1.44, -1.46, 1.06], color: "#d89bc4" },
    ],
  },
  {
    id: "muscles",
    model: "/models/muscles.glb",
    icon: "✦",
    accent: "#b85d56",
    illustrated: false,
    scientificName: "Systema musculare",
    hotspots: [
      { id: "pectoralis-major", ta: "Musculus pectoralis major", position: [0.17, 0.76, 0.05], color: "#ee7c6a" },
      { id: "deltoid", ta: "Musculus deltoideus", position: [-0.58, 1.05, -0.26], color: "#f2a33b" },
      { id: "biceps-brachii", ta: "Musculus biceps brachii", position: [0.76, 0.75, -0.16], color: "#6393d8" },
      { id: "rectus-abdominis", ta: "Musculus rectus abdominis", position: [0.02, 0.65, 0.05], color: "#7fa88a" },
      { id: "quadriceps", ta: "Musculus quadriceps femoris", position: [0.37, -0.34, -0.09], color: "#d89bc4" },
      { id: "gastrocnemius", ta: "Musculus gastrocnemius", position: [0.47, -1.18, -0.36], color: "#c69a5e" },
    ],
  },
  {
    id: "bones",
    model: "/models/skeleton.glb",
    icon: "◇",
    accent: "#b5a387",
    illustrated: false,
    scientificName: "Systema skeletale",
    hotspots: [
      { id: "cranium", ta: "Cranium", position: [0, 1.74, 0.05], color: "#6393d8" },
      { id: "thoracic-cage", ta: "Cavea thoracis", position: [0.03, 0.9, 0.05], color: "#ee7c6a" },
      { id: "vertebral-column", ta: "Columna vertebralis", position: [0, 0.52, -0.17], color: "#f2a33b" },
      { id: "pelvis", ta: "Pelvis", position: [0.31, 0.26, -0.08], color: "#d89bc4" },
      { id: "femur", ta: "Femur", position: [0.41, -0.84, -0.15], color: "#7fa88a" },
    ],
  },
  {
    id: "thyroid",
    model: "/models/thyroid.glb",
    icon: "⋈",
    accent: "#b28baa",
    illustrated: false,
    scientificName: "Glandula thyroidea",
    hotspots: [
      { id: "right-lobe", ta: "Lobus dexter glandulae thyroideae", position: [-0.33, -0.79, 0.71], color: "#ee7c6a" },
      { id: "left-lobe", ta: "Lobus sinister glandulae thyroideae", position: [0.59, -0.55, 0.61], color: "#f2a33b" },
      { id: "isthmus", ta: "Isthmus glandulae thyroideae", position: [-0.02, -1.2, 0.8], color: "#6393d8" },
    ],
  },
  {
    id: "diaphragm",
    model: "/models/diaphragm.glb",
    icon: "⌒",
    accent: "#c97e74",
    illustrated: false,
    scientificName: "Diaphragma",
    hotspots: [
      { id: "central-tendon", ta: "Centrum tendineum", position: [-0.03, 1.4, 1.04], color: "#f2a33b" },
      { id: "right-dome", ta: "Cupula dextra diaphragmatis", position: [-1.22, 1.58, 0.69], color: "#ee7c6a" },
      { id: "left-dome", ta: "Cupula sinistra diaphragmatis", position: [1.43, 1.21, 0.73], color: "#6393d8" },
      { id: "hiatus", ta: "Hiatus oesophageus", position: [-0.17, 0.48, -0.41], color: "#d89bc4" },
    ],
  },
  {
    id: "spleen",
    model: "/models/spleen.glb",
    icon: "◐",
    accent: "#9e5e6c",
    illustrated: false,
    scientificName: "Splen",
    hotspots: [
      { id: "diaphragmatic-surface", ta: "Facies diaphragmatica", position: [1.41, 0.14, 0.43], color: "#ee7c6a" },
      { id: "hilum", ta: "Hilum splenicum", position: [-1.4, 0.18, -0.64], color: "#6393d8" },
      { id: "anterior-extremity", ta: "Extremitas anterior", position: [0.96, -1.51, 0.77], color: "#f2a33b" },
    ],
  },
  {
    id: "colon",
    model: "/models/colon.glb",
    icon: "◎",
    accent: "#be8363",
    illustrated: false,
    scientificName: "Intestinum crassum",
    hotspots: [
      { id: "cecum", ta: "Caecum", position: [-0.91, -0.47, 0.19], color: "#f2a33b" },
      { id: "ascending-colon", ta: "Colon ascendens", position: [-1.42, 0.49, 0.28], color: "#ee7c6a" },
      { id: "transverse-colon", ta: "Colon transversum", position: [0.15, 1.32, 1.14], color: "#6393d8" },
      { id: "descending-colon", ta: "Colon descendens", position: [1.4, 0.5, 0.26], color: "#7fa88a" },
      { id: "sigmoid-colon", ta: "Colon sigmoideum", position: [0.33, -1.1, -0.23], color: "#d89bc4" },
    ],
  },
  {
    id: "bladder",
    model: "/models/bladder.glb",
    icon: "▽",
    accent: "#7f9c88",
    illustrated: false,
    scientificName: "Vesica urinaria",
    hotspots: [
      { id: "apex", ta: "Apex vesicae", position: [0, 0.01, 1.26], color: "#f2a33b" },
      { id: "body", ta: "Corpus vesicae", position: [0.03, 0.25, 0.34], color: "#ee7c6a" },
      { id: "fundus", ta: "Fundus vesicae", position: [0.01, -0.22, -1.14], color: "#6393d8" },
      { id: "neck", ta: "Cervix vesicae", position: [0, -1, -0.02], color: "#d89bc4" },
    ],
  },
  {
    id: "lymph-nodes",
    model: "/models/lymph-nodes.glb",
    icon: "❖",
    accent: "#6e9478",
    illustrated: false,
    scientificName: "Nodi lymphoidei",
    hotspots: [
      { id: "cervical-nodes", ta: "Nodi cervicales", position: [0.31, 1.67, 0.06], color: "#6393d8" },
      { id: "axillary-nodes", ta: "Nodi axillares", position: [0.88, 0.8, -0.03], color: "#f2a33b" },
      { id: "thoracic-duct", ta: "Ductus thoracicus", position: [0.04, 0.34, -0.06], color: "#ee7c6a" },
      { id: "inguinal-nodes", ta: "Nodi inguinales", position: [0.55, -1.52, 0.13], color: "#d89bc4" },
    ],
  },
];

export const organIds = organStructures.map((organ) => organ.id);
export const structureById = Object.fromEntries(
  organStructures.map((organ) => [organ.id, organ]),
) as Record<OrganId, OrganStructure>;
