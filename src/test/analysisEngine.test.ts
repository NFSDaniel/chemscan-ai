import { describe, it, expect, beforeEach } from "vitest";

import { AnalysisEngine } from "@/services/AnalysisEngine";
import { Score } from "@/types/analysisTypes";
import { defaultUserProfile, USER_PROFILE_KEY } from "@/types/userProfile";

const setProfile = (patch: Partial<typeof defaultUserProfile>) => {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify({ ...defaultUserProfile, ...patch }));
};

describe("AnalysisEngine - Overrule & Synergy detection", () => {
    beforeEach(() => {
        localStorage.clear();
        setProfile({
            sensitiveSkin: false,
            sunSensitivity: false,
            isPregnant: false,
            aspirinAllergy: false,
            isVegan: false,
            nutAllergy: false,
            acneProne: false,
            fragranceFree: false,
        });
    });

    it("overrules Retinol to RED when pregnancy is enabled", () => {
        setProfile({ isPregnant: true });

        const out = AnalysisEngine.analyze([
            { id: "ret1", name: "Retinol", score: Score.GREEN },
        ]);

        expect(out.results[0].finalScore).toBe(Score.RED);
        expect(out.results[0].reason).toContain(
            "Contraindicat în sarcină: Poate afecta dezvoltarea fetală."
        );
        // A pregnancy contraindication is treated as a critical (veto) finding.
        expect(out.verdictSeverity).toBe("critical");
        expect(out.verdict).toContain("Risc ridicat");
        // Veto rules strongly penalize the product score.
        expect(out.productScore).toBeLessThanOrEqual(30);
    });

    it("overrules Salicylic Acid to RED when Ten Sensibil is enabled", () => {
        setProfile({ sensitiveSkin: true });

        const out = AnalysisEngine.analyze([
            { id: "sal1", name: "Salicylic Acid", score: Score.GREEN },
        ]);

        expect(out.results[0].finalScore).toBe(Score.RED);
        expect(out.results[0].reason).toContain("Ten sensibil");
        // No veto for this profile-only alert.
        expect(out.productScore).toBeGreaterThan(30);
    });

    it("detects negative synergy: Retinol + Acid Salicilic", () => {
        setProfile({});

        const out = AnalysisEngine.analyze([
            { id: "r1", name: "Retinol", score: Score.GREEN },
            { id: "s1", name: "Acid Salicilic", score: Score.GREEN },
        ]);

        expect(out.synergies.some((s) => s.conflictId === "retinol_salicylic")).toBe(true);
    });

    it("overrules nut allergy when Almond is enabled", () => {
        setProfile({ nutAllergy: true });

        const out = AnalysisEngine.analyze([
            { id: "a1", name: "Almond Oil", score: Score.GREEN },
        ]);

        expect(out.results[0].finalScore).toBe(Score.RED);
        expect(out.results[0].reason).toContain("Alergen nuci");
        expect(out.productScore).toBeLessThanOrEqual(30);
    });

    it("marks comedogenic oils as YELLOW when acneProne is enabled", () => {
        setProfile({ acneProne: true });

        const out = AnalysisEngine.analyze([
            { id: "c1", name: "Coconut Oil", score: Score.GREEN },
        ]);

        expect(out.results[0].finalScore).toBe(Score.YELLOW);
        expect(out.results[0].reason).toContain("Acnee/comedone");
    });
    
    it("handles cumulative irritation load for sensitive skin", () => {
        setProfile({ sensitiveSkin: true });
        
        // 4 ingredients triggering YELLOW or RED
        const out = AnalysisEngine.analyze([
            { id: "i1", name: "Alcohol Denat", score: Score.GREEN }, // RED
            { id: "i2", name: "Fragrance", score: Score.GREEN }, // RED
            { id: "i3", name: "Salicylic Acid", score: Score.GREEN }, // RED
            { id: "i4", name: "Limonene", score: Score.YELLOW }, // Original yellow, counts towards total
        ]);
        
        expect(out.verdictSeverity).toBe('warning');
        expect(out.verdict).toContain("sarcină cumulativă de iritare");
        expect(out.productScore).toBeLessThanOrEqual(65);
    });
    
    it("assigns benefits based on profile (Ceramide for dry skin)", () => {
        setProfile({ skinType: 'Dry' });
        
        const out = AnalysisEngine.analyze([
            { id: "c1", name: "Ceramide NP", score: Score.GREEN },
        ]);
        
        expect(out.results[0].benefit).toContain("Refacerea barierei cutanate");
        expect(out.productScore).toBeGreaterThan(85); // should be boosted by benefit bonus
    });
    
    it("weighs initial ingredients more heavily than trailing ones", () => {
        setProfile({ });
        
        // NOTE: We use a YELLOW ingredient here (not RED) because any RED
        // ingredient triggers a global product-score cap (45), which would mask
        // the positional weighting we want to assert.
        // Product 1: Bad ingredient is first
        const out1 = AnalysisEngine.analyze([
            { id: "b1", name: "Sodium Lauryl Sulfate", score: Score.YELLOW }, // weight 1.0 -> 55 pts
            { id: "g1", name: "Aqua", score: Score.GREEN }, // weight 1.0 -> 85 pts
            { id: "g2", name: "Glycerin", score: Score.GREEN }, // weight 1.0 -> 85 pts
            { id: "g3", name: "Glycerin", score: Score.GREEN }, // weight 1.0 -> 85 pts
            { id: "g4", name: "Glycerin", score: Score.GREEN }, // weight 1.0 -> 85 pts
        ]);
        
        // Product 2: Bad ingredient is far back
        const out2 = AnalysisEngine.analyze([
            { id: "g1", name: "Aqua", score: Score.GREEN }, // weight 1.0
            { id: "g2", name: "Glycerin", score: Score.GREEN }, // weight 1.0
            { id: "g3", name: "Glycerin", score: Score.GREEN }, // weight 1.0
            { id: "g4", name: "Glycerin", score: Score.GREEN }, // weight 1.0
            { id: "g5", name: "Glycerin", score: Score.GREEN }, // weight 1.0
            { id: "g6", name: "Glycerin", score: Score.GREEN }, // weight 0.5
            { id: "b1", name: "Sodium Lauryl Sulfate", score: Score.YELLOW }, // weight 0.5
        ]);
        
        expect(out1.productScore).toBeLessThan(out2.productScore);
    });
});
