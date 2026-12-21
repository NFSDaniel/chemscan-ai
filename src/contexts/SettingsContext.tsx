import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

import type { UserProfile } from "@/types/userProfile";
import { USER_PROFILE_KEY, defaultUserProfile, normalizeLoadedProfile } from "@/types/userProfile";

interface SettingsContextType {
  expertMode: boolean;
  toggleExpertMode: () => void;

  // Expert-profile settings (used across the app for profile-aware scoring)
  profile: UserProfile;
  setProfile: React.Dispatch<React.SetStateAction<Partial<UserProfile>>>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [expertMode, setExpertMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("expertMode");
    return saved === "true";
  });

  const [profile, setProfileState] = useState<UserProfile>(() => {
    try {
      const raw = localStorage.getItem(USER_PROFILE_KEY);
      if (!raw) return defaultUserProfile;
      return normalizeLoadedProfile(JSON.parse(raw));
    } catch {
      return defaultUserProfile;
    }
  });

  useEffect(() => {
    localStorage.setItem("expertMode", expertMode.toString());
    if (expertMode) {
      document.documentElement.classList.add("expert-mode");
    } else {
      document.documentElement.classList.remove("expert-mode");
    }
  }, [expertMode]);

  const toggleExpertMode = () => setExpertMode((prev) => !prev);

  // Persist profile changes
  useEffect(() => {
    try {
      localStorage.setItem(USER_PROFILE_KEY, JSON.stringify({ ...profile, updatedAt: new Date().toISOString() }));
    } catch {
      // ignore persistence errors
    }
  }, [profile]);

  const setProfile: SettingsContextType["setProfile"] = (update) => {
    setProfileState((prev) => {
      const patch = typeof update === "function" ? (update as any)(prev) : update;
      return normalizeLoadedProfile({ ...prev, ...patch });
    });
  };

  const value = useMemo<SettingsContextType>(
    () => ({
      expertMode,
      toggleExpertMode,
      profile,
      setProfile,
    }),
    [expertMode, profile]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};
