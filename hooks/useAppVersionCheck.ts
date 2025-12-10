import { useState, useEffect, useRef } from "react";
import { AppVersionService, VersionCheckResult } from "../services/AppVersionService";
import { getAppVersion } from "../utils/deviceInfo";
import { WebViewService } from "../services/WebViewService";

export function useAppVersionCheck() {
  const [versionCheckResult, setVersionCheckResult] = useState<VersionCheckResult | null>(null);
  const [isChecking, setIsChecking] = useState(true);
  const hasCheckedRef = useRef(false);

  const checkVersion = async () => {
    try {
      setIsChecking(true);
      console.log("📱 [APP_VERSION_CHECK] Starting version check...");

      const appVersionService = AppVersionService.getInstance();
      const result = await appVersionService.checkVersion();

      console.log("📱 [APP_VERSION_CHECK] Version check result:", result);
      setVersionCheckResult(result);
    } catch (error) {
      console.error("❌ [APP_VERSION_CHECK] Error checking version:", error);
      // В случае ошибки не блокируем приложение
      setVersionCheckResult({
        needsUpdate: false,
        updateLink: null,
        currentVersion: getAppVersion(),
        requiredVersion: null,
      });
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    // Проверяем версию при монтировании компонента
    if (!hasCheckedRef.current) {
      hasCheckedRef.current = true;
      checkVersion();
    }
  }, []);

  // Повторная проверка версии после получения access token
  useEffect(() => {
    // Проверяем каждые 2 секунды, есть ли access token
    const interval = setInterval(async () => {
      const webViewService = WebViewService.getInstance();
      const accessToken = await webViewService.getAccessToken();
      
      if (accessToken && !versionCheckResult?.needsUpdate) {
        console.log("📱 [APP_VERSION_CHECK] Access token available, re-checking version...");
        clearInterval(interval);
        await checkVersion();
      }
    }, 2000);

    // Очищаем интервал через 30 секунд, чтобы не проверять бесконечно
    const timeout = setTimeout(() => {
      clearInterval(interval);
    }, 30000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [versionCheckResult?.needsUpdate]);

  return {
    versionCheckResult,
    isChecking,
    needsUpdate: versionCheckResult?.needsUpdate || false,
    updateLink: versionCheckResult?.updateLink || null,
    currentVersion: versionCheckResult?.currentVersion || getAppVersion(),
    requiredVersion: versionCheckResult?.requiredVersion || null,
  };
}

