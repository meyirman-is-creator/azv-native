import { AppState, AppStateStatus } from "react-native";
import { WebViewService } from "./WebViewService";
import { ApiService } from "./ApiService";
import { getDeviceInfo } from "../utils/deviceInfo";

/**
 * Service for tracking car views and sending notifications when user exits the app
 */
export class CarViewTrackingService {
  private static instance: CarViewTrackingService;
  private appStateSubscription: any = null;
  private isTrackingEnabled: boolean = false;

  private constructor() {
    // Private constructor for singleton
  }

  public static getInstance(): CarViewTrackingService {
    if (!CarViewTrackingService.instance) {
      CarViewTrackingService.instance = new CarViewTrackingService();
    }
    return CarViewTrackingService.instance;
  }

  /**
   * Start tracking app state changes
   */
  public startTracking(): void {
    if (this.isTrackingEnabled) {
      console.log("📱 [CAR_VIEW_TRACKING] Already tracking, skipping");
      return;
    }

    console.log("📱 [CAR_VIEW_TRACKING] Starting app state tracking");
    this.isTrackingEnabled = true;

    this.appStateSubscription = AppState.addEventListener(
      "change",
      this.handleAppStateChange.bind(this)
    );
  }

  /**
   * Stop tracking app state changes
   */
  public stopTracking(): void {
    if (!this.isTrackingEnabled) {
      return;
    }

    console.log("📱 [CAR_VIEW_TRACKING] Stopping app state tracking");
    this.isTrackingEnabled = false;

    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
  }

  /**
   * Handle app state changes
   */
  private async handleAppStateChange(nextAppState: AppStateStatus): Promise<void> {
    console.log("📱 [CAR_VIEW_TRACKING] App state changed to:", nextAppState);

    // When app goes to background or inactive, track the car view and app exit
    if (nextAppState === "background" || nextAppState === "inactive") {
      // Отправляем запрос на app-exit endpoint
      await this.trackAppExit();
      
      // Также отслеживаем просмотр автомобиля, если есть last_car_id
      await this.trackCarViewOnExit();
    }
  }

  /**
   * Track car view when user exits the app
   */
  private async trackCarViewOnExit(): Promise<void> {
    try {
      console.log("📱 [CAR_VIEW_TRACKING] User exited app, checking for last_car_id");

      // Get last_car_id from WebView localStorage
      const lastCarId = await this.getLastCarIdFromWebView();
      
      if (!lastCarId) {
        console.log("📱 [CAR_VIEW_TRACKING] No last_car_id found, skipping");
        return;
      }

      console.log("📱 [CAR_VIEW_TRACKING] Found last_car_id:", lastCarId);

      // Get access token
      const webViewService = WebViewService.getInstance();
      const accessToken = await webViewService.getAccessToken();

      if (!accessToken) {
        console.log("📱 [CAR_VIEW_TRACKING] No access token found, skipping");
        return;
      }

      // Get user location
      const deviceInfo = await getDeviceInfo();
      const userLatitude = deviceInfo.last_lat;
      const userLongitude = deviceInfo.last_lng;

      console.log("📱 [CAR_VIEW_TRACKING] Sending track-view request", {
        carId: lastCarId,
        hasLocation: !!(userLatitude && userLongitude),
      });

      // Send track-view request
      const apiService = ApiService.getInstance();
      const result = await apiService.trackCarView(
        lastCarId,
        accessToken,
        userLatitude,
        userLongitude
      );

      if (result.success) {
        console.log("✅ [CAR_VIEW_TRACKING] Car view tracked successfully");
        
        // Очищаем last_car_id из localStorage после успешной отправки
        await this.clearLastCarIdFromWebView();
      } else {
        console.error("❌ [CAR_VIEW_TRACKING] Failed to track car view:", result.error);
      }
    } catch (error) {
      console.error("❌ [CAR_VIEW_TRACKING] Error tracking car view:", error);
    }
  }

  /**
   * Get last_car_id from WebView localStorage
   */
  private async getLastCarIdFromWebView(): Promise<string | null> {
    try {
      const webViewService = WebViewService.getInstance();
      return await webViewService.getLastCarId();
    } catch (error) {
      console.error("📱 [CAR_VIEW_TRACKING] Error getting last_car_id:", error);
      return null;
    }
  }

  /**
   * Clear last_car_id from WebView localStorage after successful tracking
   */
  private async clearLastCarIdFromWebView(): Promise<void> {
    try {
      const webViewService = WebViewService.getInstance();
      await webViewService.clearLastCarId();
    } catch (error) {
      console.error("📱 [CAR_VIEW_TRACKING] Error clearing last_car_id:", error);
    }
  }

  /**
   * Track app exit - send request to backend when user exits the app
   */
  private async trackAppExit(): Promise<void> {
    try {
      console.log("📱 [CAR_VIEW_TRACKING] User exited app, sending app-exit request");

      // Get access token
      const webViewService = WebViewService.getInstance();
      const accessToken = await webViewService.getAccessToken();

      if (!accessToken) {
        console.log("📱 [CAR_VIEW_TRACKING] No access token found for app-exit, skipping");
        return;
      }

      // Send app-exit request
      const apiService = ApiService.getInstance();
      const result = await apiService.trackAppExit(accessToken);

      if (result.success) {
        console.log("✅ [CAR_VIEW_TRACKING] App exit tracked successfully");
      } else {
        console.error("❌ [CAR_VIEW_TRACKING] Failed to track app exit:", result.error);
      }
    } catch (error) {
      console.error("❌ [CAR_VIEW_TRACKING] Error tracking app exit:", error);
    }
  }

  /**
   * Alternative method to get last_car_id using WebViewService message handling
   * This will be called from WebViewService when it receives the message
   */
  public handleLastCarIdMessage(lastCarId: string | null): void {
    console.log("📱 [CAR_VIEW_TRACKING] Received last_car_id from WebView:", lastCarId);
    // This can be used if we implement message handling in WebViewService
  }
}

