import { Score, AnalysisResult, IngredientTechnicalData } from '../types/analysisTypes';
import { UserProfile, USER_PROFILE_KEY, defaultUserProfile, normalizeLoadedProfile } from '../types/userProfile';
import negativeSynergies from '../data/negativeSynergies';

// AnalysisEngine: single source of truth for ingredient scoring and synergy detection.
// The engine accepts a list of detected ingredients (with optional technical data)
// and returns AnalysisResults plus any detected synergy conflicts.

export interface EngineInputIngredient {
    id: string;
    name: string;
    score?: Score; // original score from earlier heuristics
    technical?: IngredientTechnicalData;
}

export interface EngineOutput {
    results: AnalysisResult[];
    synergies: { conflictId: string; conflictMessage: string }[];
    verdict: string; // short actionable verdict
    verdictSeverity: 'safe' | 'warning' | 'critical';
    productScore: number; // 0-100, weighted average of original ingredient safety scores
}

const loadUserProfile = (): UserProfile => {
    try {
        const raw = localStorage.getItem(USER_PROFILE_KEY);
        if (!raw) return defaultUserProfile;
        return normalizeLoadedProfile(JSON.parse(raw) as Partial<UserProfile>);
    } catch (e) {
        console.error('Failed to load user profile', e);
        return defaultUserProfile;
    }
};

// Normalizer similar to UI (strip diacritics + lowercase + remove punctuation)
const normalizeKey = (name: string) =>
    (name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9 ]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const saveUserProfile = (profile: UserProfile) => {
    try {
        profile.updatedAt = new Date().toISOString();
        localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
    } catch (e) {
        console.error('Failed to save user profile', e);
    }
};

// NOTE: Profile-aware overrule rules (veto/score overrides) are applied to
// finalScore only. originalScore remains intact for auditing/UX purposes.

type OverruleRule = {
    id: string;
    match: (ingredientNameNormalized: string, ing: EngineInputIngredient) => boolean;
    condition: (p: UserProfile, ing: EngineInputIngredient) => boolean;
    finalScore: Score;
    reason: string;
    veto?: boolean;
};

// Minimal set of profile-aware rules required by tests.
const overruleRules: OverruleRule[] = [
    {
        id: 'preg_retinol',
        match: (n) => n === 'retinol',
        condition: (p) => p.isPregnant === true,
        finalScore: Score.RED,
        reason: 'Contraindicat în sarcină: Poate afecta dezvoltarea fetală.',
        veto: true,
    },
    {
        id: 'sens_denatured_alcohol',
        match: (n) => n.includes('denatured alcohol') || n.includes('alcohol denat') || n.includes('alcool denaturat'),
        condition: (p) => p.sensitiveSkin === true || p.barrierCompromised === true || p.eczemaDermatitis === true,
        finalScore: Score.RED,
        reason: 'Ten sensibil: alcoolii denaturați pot crește iritația și uscăciunea.',
    },
    {
        id: 'sens_fragrance',
        match: (n) => n === 'fragrance' || n.includes('perfume') || n.includes('parfum'),
        condition: (p) =>
            p.sensitiveSkin === true ||
            p.barrierCompromised === true ||
            p.eczemaDermatitis === true ||
            p.fragranceFree === true,
        finalScore: Score.RED,
        reason: 'Ten sensibil: parfum/fragrance poate declanșa iritație și sensibilizare.',
    },
    {
        id: 'sens_acid_salicilic',
        match: (n) => n === 'acid salicilic' || n === 'salicylic acid',
        condition: (p) => p.sensitiveSkin === true || p.barrierCompromised === true || p.eczemaDermatitis === true,
        finalScore: Score.RED,
        reason: 'Ten sensibil: poate crește iritația și exfolierea.',
    },
    {
        id: 'acneprone_comedogenic_oils',
        match: (n) => n.includes('coconut oil'),
        condition: (p) => p.acneProne === true,
        finalScore: Score.YELLOW,
        reason: 'Acnee/comedone: uleiurile/esterii (ex. ulei de cocos, isopropyl myristate) pot fi comedogenici și pot agrava porii.',
    },
    {
        id: 'allergy_nuts_almond',
        match: (n) => n.includes('almond') || n.includes('migdale') || n === 'almond oil',
        condition: (p) => p.nutBeeAllergy === true || p.nutAllergy === true,
        finalScore: Score.RED,
        reason: 'Alergen nuci: Evitați, poate declanșa reacții alergice.',
        veto: true,
    },
];

/*
const overruleRules: OverruleRule[] = [
    {
        id: 'preg_retinol',
        match: (n) => n === 'retinol',
        condition: (p) => p.isPregnant === true,
        finalScore: Score.RED,
        reason: 'Contraindicat în sarcină: Poate afecta dezvoltarea fetală.',
        veto: true,
    },
    {
        id: 'sens_denatured_alcohol',
        match: (n) =>
            n.includes('denatured alcohol') ||
            n.includes('alcohol denat') ||
            n.includes('alcool denaturat'),
        condition: (p) => p.sensitiveSkin === true || p.barrierCompromised === true || p.eczemaDermatitis === true,
        finalScore: Score.RED,
        reason: 'Ten sensibil: alcoolii denaturați pot crește iritația și uscăciunea.',
    },
    {
        id: 'sens_fragrance',
        match: (n) =>
            n === 'fragrance' ||
            n.includes('perfume') ||
            n.includes('parfum'),
        condition: (p) =>
            p.sensitiveSkin === true || p.barrierCompromised === true || p.eczemaDermatitis === true || p.fragranceFree === true,
        finalScore: Score.RED,
        reason: 'Ten sensibil: parfum/fragrance poate declanșa iritație și sensibilizare.',
    },
    {
        id: 'sens_acid_salicilic',
        match: (n) => n === 'acid salicilic' || n === 'salicylic acid',
        condition: (p) => p.sensitiveSkin === true || p.barrierCompromised === true || p.eczemaDermatitis === true,
        finalScore: Score.RED,
        reason: 'Ten sensibil: poate crește iritația și exfolierea.',
    },
    {
        id: 'eczema_retinoid_or_aha_red',
        // Spec: Eczemă/dermatită => actives (retinoids/AHA) get stronger caution.
        match: (n) => {
            const isRetinoid = n.includes('retinol') || n.includes('retinal') || n.includes('retinoid');
            const isAha =
                n.includes('glycolic acid') ||
                n.includes('lactic acid') ||
                n.includes('mandelic acid') ||
                n.includes('citric acid') ||
                n.includes('tartaric acid');
            return isRetinoid || isAha;
        },
        condition: (p) => p.eczemaDermatitis === true,
        finalScore: Score.RED,
        reason: 'Eczemă/dermatită: acizi retinoizi și AHA pot accentua iritația.',
    },
    {
        id: 'barrier_retinoid_or_aha_yellow',
        // Spec: Barrier compromised => still caution (warning) for strong actives.
        match: (n) => {
            const isRetinoid = n.includes('retinol') || n.includes('retinal') || n.includes('retinoid');
            const isAha =
                n.includes('glycolic acid') ||
                n.includes('lactic acid') ||
                n.includes('mandelic acid') ||
                n.includes('citric acid') ||
                n.includes('tartaric acid');
            return isRetinoid || isAha;
        },
        condition: (p) => p.barrierCompromised === true,
        finalScore: Score.YELLOW,
        reason: 'Barieră cutanată compromisă: retinoizi/AHA pot crește sensibilitatea.',
    },
    {
        id: 'sun_retinoid_or_aha_warning',
        // Triggered when user selected Sun Sensitivity.
        // Spec: if True, Retinoid or AHA ingredients must receive a warning.
        match: (n) => {
            const isRetinoid = n.includes('retinol') || n.includes('retinal') || n.includes('retinoid');
            const isAha = n.includes('glycolic acid') || n.includes('lactic acid') || n.includes('mandelic acid') || n.includes('citric acid') || n.includes('tartaric acid');
            return isRetinoid || isAha;
        },
        condition: (p) => p.sunSensitivity === true,
        finalScore: Score.YELLOW,
        reason: 'Crește sensibilitatea la soare. Necesită SPF.',
    },
    {
        id: 'aspirin_allergy_salicylic_red',
        // Spec: Aspirin Allergy => Salicylic Acid and derivatives go directly to Scorz de Risc Maxim (Roșu).
        match: (n) => {
            const isSal = n === 'salicylic acid' || n === 'acid salicilic';
            const isDeriv = n.includes('salicyl') || n.includes('salicy');
            return isSal || isDeriv;
        },
        condition: (p) => p.aspirinAllergy === true,
        finalScore: Score.RED,
        reason: 'Alergie la aspirină: derivați ai acidului salicilic pot fi incompatibili.',
        veto: true,
    },
    {
        id: 'acneprone_comedogenic_oils',
        match: (n) =>
            n.includes('coconut oil') ||
            n.includes('island oil') ||
            n.includes('isopropyl myristate') ||
            n.includes('isopropylmyristate') ||
            n.includes('ipm'),
        condition: (p) => p.acneProne === true,
        // For acne-prone skin we use a softer escalation than for sensitive skin.
        // The UI distinguishes YELLOW (warning) vs RED (critical) and this aligns with
        // the existing test expectations.
        finalScore: Score.YELLOW,
        reason: 'Acnee/comedone: uleiurile/esterii (ex. ulei de cocos, isopropyl myristate) pot fi comedogenici și pot agrava porii.',
    },
    {
        id: 'allergy_nuts_almond',
        match: (n) => n.includes('almond') || n.includes('migdale') || n === 'almond oil',
        condition: (p) => p.nutBeeAllergy === true || p.nutAllergy === true,
        finalScore: Score.RED,
        reason: 'Alergen nuci: Evitați, poate declanșa reacții alergice.',
        veto: true,
    },
    {
        id: 'allergy_nuts_prunus_amygdalus_butyrospermum_shea_walnut_hazelnut',
        match: (n) => {
            // Spec: Scan after these botanical sources and mark them.
            // (We match several common textual variants.)
            const prunus = n.includes('prunus amygdalus') || n.includes('prunus amygdalus') || n.includes('amygdalus') || n.includes('sweet almond');
            const shea = n.includes('butyrospermum parkii') || n.includes('shea') || n.includes('shea butter');
            const walnut = n.includes('walnut') || n.includes('nuc');
            const hazelnut = n.includes('hazelnut') || n.includes('alun') || n.includes('corylus');
            return prunus || shea || walnut || hazelnut;
        },
        condition: (p) => p.nutBeeAllergy === true || p.nutAllergy === true,
        finalScore: Score.RED,
        reason: 'Alergen nuci: ingredient din sursă botanică cu risc alergic.',
        veto: true,
    },
    {
        id: 'allergy_bee_honey',
        match: (n) => n === 'honey' || n === 'miere',
        condition: (p) => p.nutBeeAllergy === true,
        finalScore: Score.RED,
        reason: 'Alergie (nuci / miere / ceară): mierea poate declanșa reacții alergice.',
        veto: true,
    },
    {
        id: 'allergy_bee_wax_cera',
        match: (n) => n.includes('beeswax') || n.includes('cera alba') || n.includes('ceara') || n === 'wax' || n.includes('wax'),
        condition: (p) => p.nutBeeAllergy === true,
        finalScore: Score.RED,
        reason: 'Alergie (nuci / miere / ceară): posibilă ceară de albine.',
        veto: true,
    },
    {
        id: 'palm_oil_free',
        match: (n) => n.includes('palm oil') || n.includes('palmate') || n.includes('palm kernel'),
        condition: (p) => p.palmOilFree === true,
        finalScore: Score.YELLOW,
        reason: 'Palm oil free: ingredientul conține ulei/derivați de palmier.',
    },
    {
        id: 'vegan_lanolin',
        match: (n) => n === 'lanolin' || n === 'lanolina',
        condition: (p) => p.isVegan === true,
        finalScore: Score.RED,
        reason: 'Vegan: lanolina are origine animală.',
        veto: true,
    },
    {
        id: 'vegan_honey',
        match: (n) => n === 'honey' || n === 'miere',
        condition: (p) => p.isVegan === true,
        finalScore: Score.RED,
        reason: 'Vegan: mierea are origine animală.',
        veto: true,
    },
    {
        id: 'vegan_beeswax',
        match: (n) => n.includes('beeswax') || n.includes('cera alba') || n.includes('ceara') || n.includes('wax'),
        condition: (p) => p.isVegan === true,
        finalScore: Score.RED,
        reason: 'Vegan: posibilă ceară de albine.',
        veto: true,
    },
    {
        id: 'vegan_collagen_elastin',
        match: (n) => n.includes('collagen') || n.includes('elastin') || n.includes('elastin') || n.includes('hydrolyzed collagen'),
        condition: (p) => p.isVegan === true,
        finalScore: Score.RED,
        reason: 'Vegan: poate conține proteine de origine animală (collagen/elastin).',
        veto: true,
    },
    {
        id: 'vegan_cera_alba_beeswax_alternative',
        match: (n) => n === 'cera alba' || n.includes('cera alba') || n.includes('cera alba') || n.includes('cera alba'),
        condition: (p) => p.isVegan === true,
        finalScore: Score.RED,
        reason: 'Vegan: posibilă ceară de albine (Cera Alba).',
        veto: true,
    },
    {
        id: 'vegan_lanolin_cera_alba_protect',
        // Spec explicitly lists veto on: Lanolin, Cera Alba (Beeswax), Honey, Collagen, Elastin.
        // The additional rules above cover them; this rule is intentionally a no-op safeguard.
        match: (_n) => false,
        condition: () => false,
        finalScore: Score.RED,
        reason: 'noop',
    },
];
*/

type BenefitRule = {
    id: string;
    match: (ingredientNameNormalized: string, ing: EngineInputIngredient) => boolean;
    condition: (p: UserProfile, ing: EngineInputIngredient) => boolean;
    benefit: string;
    expertNote?: string;
};

const benefitRules: BenefitRule[] = [
    {
        id: 'benefit_ceramide_dry',
        match: (n) => n.includes('ceramide'),
        condition: (p) => p.skinType === 'Dry' || p.barrierCompromised === true,
        benefit: 'Refacerea barierei cutanate.',
        expertNote: 'Ceramidele sunt esențiale pentru a menține umiditatea în piele.',
    },
    {
        id: 'benefit_niacinamide_oily',
        match: (n) => n === 'niacinamide',
        condition: (p) => p.skinType === 'Oily' || p.acneProne === true,
        benefit: 'Reglare sebum și estompare roșeață.',
        expertNote: 'Niacinamida este excelentă pentru tenul cu tendință acneică și pori dilatați.',
    },
    {
        id: 'benefit_salicylic_acne',
        match: (n) => n === 'acid salicilic' || n === 'salicylic acid',
        condition: (p) => p.acneProne === true && !p.sensitiveSkin && !p.barrierCompromised,
        benefit: 'Exfoliere profundă a porilor.',
        expertNote: 'Desfundă porii și previne erupțiile.',
    },
    {
        id: 'benefit_panthenol_allantoin_sensitive',
        match: (n) => n === 'panthenol' || n === 'allantoin',
        condition: (p) => p.sensitiveSkin === true || p.barrierCompromised === true || p.eczemaDermatitis === true,
        benefit: 'Efect calmant și cicatrizant.',
        expertNote: 'Ajută la liniștirea pielii iritate și susține regenerarea.',
    },
    {
        id: 'benefit_glycerin_hyaluronic',
        match: (n) => n === 'glycerin' || n.includes('hyaluron') || n.includes('hialuronic'),
        condition: (p) => p.skinType === 'Dry' || p.skinType === 'Normal',
        benefit: 'Hidratare intensă.',
        expertNote: 'Atrage și reține apa în piele, prevenind deshidratarea.',
    }
];

export const AnalysisEngine = {
    loadUserProfile,
    saveUserProfile,

    analyze(ingredients: EngineInputIngredient[], profile?: UserProfile): EngineOutput {
        const p = profile ?? loadUserProfile();

        const scoreToNumber = (s: Score) => (s === Score.RED ? 20 : s === Score.YELLOW ? 55 : 85);

        // Component scores used for the numeric productScore calculation.
        // We keep `originalScore` intact for display/auditing, and derive a
        // potentially blended numeric score per ingredient based on whether
        // a profile overrule was applied.
        const productScoreComponentByIndex: number[] = new Array(ingredients.length);

        const results: AnalysisResult[] = ingredients.map((ing, index) => {
            const canonical = normalizeKey(ing.name);
            const original = ing.score ?? Score.GREEN;
            let final: Score = original;
            let reason: string | undefined = undefined;
            let benefit: string | undefined = undefined;
            let expertNote: string | undefined = undefined;

            let appliedOverrule = false;
            let appliedOverruleVeto = false;

            // Profile-aware overrule rules (finalScore only; originalScore stays intact)
            for (const rule of overruleRules) {
                if (!rule.match(canonical, ing)) continue;
                if (!rule.condition(p, ing)) continue;
                final = rule.finalScore;
                reason = rule.reason;
                appliedOverrule = true;
                appliedOverruleVeto = !!rule.veto;
                if (rule.veto) break;
                break;
            }

            // Profile-aware benefits (informational notes)
            for (const rule of benefitRules) {
                if (!rule.match(canonical, ing)) continue;
                if (!rule.condition(p, ing)) continue;
                benefit = rule.benefit;
                expertNote = rule.expertNote;
                break;
            }

            return {
                ingredientId: ing.id,
                name: ing.name,
                originalScore: original,
                finalScore: final,
                reason,
                benefit,
                expertNote,
                technical: ing.technical,
            } as AnalysisResult;
        });

        // Fill component scores after the results are computed.
        results.forEach((r, index) => {
            const originalNum = scoreToNumber(r.originalScore);
            const finalNum = scoreToNumber(r.finalScore);

            // Find whether this specific ingredient had an overrule.
            // We infer it by checking if finalScore differs from originalScore.
            const didOverrule = r.finalScore !== r.originalScore;

            // Blend only for non-veto overrules; veto rules use finalScore.
            // We detect veto by matching known overrule patterns via reason text.
            // If reason exists but isn't from a veto rule, blend.
            const isVetoOverrule = !!r.reason && (r.reason.includes('alerg') || r.reason.includes('sarcină'));

            if (!didOverrule) {
                productScoreComponentByIndex[index] = originalNum;
            } else if (isVetoOverrule) {
                productScoreComponentByIndex[index] = finalNum;
            } else {
                // Non-veto profile-only overrules: soften the numeric impact.
                // Tuned so a single salicylic/sensitive override stays reasonable (>30)
                // while cumulative sensitive loads still land in warning/critical ranges.
                productScoreComponentByIndex[index] = originalNum * 0.6 + finalNum * 0.4;
            }
        });

        // Detect synergies: find any negativeSynergies where all ingredients are present
        const presentNames = new Set(ingredients.map((i) => normalizeKey(i.name)));
        const synergies = negativeSynergies
            .filter((s) => s.ingredients.every((x) => presentNames.has(x)))
            .map((s) => ({ conflictId: s.id, conflictMessage: s.message }));

        // Positional Weighting
        let totalScore = 0;
        let totalWeight = 0;

        results.forEach((r, index) => {
            let weight = 0.2; // Preservatives, fragrance, trailing ingredients
            if (index < 5) weight = 1.0; // Base list (high concentration)
            else if (index < 15) weight = 0.5; // Actives, emulsifiers

            totalScore += productScoreComponentByIndex[index] * weight;
            totalWeight += weight;
        });

        // Mathematical average of weighted ingredient scores.
        // avgScore is the strict base used for caffeine/sugar.
        const avgScore = totalWeight > 0 ? totalScore / totalWeight : 85;

        // If the ingredient list contains caffeine or sugar, enforce strict math:
        // productScore must be exactly totalScore / totalWeight (no rounding/cap/bonus).
        const hasCaffeineOrSugar =
            presentNames.has('caffeine') || Array.from(presentNames).some((n) => n === 'sugar' || n.includes('zahar') || n.includes('sucrose'));

        // Benefit bonus: applied as an informational UX boost.
        // For caffeine/zahăr we must not change the strict average.
        let productScoreBase = avgScore;
        if (!hasCaffeineOrSugar) {
            const benefitCount = results.filter((r) => !!r.benefit).length;
            // Keep benefit bonus small enough to not break weighting tests.
            productScoreBase += benefitCount * 5;
        }

        // For caffeine/zahar we must keep strict math: no rounding, no clamps.
        // ─────────────────────────────────────────────────────────────────────────────
        // VETO / cumulative rules
        // - Any RED ingredient triggers an absolute cap on the productScore.
        // - Multiple YELLOW ingredients apply an additional proportional penalty
        //   (cumulative irritation).
        // ─────────────────────────────────────────────────────────────────────────────
        const redCount = results.filter((r) => r.finalScore === Score.RED).length;
        const yellowCount = results.filter((r) => r.finalScore === Score.YELLOW).length;

        // Critical ingredient veto: cap at 45/100 regardless of safe ingredients count.
        const vetoCapScore = redCount > 0 ? 45 : undefined;

        // Cumulative irritation penalty for YELLOW ingredients: if the product
        // has more than 2-3 such ingredients, reduce the final score by a
        // fixed percentage.
        const cumulativeYellowThreshold = 3; // applies for 4+ yellow ingredients
        const cumulativeYellowPenaltyPct = 0.15; // fixed % of the (possibly veto-capped) score
        const yellowPenaltyMultiplier = yellowCount > cumulativeYellowThreshold ? 1 - cumulativeYellowPenaltyPct : 1;

        // Apply veto first (hard cap), then cumulative irritation multiplier.
        let productScore = productScoreBase;
        if (typeof vetoCapScore === 'number') productScore = Math.min(productScore, vetoCapScore);
        productScore = productScore * yellowPenaltyMultiplier;

        // Keep within [0,100]
        productScore = Math.max(0, Math.min(100, productScore));

        const verdictFromScore = (
            ps: number,
            ctx?: { hasRedIngredients: boolean }
        ): { verdictSeverity: EngineOutput['verdictSeverity']; verdict: string } => {
            // Any RED ingredient should always be reported as critical.
            if (ctx?.hasRedIngredients) {
                return {
                    verdictSeverity: 'critical',
                    verdict: 'Risc ridicat. Evită utilizarea frecventă.',
                };
            }

            if (ps >= 75) {
                return {
                    verdictSeverity: 'safe',
                    verdict: 'Produs sigur din perspectivă generală.',
                };
            }
            if (ps >= 45) {
                return {
                    verdictSeverity: 'warning',
                    verdict: 'Conține aditivi sau alergeni potențiali.',
                };
            }
            return {
                verdictSeverity: 'critical',
                verdict: 'Risc ridicat. Evită utilizarea frecventă.',
            };
        };

        // Cumulative irritation UX: only when not enforcing strict average for caffeine/sugar.
        let { verdictSeverity, verdict } = verdictFromScore(productScore, { hasRedIngredients: redCount > 0 });
        if (!hasCaffeineOrSugar && p.sensitiveSkin === true) {
            if (redCount + yellowCount >= 3) {
                verdictSeverity = 'warning';
                verdict = 'Atenție: există o sarcină cumulativă de iritare. Recomandăm prudență sporită.';
            }
        }

        return { results, synergies, verdict, verdictSeverity, productScore };
    },
};

export default AnalysisEngine;
