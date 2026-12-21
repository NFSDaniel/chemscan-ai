import { SDF_GLYCERIN, SDF_GLYCEROL, SDF_GLICERINA, SDF_WATER, SDF_APA, SDF_LIMONENE, SDF_SUCRALOSE, SDF_PHOSPHORIC_ACID, SDF_SUCROSE, SDF_ACESULFAME_POTASSIUM, SDF_CAFFEINE } from './sdfLibrary';

export type IngredientLibraryEntry = {
  sdf_3d_data?: string;
  description?: string;
  safety_score?: number;
  /**
   * Green Chemistry / Green Impact score (1-10).
   * Higher = more biodegradable / more sustainable.
   */
  eco_score?: number;
  // Technical identity fields
  smiles?: string | null;
  iupacName?: string | null;
  molecularWeight?: number | null;
  formula?: string | null;
  logP?: number | null;
  cas?: string | null;
  appearance?: string | null;
  solubility?: string | null;
  origin?: string;
};

// Minimal embedded ingredients dataset
const INGREDI_DATA = [
    {
        id: 'glycerin',
        name: 'Glycerin',
        score: 10,
        eco_score: 10,
        expertData: {
            iupacName: 'propane-1,2,3-triol',
            molecularWeight: '92.09 g/mol',
            formula: 'C3H8O3',
            logP: '-1.76',
        },
        sdf_3d_data: `[SDF_DATA_FOR_Glycerin]`,
    },
    {
        id: 'aqua',
        name: 'Aqua',
        score: 10,
        eco_score: 10,
        expertData: {
            iupacName: 'oxidane',
            molecularWeight: '18.015 g/mol',
            formula: 'H2O',
            logP: '-1.5',
        },
        sdf_3d_data: `[SDF_DATA_FOR_Aqua]`,
    },
    {
        id: 'limonene',
        name: 'Limonene',
        score: 7,
        eco_score: 8,
        expertData: {
            iupacName: '1-methyl-4-(prop-1-en-2-yl)cyclohex-1-ene',
            molecularWeight: '136.23 g/mol',
            formula: 'C10H16',
            logP: '2.9',
        },
        sdf_3d_data: `[SDF_DATA_FOR_Limonene]`,
    },
    {
        id: 'niacinamide',
        name: 'Niacinamide',
        score: 9,
        eco_score: 7,
        expertData: {
            iupacName: 'pyridine-3-carboxamide',
            molecularWeight: '122.12 g/mol',
            formula: 'C6H6N2O',
            logP: '-0.3',
        },
        sdf_3d_data: `[SDF_DATA_FOR_Niacinamide]`,
    },
];

// Local fallback 3D molecule library
const MOLECULE_LIBRARY_RAW: Record<string, string> = {
    glycerin: SDF_GLYCERIN,
    glycerol: SDF_GLYCEROL,
    glicerina: SDF_GLICERINA,
    water: SDF_WATER,
    apa: SDF_APA,
    limonene: SDF_LIMONENE,
};

// [INJECT_START:EXTRA_INGREDIENTS_DB]
const EXTRA_INGREDIENTS_DB: Record<string, IngredientLibraryEntry> = {
  "aluminum_zirconium_tetrachlorohydrex_gly": {
    "sdf_3d_data": "",
    "smiles": "",
    "molecularWeight": 263.74,
    "iupacName": "aluminum;2-aminoacetic acid;zirconium(4+);chloride;hydroxide;hydrate"
  },
  "stearyl_alcohol": {
    "sdf_3d_data": "",
    "smiles": "CCCCCCCCCCCCCCCCCCO",
    "molecularWeight": 270.5,
    "iupacName": "octadecan-1-ol"
  },
  "isopropyl_palmitate": {
    "sdf_3d_data": "",
    "smiles": "CCCCCCCCCCCCCCCC(=O)OC(C)C",
    "molecularWeight": 298.5,
    "iupacName": "propan-2-yl hexadecanoate"
  },
  "bht": {
    "sdf_3d_data": "[SDF_DATA_FOR_BHT]",
    "smiles": "CC1=CC(=CC(=C1O)C(C)(C)C)C(C)(C)C",
    "molecularWeight": 220.35,
    "iupacName": "2,6-ditert-butyl-4-methylphenol",
    "eco_score": 3
  },
  "acetyl_cedrene": {
    "sdf_3d_data": "[SDF_DATA_FOR_ACETYL_CEDRENE]",
    "smiles": "",
    "molecularWeight": 246.4,
    "iupacName": "1-[(1R,2R,5S,7R)-2,6,6,8-tetramethyl-9-tricyclo[5.3.1.01,5]undec-8-enyl]ethanone"
  },
  "citral": {
    "sdf_3d_data": "[SDF_DATA_FOR_CITRAL]",
    "smiles": "CC(=CCCC(=CC=O)C)C",
    "molecularWeight": 152.23,
    "iupacName": "(2E)-3,7-dimethylocta-2,6-dienal"
  },
  "citronellol": {
    "sdf_3d_data": "[SDF_DATA_FOR_CITRONELLOL]",
    "smiles": "CC(CCC=C(C)C)CCO",
    "molecularWeight": 156.26,
    "iupacName": "3,7-dimethyloct-6-en-1-ol"
  },
  "coumarin": {
    "sdf_3d_data": "[SDF_DATA_FOR_COUMARIN]",
    "smiles": "C1=CC=C2C(=C1)C=CC(=O)O2",
    "molecularWeight": 146.14,
    "iupacName": "chromen-2-one"
  },
  "hexyl_cinnamal": {
    "sdf_3d_data": "[SDF_DATA_FOR_HEXYL_CINNAMAL]",
    "smiles": "CCCCCC(=CC1=CC=CC=C1)C=O",
    "molecularWeight": 216.32,
    "iupacName": "(2Z)-2-benzylideneoctanal"
  },
  "limonene": {
    "sdf_3d_data": "[SDF_DATA_FOR_LIMONENE]",
    "smiles": "CC1=CCC(CC1)C(=C)C",
    "molecularWeight": 136.23,
    "iupacName": "1-methyl-4-prop-1-en-2-ylcyclohexene",
    "eco_score": 8
  },
  "linalool": {
    "sdf_3d_data": "[SDF_DATA_FOR_LINALOOL]",
    "smiles": "CC(=CCCC(C)(C=C)O)C",
    "molecularWeight": 154.25,
    "iupacName": "3,7-dimethylocta-1,6-dien-3-ol"
  },
  "linalyl_acetate": {
    "sdf_3d_data": "[SDF_DATA_FOR_LINALYL_ACETATE]",
    "smiles": "CC(=CCCC(C)(C=C)OC(=O)C)C",
    "molecularWeight": 196.29,
    "iupacName": "3,7-dimethylocta-1,6-dien-3-yl acetate"
  },
  "pinene": {
    "sdf_3d_data": "[SDF_DATA_FOR_PINENE]",
    "smiles": "CC1=CCC2CC1C2(C)C",
    "molecularWeight": 136.23,
    "iupacName": "2,6,6-trimethylbicyclo[3.1.1]hept-1-ene"
  },
  "terpineol": {
    "sdf_3d_data": "[SDF_DATA_FOR_TERPINEOL]",
    "smiles": "CC1=CCC(CC1)C(C)(C)O",
    "molecularWeight": 154.25,
    "iupacName": "2-(4-methylcyclohex-3-en-1-yl)propan-2-ol"
  },
  "sucralose": {
    "sdf_3d_data": SDF_SUCRALOSE,
    "smiles": "C([C@@H]1[C@@H]([C@@H]([C@H]([C@H](O1)O[C@]2([C@H]([C@@H]([C@H](O2)CCl)O)O)CCl)O)O)O)O",
    "molecularWeight": 397.64,
    "iupacName": "1,6-dichloro-1,6-dideoxy-β-D-fructofuranosyl-4-chloro-4-deoxy-α-D-galactopyranoside",
    "formula": "C12H19Cl3O8",
    "logP": 0.5,
    "cas": "56038-13-2",
    "appearance": "Solid (pudră albă)",
    "solubility": "Foarte solubilă în apă",
    "origin": "Sintetică",
    "eco_score": 4
  },
  "phosphoric_acid": {
    "sdf_3d_data": SDF_PHOSPHORIC_ACID,
    "smiles": "OP(=O)(O)O",
    "molecularWeight": 98.00,
    "iupacName": "trihydroxy(oxo)phosphane",
    "formula": "H3O4P",
    "logP": -0.77,
    "cas": "7664-38-2",
    "appearance": "Lichid (solutie apoasă)",
    "solubility": "Complet solubilă în apă",
    "origin": "Sintetică"
  },
  "sucrose": {
    "sdf_3d_data": SDF_SUCROSE,
    "smiles": "C([C@@H]1[C@H]([C@@H]([C@H]([C@H](O1)O[C@]2([C@H]([C@@H]([C@H](O2)CO)O)O)CO)O)O)O)O",
    "molecularWeight": 342.3,
    "iupacName": "(2R,3R,4S,5S,6R)-2-[(2S,3S,4S,5R)-3,4-dihydroxy-2,5-bis(hydroxymethyl)oxolan-2-yl]oxy-6-(hydroxymethyl)oxane-3,4,5-triol",
    "formula": "C12H22O11",
    "logP": -3.7,
    "cas": "57-50-1",
    "appearance": "Solid (cristale albe)",
    "solubility": "Foarte solubilă în apă",
    "origin": "Naturală"
  },
  "acesulfame_potassium": {
    "sdf_3d_data": SDF_ACESULFAME_POTASSIUM,
    "smiles": "CC1=CC(=O)[N-]S(=O)(=O)O1.[K+]",
    "molecularWeight": 201.24,
    "iupacName": "potassium 6-methyl-2,2-dioxo-1-oxa-2lambda6-thia-3-azanidacyclohex-5-en-4-one",
    "formula": "C4H4KNO4S",
    "logP": -0.5,
    "cas": "55589-62-3",
    "appearance": "Solid (cristale albe)",
    "solubility": "Foarte solubilă în apă",
    "origin": "Sintetică"
  },
  "caffeine": {
    "sdf_3d_data": SDF_CAFFEINE,
    "smiles": "CN1C=NC2=C1C(=O)N(C(=O)N2C)C",
    "molecularWeight": 194.19,
    "iupacName": "1,3,7-trimethylpurine-2,6-dione",
    "formula": "C8H10N4O2",
    "logP": -0.07,
    "cas": "58-08-2",
    "appearance": "Solid (pudră albă)",
    "solubility": "Medie în apă caldă",
    "origin": "Naturală",
    "eco_score": 9
  },
  "salicylic_acid": {
    "smiles": "C1=CC=C(C(=C1)C(=O)O)O",
    "molecularWeight": 138.12,
    "iupacName": "2-hydroxybenzoic acid",
    "formula": "C7H6O3",
    "logP": 2.26
  },
  "ascorbic_acid": {
    "smiles": "C(C(C1C(=C(C(=O)O1)O)O)O)O",
    "molecularWeight": 176.12,
    "iupacName": "(5R)-5-[(1S)-1,2-dihydroxyethyl]-3,4-dihydroxyfuran-2(5H)-one",
    "formula": "C6H8O6",
    "logP": -1.64
  },
  "retinol": {
    "smiles": "CC1=C(C(CCC1)(C)C)C=CC(=CC=CC(=CCO)C)C",
    "molecularWeight": 286.45,
    "iupacName": "(2E,4E,6E,8E)-3,7-dimethyl-9-(2,6,6-trimethylcyclohexen-1-yl)nona-2,4,6,8-tetraen-1-ol",
    "formula": "C20H30O",
    "logP": 5.68
  }
};
// [INJECT_END:EXTRA_INGREDIENTS_DB]

export { INGREDI_DATA as INGREDIENTS_DATA, MOLECULE_LIBRARY_RAW, EXTRA_INGREDIENTS_DB };
