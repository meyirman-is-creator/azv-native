import axios, { AxiosResponse } from "axios";
import { AppConstants } from "../constants/AppConstants";
import { getDeviceInfo, DeviceInfo } from "../utils/deviceInfo";

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export class ApiService {
  private static instance: ApiService;
  private axiosInstance;

  private constructor() {
    this.axiosInstance = axios.create({
      baseURL: AppConstants.apiBaseUrl,
      timeout: 10000,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });

    // Add request interceptor
    this.axiosInstance.interceptors.request.use(
      (config) => {
        console.log(
          `🌐 API Request: ${config.method?.toUpperCase()} ${config.url}`
        );
        return config;
      },
      (error) => {
        console.error("🔴 API Request Error:", error);
        return Promise.reject(error);
      }
    );

    // Add response interceptor
    this.axiosInstance.interceptors.response.use(
      (response) => {
        console.log(
          `✅ API Response: ${response.status} ${response.config.url}`
        );
        return response;
      },
      (error) => {
        console.error(
          "🔴 API Response Error:",
          error.response?.status,
          error.response?.data
        );
        
        // Handle serious errors by showing manual instructions
        this.handleApiError(error);
        
        return Promise.reject(error);
      }
    );
  }

  public static getInstance(): ApiService {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  /**
   * Save FCM token to backend with access token and device info
   */
  public async saveTokenToBackend(
    fcmToken: string,
    accessToken: string
  ): Promise<boolean> {
    try {
      console.log("📱 [SAVE_TOKEN] Starting token save to backend");
      console.log("   Token:", fcmToken.substring(0, 50) + "...");
      console.log("   Access token:", accessToken.substring(0, 10) + "...");
      console.log("   Endpoint:", AppConstants.saveTokenEndpoint);
      console.log("   Base URL:", AppConstants.apiBaseUrl);

      // Получаем информацию об устройстве
      const deviceInfo = await getDeviceInfo();
      console.log("📲 [DEVICE_INFO] Collected device info:", {
        platform: deviceInfo.platform,
        model: deviceInfo.model,
        os_version: deviceInfo.os_version,
        app_version: deviceInfo.app_version,
        app_type: deviceInfo.app_type,
        has_location: !!(deviceInfo.last_lat && deviceInfo.last_lng),
      });

      // Формируем payload с полной информацией
      const payload = {
        fcm_token: fcmToken,
        device_id: deviceInfo.device_id,
        platform: deviceInfo.platform,
        model: deviceInfo.model,
        os_version: deviceInfo.os_version,
        app_version: deviceInfo.app_version,
        app_type: deviceInfo.app_type,
        last_ip: deviceInfo.last_ip,
        last_lat: deviceInfo.last_lat,
        last_lng: deviceInfo.last_lng,
      };

      console.log("📤 [SAVE_TOKEN] Sending payload:", payload);

      const response: AxiosResponse = await this.axiosInstance.post(
        AppConstants.saveTokenEndpoint,
        payload,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      console.log("✅ [SAVE_TOKEN] Response received");
      console.log("   Status:", response.status);
      console.log("   Data:", JSON.stringify(response.data, null, 2));

      if (response.status === 200 || response.status === 201) {
        console.log("✅ [SAVE_TOKEN] Token and device info successfully sent to backend");
        return true;
      } else {
        console.log("❌ [SAVE_TOKEN] Unexpected status code:", response.status);
        console.log("   Response body:", response.data);
        return false;
      }
    } catch (error: any) {
      console.error("❌ [SAVE_TOKEN] Error sending token to backend");
      console.error("   Error type:", error.constructor.name);
      console.error("   Error message:", error.message);
      if (error.response) {
        console.error("   Response status:", error.response.status);
        console.error("   Response data:", JSON.stringify(error.response.data, null, 2));
        console.error("   Response headers:", JSON.stringify(error.response.headers, null, 2));
      } else if (error.request) {
        console.error("   No response received from server");
        console.error("   Request:", error.request);
      }
      return false;
    }
  }

  /**
   * Generic method for making authenticated API requests
   */
  public async makeAuthenticatedRequest<T = any>(
    endpoint: string,
    method: "GET" | "POST" | "PUT" | "DELETE",
    accessToken: string,
    body?: any
  ): Promise<ApiResponse<T>> {
    try {
      const config = {
        method: method.toLowerCase(),
        url: endpoint,
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        data: body,
      };

      const response: AxiosResponse<T> = await this.axiosInstance(config);

      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      console.error(
        `Error making authenticated request to ${endpoint}:`,
        error
      );
      
      // Show manual instructions for serious API errors
      this.handleApiError(error);
      
      return {
        success: false,
        error:
          error.response?.data?.message || error.message || "Unknown error",
      };
    }
  }

  /**
   * Get request with authentication
   */
  public async get<T = any>(
    endpoint: string,
    accessToken: string
  ): Promise<ApiResponse<T>> {
    return this.makeAuthenticatedRequest<T>(endpoint, "GET", accessToken);
  }

  /**
   * Get request without authentication (for public endpoints)
   */
  public async getWithoutAuth<T = any>(
    endpoint: string
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.axiosInstance.get<T>(endpoint);
      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      console.error(`Error making GET request to ${endpoint}:`, error);
      return {
        success: false,
        error:
          error.response?.data?.message || error.message || "Unknown error",
      };
    }
  }

  /**
   * Post request with authentication
   */
  public async post<T = any>(
    endpoint: string,
    accessToken: string,
    body?: any
  ): Promise<ApiResponse<T>> {
    return this.makeAuthenticatedRequest<T>(
      endpoint,
      "POST",
      accessToken,
      body
    );
  }

  /**
   * Put request with authentication
   */
  public async put<T = any>(
    endpoint: string,
    accessToken: string,
    body?: any
  ): Promise<ApiResponse<T>> {
    return this.makeAuthenticatedRequest<T>(endpoint, "PUT", accessToken, body);
  }

  /**
   * Delete request with authentication
   */
  public async delete<T = any>(
    endpoint: string,
    accessToken: string
  ): Promise<ApiResponse<T>> {
    return this.makeAuthenticatedRequest<T>(endpoint, "DELETE", accessToken);
  }

  /**
   * Track car view - send notification when user viewed car and exited app
   */
  public async trackCarView(
    carId: string | number,
    accessToken: string,
    userLatitude?: number,
    userLongitude?: number
  ): Promise<ApiResponse> {
    try {
      console.log("📱 [TRACK_CAR_VIEW] Starting track-view request", {
        carId,
        hasLocation: !!(userLatitude && userLongitude),
      });

      const endpoint = `/vehicles/track-view/${carId}`;
      const params = new URLSearchParams();
      
      if (userLatitude !== undefined) {
        params.append("user_latitude", userLatitude.toString());
      }
      if (userLongitude !== undefined) {
        params.append("user_longitude", userLongitude.toString());
      }

      const url = params.toString() 
        ? `${endpoint}?${params.toString()}`
        : endpoint;

      const response = await this.makeAuthenticatedRequest(
        url,
        "POST",
        accessToken
      );

      if (response.success) {
        console.log("✅ [TRACK_CAR_VIEW] Car view tracked successfully");
      } else {
        console.error("❌ [TRACK_CAR_VIEW] Failed to track car view:", response.error);
      }

      return response;
    } catch (error: any) {
      console.error("❌ [TRACK_CAR_VIEW] Error tracking car view:", error);
      return {
        success: false,
        error: error.message || "Unknown error",
      };
    }
  }

  /**
   * Track app start - notify backend when user starts the application
   */
  public async trackAppStart(accessToken: string): Promise<ApiResponse> {
    try {
      console.log("📱 [TRACK_APP_START] Starting app-start request");

      const endpoint = `/vehicles/app-start`;

      const response = await this.makeAuthenticatedRequest(
        endpoint,
        "POST",
        accessToken
      );

      if (response.success) {
        console.log("✅ [TRACK_APP_START] App start tracked successfully");
      } else {
        console.error("❌ [TRACK_APP_START] Failed to track app start:", response.error);
      }

      return response;
    } catch (error: any) {
      console.error("❌ [TRACK_APP_START] Error tracking app start:", error);
      return {
        success: false,
        error: error.message || "Unknown error",
      };
    }
  }

  /**
   * Track app exit - notify backend when user exits the application
   */
  public async trackAppExit(accessToken: string): Promise<ApiResponse> {
    try {
      console.log("📱 [TRACK_APP_EXIT] Starting app-exit request");

      const endpoint = `/vehicles/app-exit`;

      const response = await this.makeAuthenticatedRequest(
        endpoint,
        "POST",
        accessToken
      );

      if (response.success) {
        console.log("✅ [TRACK_APP_EXIT] App exit tracked successfully");
      } else {
        console.error("❌ [TRACK_APP_EXIT] Failed to track app exit:", response.error);
      }

      return response;
    } catch (error: any) {
      console.error("❌ [TRACK_APP_EXIT] Error tracking app exit:", error);
      return {
        success: false,
        error: error.message || "Unknown error",
      };
    }
  }

  /**
   * Handle serious API errors by showing connection error screen
   * Only for server down situations (5xx errors, network failures)
   */
  private handleApiError(error: any): void {
    console.log('🔧 API Error detected, checking if server is down:', error);
    
    // Only show connection error when server is actually down/unreachable
    const isServerDown = 
      !error.response || // Complete network failure (server unreachable)
      error.response.status === 500 || // Internal Server Error
      error.response.status === 502 || // Bad Gateway 
      error.response.status === 503 || // Service Unavailable
      error.response.status === 504 || // Gateway Timeout
      error.code === 'NETWORK_ERROR' ||
      error.code === 'TIMEOUT' ||
      error.message?.includes('Network request failed');
    
    // Don't show error screen for client errors (4xx) or other issues
    if (error.response && error.response.status >= 400 && error.response.status < 500) {
      console.log('🔧 Client error (4xx), not showing connection error screen:', error.response.status);
      return;
    }
    
    if (isServerDown) {
      console.log('🔧 Server is down, showing connection error screen');
      
      // Use global connection manager if available
      if ((global as any).connectionManager) {
        (global as any).connectionManager.showConnectionError();
      }
    } else {
      console.log('🔧 Server is working, not showing connection error screen');
    }
  }
}
