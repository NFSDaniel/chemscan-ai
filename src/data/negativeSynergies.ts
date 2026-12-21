import { SynergyConflict } from '../types/analysisTypes';

// Initial list of negative synergies / conflicting active ingredients.
// Messages and recommendations are written in Romanian to match the current UX language.
export const negativeSynergies: SynergyConflict[] = [
    {
        id: 'retinol_salicylic',
        name: 'Retinol + Acid Salicilic',
        // normalized match keys (see AnalysisEngine.normalizeKey)
        ingredients: ['retinol', 'acid salicilic'],
        message:
            'Această combinație poate crește riscul de iritații și exfoliere excesivă.',
        severity: 'critical',
        recommendation:
            'Recomandăm utilizarea în momente diferite ale zilei (de ex. Retinol seara, Acid Salicilic dimineața) sau alternarea zilelor de aplicare.',
    },
    {
        id: 'vitc_niacinamide',
        name: 'Vitamina C + Niacinamide',
        ingredients: ['vitamina c', 'niacinamide'],
        message:
            'Combinarea poate reduce eficacitatea ambelor ingrediente și poate provoca roșeață la ten sensibil.',
        severity: 'warning',
        recommendation:
            'Folosiți în momente diferite ale zilei sau în formule separate pentru a minimiza interferența.',
    },
    {
        id: 'benzoyl_retinol',
        name: 'Peroxid de benzoil + Retinol',
        ingredients: ['peroxid de benzoil', 'retinol'],
        message:
            'Peroxidul de benzoil poate oxida Retinolul și ambele pot crește iritația când sunt combinate.',
        severity: 'warning',
        recommendation:
            'Evitați aplicarea simultană; alternați tratamentele (ex. peroxid dimineața, retinol seara).',
    },
];

export default negativeSynergies;
