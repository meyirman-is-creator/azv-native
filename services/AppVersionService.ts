import { Platform } from "react-native";
import { ApiService } from "./ApiService";
import { WebViewService } from "./WebViewService";
import { getAppVersion } from "../utils/deviceInfo";
import { isVersionLessThan } from "../utils/versionCompare";
import { AppConstants } from "../constants/AppConstants";

export interface AppVersionInfo {
  android_version: string | null;
  ios_version: string | null;
  ios_link: string | null;
  android_link: string | null;
}

export interface VersionCheckResult {
  needsUpdate: boolean;
  updateLink: string | null;
  currentVersion: string;
  requiredVersion: string | null;
}

/**
 * Service for checking app version and forcing updates
 */
export class AppVersionService {
  private static instance: AppVersionService;

  private constructor() {
    // Private constructor for singleton
  }

  public static getInstance(): AppVersionService {
    if (!AppVersionService.instance) {
      AppVersionService.instance = new AppVersionService();
    }
    return AppVersionService.instance;
  }

  /**
   * Check if app version needs update
   */
  public async checkVersion(): Promise<VersionCheckResult> {
    try {
      console.log("📱 [APP_VERSION] Checking app version...");

      const currentVersion = getAppVersion();
      const platform = Platform.OS; // 'ios' or 'android'

      console.log("📱 [APP_VERSION] Current version:", currentVersion, "Platform:", platform);

      // Endpoint /app-versions/ не требует авторизации, делаем запрос без токена
      const apiService = ApiService.getInstance();
      const response = await apiService.getWithoutAuth<AppVersionInfo>("/app-versions/");

      if (!response.success || !response.data) {
        console.log("📱 [APP_VERSION] Failed to get version info from backend");
        return {
          needsUpdate: false,
          updateLink: null,
          currentVersion,
          requiredVersion: null,
        };
      }

      const versionInfo = response.data;
      const requiredVersion = platform === "ios" ? versionInfo.ios_version : versionInfo.android_version;
      const updateLink = platform === "ios" ? versionInfo.ios_link : versionInfo.android_link;

      console.log("📱 [APP_VERSION] Required version:", requiredVersion);
      console.log("📱 [APP_VERSION] Update link:", updateLink);

      if (!requiredVersion) {
        console.log("📱 [APP_VERSION] No required version specified for platform");
        return {
          needsUpdate: false,
          updateLink: null,
          currentVersion,
          requiredVersion: null,
        };
      }

      // Compare versions
      const needsUpdate = isVersionLessThan(currentVersion, requiredVersion);

      console.log("📱 [APP_VERSION] Needs update:", needsUpdate);

      return {
        needsUpdate,
        updateLink: updateLink || null,
        currentVersion,
        requiredVersion,
      };
    } catch (error) {
      console.error("❌ [APP_VERSION] Error checking version:", error);
      return {
        needsUpdate: false,
        updateLink: null,
        currentVersion: getAppVersion(),
        requiredVersion: null,
      };
    }
  }
}

