import React from "react";
import { PrivacyPolicyScreen } from "./PrivacyPolicyScreen";
import { usePrivacyPolicy } from "../contexts/PrivacyPolicyContext";

export const PrivacyPolicyWrapper: React.FC = () => {
  const { isPrivacyPolicyVisible, language, hidePrivacyPolicy } = usePrivacyPolicy();

  return (
    <PrivacyPolicyScreen
      isVisible={isPrivacyPolicyVisible}
      onClose={hidePrivacyPolicy}
      language={language}
    />
  );
};
