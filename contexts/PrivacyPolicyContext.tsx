import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";

interface PrivacyPolicyContextType {
  isPrivacyPolicyVisible: boolean;
  language: "ru" | "en" | "kz";
  showPrivacyPolicy: (language?: "ru" | "en" | "kz") => void;
  hidePrivacyPolicy: () => void;
}

const PrivacyPolicyContext = createContext<PrivacyPolicyContextType | undefined>(undefined);

interface PrivacyPolicyProviderProps {
  children: ReactNode;
}

export const PrivacyPolicyProvider: React.FC<PrivacyPolicyProviderProps> = ({ children }) => {
  const [isPrivacyPolicyVisible, setIsPrivacyPolicyVisible] = useState(false);
  const [language, setLanguage] = useState<"ru" | "en" | "kz">("ru");

  const showPrivacyPolicy = useCallback((lang: "ru" | "en" | "kz" = "ru") => {
    setLanguage(lang);
    setIsPrivacyPolicyVisible(true);
  }, []);

  const hidePrivacyPolicy = useCallback(() => {
    setIsPrivacyPolicyVisible(false);
  }, []);

  const value: PrivacyPolicyContextType = {
    isPrivacyPolicyVisible,
    language,
    showPrivacyPolicy,
    hidePrivacyPolicy,
  };

  return (
    <PrivacyPolicyContext.Provider value={value}>
      {children}
    </PrivacyPolicyContext.Provider>
  );
};

export const usePrivacyPolicy = (): PrivacyPolicyContextType => {
  const context = useContext(PrivacyPolicyContext);
  if (!context) {
    throw new Error("usePrivacyPolicy must be used within a PrivacyPolicyProvider");
  }
  return context;
};
