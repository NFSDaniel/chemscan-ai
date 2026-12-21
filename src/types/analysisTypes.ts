// Types used by the AnalysisEngine and synergy detection
export type Severity = 'safe' | 'warning' | 'critical';

export enum Score {
    GREEN = 'green',
    YELLOW = 'yellow',
    RED = 'red',
}

export interface IngredientTechnicalData {
    id?: string;
    name: string;
    formula?: string;
    molecularWeight?: number | null;
    iupacName?: string;
    logP?: number | null; // lipophilicity
    smiles?: string | null;
    cas?: string | null;
}

export interface SynergyConflict {
    id: string;
    name: string;
    ingredients: string[]; // canonical simple names (lowercase)
    message: string; // user-facing message
    severity: 'warning' | 'critical';
    recommendation?: string; // action advice
}

export interface AnalysisResult {
    ingredientId: string;
    name: string;
    originalScore: Score;
    finalScore: Score;
    reason?: string;
    benefit?: string;
    expertNote?: string;
    technical?: IngredientTechnicalData;
}

