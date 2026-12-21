// User profile types and localStorage key for ChemScan safety engine
export interface UserProfile {
    // Ten
    skinType: 'Oily' | 'Dry' | 'Combination' | 'Normal';
    acneProne: boolean;
    barrierCompromised: boolean;

    // Sensibilități
    sensitiveSkin: boolean;
    sunSensitivity: boolean;
    eczemaDermatitis: boolean;

    // Medical (Veto)
    isPregnant: boolean;
    aspirinAllergy: boolean;
    // Covers nuts, honey and wax (ceră) in one flag (expert profile)
    nutBeeAllergy: boolean;

    // Legacy flags (kept for backwards compatibility)
    /** @deprecated Use `nutBeeAllergy` */
    nutAllergy: boolean;

    // Lifestyle
    isVegan: boolean;
    palmOilFree: boolean;

    // Legacy non-expert flag (kept for backwards compatibility)
    /** @deprecated Not part of the expert-profile structure */
    fragranceFree: boolean;

    // extensible flags for future preferences
    otherFlags?: Record<string, boolean>;

    // ISO timestamp of last update
    updatedAt?: string;
}

export const USER_PROFILE_KEY = 'chemscan_user_profile_v1';

export const defaultUserProfile: UserProfile = {
    skinType: 'Normal',
    acneProne: false,

    barrierCompromised: false,

    sensitiveSkin: false,
    sunSensitivity: false,

    eczemaDermatitis: false,

    isPregnant: false,
    aspirinAllergy: false,

    nutBeeAllergy: false,

    // legacy
    nutAllergy: false,

    // lifestyle
    palmOilFree: false,

    // legacy
    fragranceFree: false,

    isVegan: false,

    updatedAt: new Date().toISOString(),
};

// Backwards-compatibility for older persisted profiles
export function normalizeLoadedProfile(p: Partial<UserProfile> | null | undefined): UserProfile {
    const base = { ...defaultUserProfile };
    const raw = p ?? {};

    return {
        ...base,
        // new keys (safe spread)
        ...raw,
        // old keys -> new keys
        isPregnant: (raw as any).isPregnant ?? (raw as any).pregnancy ?? base.isPregnant,
        isVegan: (raw as any).isVegan ?? (raw as any).vegan ?? base.isVegan,
        // new keys added later:
        sunSensitivity: (raw as any).sunSensitivity ?? base.sunSensitivity,
        aspirinAllergy:
            (raw as any).aspirinAllergy ?? (raw as any).aspirin_allergy ?? base.aspirinAllergy,

        // Expert-profile additions
        barrierCompromised: (raw as any).barrierCompromised ?? (raw as any).barrier_compromised ?? base.barrierCompromised,
        eczemaDermatitis: (raw as any).eczemaDermatitis ?? (raw as any).eczema_dermatitis ?? (raw as any).eczema ?? base.eczemaDermatitis,
        nutBeeAllergy:
            (raw as any).nutBeeAllergy ?? (raw as any).nut_bee_allergy ?? (raw as any).nut_bee ?? base.nutBeeAllergy,
        palmOilFree:
            (raw as any).palmOilFree ?? (raw as any).palm_oil_free ?? (raw as any).palmOil ?? base.palmOilFree,

        // Legacy flags
        fragranceFree: (raw as any).fragranceFree ?? (raw as any).noFragrance ?? base.fragranceFree,
        nutAllergy: (raw as any).nutAllergy ?? (raw as any).nut_allergy ?? base.nutAllergy,
    };
}
