import AsyncStorage from "@react-native-async-storage/async-storage";
import { WebView } from "react-native-webview";
import { Linking } from "react-native";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { AppConstants } from "../constants/AppConstants";
import { JavaScriptConstants } from "../constants/JavaScriptConstants";
import { ApiService } from "./ApiService";
import { CameraService } from "./CameraService";
import { ConnectionMonitorService } from "./ConnectionMonitorService";
import {
  LocationError,
  LocationPosition,
  LocationService,
} from "./LocationService";
import { UrlService } from "./UrlService";
import { FirebaseMessagingService } from "./FirebaseMessagingService";

// Camera context will be injected from the component
let cameraContext: any = null;

export const setCameraContext = (context: any) => {
  cameraContext = context;
};

export interface WebViewMessage {
  action?: string;
  type?: string;
  data?: any;
  payload?: any;
  imageBase64?: string;
  mimeType?: string;
  rentalId?: string | number;
  channel?: string;
}

export interface ShareStoryImagePayload {
  imageBase64: string;
  mimeType?: string;
  rentalId: string | number;
  channel?: string;
}

export interface WebViewServiceCallbacks {
  onWebViewReady?: () => void;
  onLoadStart?: (url: string) => void;
  onLoadEnd?: (url: string) => void;
  onError?: (error: any) => void;
  onOpenPrivacyPolicy?: () => void;
}

export class WebViewService {
  private static instance: WebViewService;
  private webViewRef: WebView | null = null;
  private cameraService: CameraService;
  private locationService: LocationService;
  private urlService: UrlService;
  private apiService: ApiService;
  private connectionMonitor: ConnectionMonitorService;
  private callbacks: WebViewServiceCallbacks = {};

  private constructor() {
    this.cameraService = CameraService.getInstance();
    this.locationService = LocationService.getInstance();
    this.urlService = UrlService.getInstance();
    this.apiService = ApiService.getInstance();
    this.connectionMonitor = ConnectionMonitorService.getInstance();
  }

  public static getInstance(): WebViewService {
    if (!WebViewService.instance) {
      WebViewService.instance = new WebViewService();
    }
    return WebViewService.instance;
  }

  /**
   * Set WebView reference
   */
  public setWebViewRef(webView: WebView): void {
    console.log("🔗 WebView reference set");
    this.webViewRef = webView;
  }

  /**
   * Set callbacks
   */
  public setCallbacks(callbacks: WebViewServiceCallbacks): void {
    this.callbacks = callbacks;
  }

  /**
   * Handle navigation request (synchronous)
   */
  public handleNavigationRequest(url: string): boolean {
    try {
      console.log(
        "🔍 Navigation request:",
        this.urlService.formatUrlForLogging(url)
      );

      // Check connection status before allowing navigation
      const connectionManager = (global as any).connectionManager;
      if (connectionManager && !connectionManager.isConnected && connectionManager.isOnErrorScreen) {
        console.log('🚫 Navigation blocked - no connection, redirecting to error screen');
        connectionManager.showConnectionError();
        return false;
      }

      // Handle special URLs - return false and handle asynchronously
      if (AppConstants.isSpecialScheme(url)) {
        this.urlService.handleSpecialUrls(url).catch(console.error);
        return false;
      }

      // /pay/forte should ALWAYS be opened in the system browser
      // (Chrome/Safari). Forte iframe + 3DS redirects из банков уходят
      // на неизвестные домены, WebView с whitelist-фильтром их
      // отфутболивает — flow нужен вне WebView.
      if (url.includes("/pay/forte")) {
        console.log("💳 /pay/forte → forcing to system browser");
        this.urlService.openInExternalBrowser(url).catch(console.error);
        return false;
      }

      // Allow navigation for allowed URLs
      if (AppConstants.isAllowedUrl(url)) {
        return true;
      }

      // Special handling for Forte Bank payment URLs
      if (url.includes("securepayments.fortebank.com")) {
        console.log("🏦 Forte Bank payment URL detected, allowing navigation");
        return true;
      }

      // Allow payment result redirects back to main app
      if (
        url.includes("payment=") &&
        (url.includes("success") ||
          url.includes("failed") ||
          url.includes("declined"))
      ) {
        console.log("💳 Payment result redirect detected, allowing navigation");
        return true;
      }

      // Open external URLs in browser - return false and handle asynchronously
      this.urlService.openInExternalBrowser(url).catch(console.error);
      return false;
    } catch (error) {
      console.error("Error handling navigation request:", error);
      return false;
    }
  }

  /**
   * Handle messages from WebView
   */
  public async handleWebViewMessage(message: string): Promise<void> {
    try {
      const parsedMessage: WebViewMessage = JSON.parse(message);
      console.log(
        "📱 WebView message:",
        parsedMessage.action || parsedMessage.type
      );

      // Тип-based роутинг (новый формат) — используется для share_story_image.
      // Веб (azv-client) шлёт: { type: "share_story_image", imageBase64, mimeType, rentalId, channel }.
      if (parsedMessage.type === "share_story_image") {
        const payload: ShareStoryImagePayload = parsedMessage.payload || {
          imageBase64: parsedMessage.imageBase64 as string,
          mimeType: parsedMessage.mimeType,
          rentalId: parsedMessage.rentalId as string | number,
          channel: parsedMessage.channel,
        };
        await this.shareStoryImage(payload);
        return;
      }

      switch (parsedMessage.action) {
        case "capturePhoto":
          await this.handleCapturePhoto(parsedMessage.data);
          break;
        case "pickSinglePhoto":
          await this.handlePickSinglePhoto(parsedMessage.data);
          break;
        case "pickMultiplePhotos":
          await this.handlePickMultiplePhotos(parsedMessage.data);
          break;
        case "captureMultiplePhotos":
          await this.handleCaptureMultiplePhotos(parsedMessage.data);
          break;
        case "getCurrentPosition":
          await this.handleGetCurrentPosition(parsedMessage.data);
          break;
        case "logout":
          await this.handleLogout(parsedMessage.data);
          break;
        case "accessToken":
          await this.handleAccessToken(parsedMessage.data);
          break;
        case "accessTokenResponse":
          await this.handleAccessTokenResponse(parsedMessage.data);
          break;
        case "openPrivacyPolicy":
          await this.handleOpenPrivacyPolicy(parsedMessage.data);
          break;
        case "openExternalUrl":
          await this.handleOpenExternalUrl(parsedMessage.data);
          break;
        case "paymentSuccess":
          await this.handlePaymentSuccess(parsedMessage.data);
          break;
        case "paymentError":
          await this.handlePaymentError(parsedMessage.data);
          break;
        case "lastCarId":
          await this.handleLastCarId(parsedMessage.data);
          break;
        case "clearLastCarId":
          await this.handleClearLastCarId(parsedMessage.data);
          break;
        default:
          console.warn("Unknown action:", parsedMessage.action);
      }
    } catch (error) {
      console.error("Error handling WebView message:", error);
    }
  }

  /**
   * Handle capture photo request
   */
  private async handleCapturePhoto(data: string): Promise<void> {
    try {
      // Пытаемся распарсить data как JSON, если не получается - используем как строку
      let cameraOptions: { cameraType?: string; isDocument?: boolean } = { cameraType: "back" };
      
      try {
        const parsedData = JSON.parse(data);
        cameraOptions = parsedData;
      } catch {
        // Если data - просто строка, используем её как cameraType
        cameraOptions.cameraType = data || "back";
      }

      console.log("🔍 handleCapturePhoto - options:", cameraOptions);

      const photoBase64 = await this.cameraService.capturePhoto({
        cameraType: (cameraOptions.cameraType || "back") as "back" | "front",
        isDocument: cameraOptions.isDocument || false,
      });

      const jsCode = photoBase64
        ? JavaScriptConstants.successCallback(photoBase64, "single")
        : JavaScriptConstants.errorCallback("Failed to capture photo");

      await this.executeJavaScript(jsCode);
    } catch (error) {
      console.error("Error capturing photo:", error);
      await this.executeJavaScript(
        JavaScriptConstants.errorCallback(error?.toString() || "Unknown error")
      );
    }
  }

  /**
   * Handle pick single photo request
   */
  private async handlePickSinglePhoto(data: string): Promise<void> {
    try {
      // Пытаемся распарсить data как JSON
      let isDocument = false;
      
      try {
        const parsedData = JSON.parse(data);
        isDocument = parsedData.isDocument || false;
      } catch {
        // Если data - просто строка или пустая, пропускаем
      }

      console.log("🔍 handlePickSinglePhoto - isDocument:", isDocument);

      const photoBase64 = await this.cameraService.pickSinglePhoto(isDocument);

      const jsCode = photoBase64
        ? JavaScriptConstants.successCallback(photoBase64, "single")
        : JavaScriptConstants.errorCallback("No photo selected");

      await this.executeJavaScript(jsCode);
    } catch (error) {
      console.error("Error picking photo:", error);
      await this.executeJavaScript(
        JavaScriptConstants.errorCallback(error?.toString() || "Unknown error")
      );
    }
  }

  /**
   * Handle pick multiple photos request
   */
  private async handlePickMultiplePhotos(data: any): Promise<void> {
    try {
      const maxImages = data?.maxImages || AppConstants.defaultMaxPhotos;
      const photos = await this.cameraService.pickMultiplePhotos(maxImages);

      const photosJson = photos.map((photo) => `'${photo}'`).join(",");
      const jsCode = JavaScriptConstants.successCallbackMultiple(
        photosJson,
        "multiple",
        photos.length
      );

      await this.executeJavaScript(jsCode);
    } catch (error) {
      console.error("Error picking multiple photos:", error);
      await this.executeJavaScript(
        JavaScriptConstants.errorCallback(error?.toString() || "Unknown error")
      );
    }
  }

  /**
   * Handle capture multiple photos request
   */
  private async handleCaptureMultiplePhotos(data: any): Promise<void> {
    try {
      const minPhotos = data?.minPhotos || AppConstants.defaultMinPhotos;
      const maxPhotos = data?.maxPhotos || AppConstants.defaultMaxPhotos;
      const cameraType = data?.cameraType || "back";
      const stencil = data?.stencil || null;
      const photoTitle = data?.photoTitle || null;

      console.log("🔍 handleCaptureMultiplePhotos - data:", data);

      // Try to use custom camera screen if available
      if (cameraContext && cameraContext.openCamera) {
        console.log("🔍 Using custom camera screen");
        try {
          const photos = await cameraContext.openCamera({
            minPhotos,
            maxPhotos,
            cameraType,
            stencil,
            photoTitle,
          });

          console.log(
            `🔍 Custom camera photos captured: ${photos.length}/${minPhotos} required`
          );

          if (photos.length < minPhotos) {
            console.log("❌ Not enough photos, sending error");
            await this.executeJavaScript(
              JavaScriptConstants.errorCallback(
                `Not enough photos. Required: ${minPhotos}, got: ${photos.length}`
              )
            );
            return;
          }

          console.log("✅ Sending photos back to web page");
          const photosJson = photos
            .map((photo: string) => `'${photo}'`)
            .join(",");
          const jsCode = JavaScriptConstants.successCallbackMultiple(
            photosJson,
            "multiple_camera",
            photos.length
          );

          console.log(
            "📤 JavaScript code to execute:",
            jsCode.substring(0, 100) + "..."
          );
          await this.executeJavaScript(jsCode);
          console.log("✅ JavaScript executed successfully");
          return;
        } catch (customError) {
          console.warn(
            "Custom camera failed, falling back to ImagePicker:",
            customError
          );
        }
      }

      // Fall back to ImagePicker
      console.log("🔍 Using ImagePicker fallback");
      const photos = await this.cameraService.captureMultiplePhotos({
        minPhotos,
        maxPhotos,
        cameraType: cameraType as "back" | "front",
      });

      console.log(
        `🔍 ImagePicker photos captured: ${photos.length}/${minPhotos} required`
      );

      if (photos.length < minPhotos) {
        await this.executeJavaScript(
          JavaScriptConstants.errorCallback(
            `Not enough photos. Required: ${minPhotos}, got: ${photos.length}`
          )
        );
        return;
      }

      const photosJson = photos.map((photo) => `'${photo}'`).join(",");
      const jsCode = JavaScriptConstants.successCallbackMultiple(
        photosJson,
        "multiple_camera",
        photos.length
      );

      await this.executeJavaScript(jsCode);
    } catch (error) {
      console.error("Error capturing multiple photos:", error);
      await this.executeJavaScript(
        JavaScriptConstants.errorCallback(error?.toString() || "Unknown error")
      );
    }
  }

  /**
   * Handle get current position request
   */
  private async handleGetCurrentPosition(data: string): Promise<void> {
    try {
      console.log("📍 Location request from web page");

      const result = await this.locationService.getCurrentPosition();

      if ("code" in result) {
        // It's an error
        const error = result as LocationError;
        await this.executeJavaScript(
          JavaScriptConstants.locationErrorCallback(error.message)
        );
      } else {
        // It's a successful position
        const position = result as LocationPosition;
        console.log(
          "📍 Location received:",
          position.latitude,
          position.longitude
        );

        await this.executeJavaScript(
          JavaScriptConstants.locationSuccessCallback(
            position.latitude,
            position.longitude,
            position.accuracy
          )
        );
      }
    } catch (error) {
      console.error("Error getting location:", error);
      await this.executeJavaScript(
        JavaScriptConstants.locationErrorCallback(
          error?.toString() || "Unknown error"
        )
      );
    }
  }

  /**
   * Handle access token request
   */
  private async handleAccessToken(data: string): Promise<void> {
    try {
      console.log("🔑 Access token received from WebView:", data);

      // Disable error screen during login/auth process
      if (data && data !== "null" && data !== "undefined") {
        console.log("🔐 User authentication detected, disabling error screen");
        this.connectionMonitor.setShouldShowErrorOnTimeout(false);
      }

      // Handle null or empty data
      if (!data || data === "null" || data === "undefined") {
        console.warn(
          "⚠️ Access token is null or empty, attempting to retrieve from WebView localStorage"
        );

        // Try to get the token from WebView localStorage
        const script = `
          (function() {
            const token = localStorage.getItem('access_token');
            console.log('🔍 Retrieved token from localStorage:', token);
            window.ReactNativeWebView.postMessage(JSON.stringify({
              action: 'accessTokenResponse',
              data: token
            }));
          })();
        `;

        await this.executeJavaScript(script);
        return;
      }

      // Проверить, изменился ли access token (смена аккаунта)
      const previousAccessToken = await AsyncStorage.getItem("access_token");
      const isNewAccount = previousAccessToken && previousAccessToken !== data;
      const isFirstLogin = !previousAccessToken;

      // Store the access token for later use
      await AsyncStorage.setItem("access_token", data);
      console.log("✅ Access token stored successfully");
      
      // Отправить запрос app-start при первом входе или смене аккаунта
      if (isFirstLogin || isNewAccount) {
        try {
          const { ApiService } = await import("./ApiService");
          const apiService = ApiService.getInstance();
          await apiService.trackAppStart(data);
        } catch (error) {
          console.error("❌ [WEBVIEW] Error tracking app start:", error);
        }
      }
      
      // Отправить FCM токен только при смене аккаунта или первом входе
      if (!previousAccessToken) {
        console.log("🆕 [WEBVIEW] Первый вход в аккаунт, синхронизируем FCM токен...");
        this.syncFCMTokenAfterAccessToken();
      } else if (isNewAccount) {
        console.log("🔄 [WEBVIEW] Обнаружена смена аккаунта, синхронизируем FCM токен...");
        this.syncFCMTokenAfterAccessToken();
      } else {
        console.log("✅ [WEBVIEW] Access token не изменился, синхронизация не требуется");
      }
    } catch (error) {
      console.error("Error handling access token:", error);
    }
  }

  /**
   * Синхронизировать FCM токен после получения access token
   */
  private async syncFCMTokenAfterAccessToken(): Promise<void> {
    try {
      // Небольшая задержка, чтобы убедиться, что access token сохранен
      setTimeout(async () => {
        const firebaseService = FirebaseMessagingService.getInstance();
        const fcmToken = firebaseService.getCurrentToken();
        
        if (fcmToken) {
          console.log("🔄 [WEBVIEW] Access token получен, синхронизируем FCM токен...");
          const success = await this.sendFCMTokenToBackend(fcmToken);
          if (success) {
            console.log("✅ [WEBVIEW] FCM токен успешно синхронизирован после получения access token");
          } else {
            console.log("⚠️ [WEBVIEW] Не удалось синхронизировать FCM токен после получения access token");
          }
        } else {
          console.log("⏳ [WEBVIEW] FCM токен еще не готов, будет синхронизирован позже");
        }
      }, 1000); // 1 секунда задержки
    } catch (error) {
      console.error("❌ [WEBVIEW] Ошибка при синхронизации FCM токена:", error);
    }
  }

  /**
   * Handle access token response from WebView localStorage
   */
  private async handleAccessTokenResponse(data: string): Promise<void> {
    try {
      console.log("🔑 Access token response from WebView localStorage:", data);

      if (data && data !== "null" && data !== "undefined") {
        console.log("🔐 User authentication from localStorage detected, disabling error screen");
        this.connectionMonitor.setShouldShowErrorOnTimeout(false);
        await AsyncStorage.setItem("access_token", data);
        console.log("✅ Access token stored from localStorage response");
      } else {
        console.warn("⚠️ No valid access token found in WebView localStorage");
      }
    } catch (error) {
      console.error("Error handling access token response:", error);
    }
  }

  /**
   * Handle logout request
   */
  private async handleLogout(data: string): Promise<void> {
    try {
      console.log("Logout request received from web page");

      // Disable error screen during logout process
      this.connectionMonitor.setShouldShowErrorOnTimeout(false);

      // Clear any stored tokens or user data
      await AsyncStorage.removeItem("fcm_token");
      await AsyncStorage.removeItem("access_token");
      await AsyncStorage.removeItem("user_data");

      // Send success response back to web page
      await this.executeJavaScript(`
        window.flutterLogoutResult && window.flutterLogoutResult({
          success: true,
          message: 'Logout completed successfully'
        });
      `);
      
      console.log("✅ Logout completed, error screen disabled during logout");
    } catch (error) {
      console.error("Error during logout:", error);
      await this.executeJavaScript(`
        window.flutterLogoutResult && window.flutterLogoutResult({
          success: false,
          message: '${error?.toString() || "Unknown error"}'
        });
      `);
    }
  }

  /**
   * Execute JavaScript in WebView
   */
  private async executeJavaScript(code: string): Promise<void> {
    console.log("🔍 executeJavaScript called, webViewRef:", !!this.webViewRef);
    if (this.webViewRef) {
      console.log("✅ Injecting JavaScript into WebView");
      this.webViewRef.injectJavaScript(code);
    } else {
      console.warn("WebView reference is not available, retrying in 100ms...");
      // Retry after a short delay
      setTimeout(() => {
        if (this.webViewRef) {
          console.log("✅ Retry successful, injecting JavaScript");
          this.webViewRef.injectJavaScript(code);
        } else {
          console.error("WebView reference still not available after retry");
        }
      }, 100);
    }
  }

  /**
   * Request access token from WebView
   */
  public async requestAccessTokenFromWebView(): Promise<void> {
    try {
      if (!this.webViewRef) {
        console.warn("WebView reference is not available");
        return;
      }

      console.log("🔑 Requesting access token from WebView");
      const script = `
        (function() {
          if (window.flutter_channels && window.flutter_channels.sendAccessToken) {
            window.flutter_channels.sendAccessToken();
          } else {
            const token = localStorage.getItem('access_token');
            console.log('🔍 Retrieved token from localStorage:', token);
            window.ReactNativeWebView.postMessage(JSON.stringify({
              action: 'accessToken',
              data: token
            }));
          }
        })();
      `;

      await this.executeJavaScript(script);
    } catch (error) {
      console.error("Error requesting access token from WebView:", error);
    }
  }

  /**
   * Get access token from WebView localStorage
   */
  public async getAccessToken(): Promise<string | null> {
    try {
      if (!this.webViewRef) {
        console.warn("WebView reference is not available");
        return null;
      }

      // First try to get from AsyncStorage
      const storedToken = await AsyncStorage.getItem("access_token");
      if (storedToken) {
        console.log("🔑 Using stored access token");
        return storedToken;
      }

      console.log(
        "🔍 No stored token found, requesting from WebView localStorage"
      );

      // If not in AsyncStorage, try to get from WebView
      return new Promise((resolve) => {
        const script = `
          (function() {
            const token = localStorage.getItem('access_token');
            console.log('🔍 Retrieved token from localStorage:', token);
            window.ReactNativeWebView.postMessage(JSON.stringify({
              action: 'accessToken',
              data: token
            }));
          })();
        `;

        // Execute script and resolve with null after timeout
        this.webViewRef?.injectJavaScript(script);
        setTimeout(() => {
          console.log("⏰ Timeout reached, resolving with null");
          resolve(null);
        }, 2000); // Increased timeout to 2 seconds
      });
    } catch (error) {
      console.error("Error getting access token:", error);
      return null;
    }
  }

  /**
   * Send FCM token to backend
   */
  public async sendFCMTokenToBackend(fcmToken: string): Promise<boolean> {
    try {
      console.log("Sending FCM token to backend:", fcmToken);

      const accessToken = await this.getAccessToken();
      if (!accessToken) {
        console.log("Access token not available, will retry later");
        return false;
      }

      const success = await this.apiService.saveTokenToBackend(
        fcmToken,
        accessToken
      );
      if (success) {
        console.log("FCM token successfully sent to backend");
        await AsyncStorage.setItem("fcm_token", fcmToken);
        return true;
      } else {
        console.log("Failed to send FCM token to backend");
        return false;
      }
    } catch (error) {
      console.error("Error sending FCM token to backend:", error);
      return false;
    }
  }

  /**
   * Send FCM token to backend with manual access token (for testing)
   */
  public async sendFCMTokenToBackendWithToken(
    fcmToken: string,
    accessToken: string
  ): Promise<boolean> {
    try {
      console.log("Sending FCM token to backend with manual token:", fcmToken);

      const success = await this.apiService.saveTokenToBackend(
        fcmToken,
        accessToken
      );
      if (success) {
        console.log("FCM token successfully sent to backend");
        await AsyncStorage.setItem("fcm_token", fcmToken);
        return true;
      } else {
        console.log("Failed to send FCM token to backend");
        return false;
      }
    } catch (error) {
      console.error("Error sending FCM token to backend:", error);
      return false;
    }
  }

  /**
   * Inject optimization script
   */
  public async injectOptimizationScript(): Promise<void> {
    try {
      await this.executeJavaScript(JavaScriptConstants.injectionScript);
    } catch (error) {
      console.error("Error injecting optimization script:", error);
    }
  }

  /**
   * Notify that WebView is ready
   */
  public notifyWebViewReady(): void {
    console.log("✅ WebView is ready");
    this.callbacks.onWebViewReady?.();

    // Request access token when WebView is ready
    setTimeout(() => {
      this.requestAccessTokenFromWebView();
    }, 1000); // Wait 1 second for the page to fully load
  }

  /**
   * Handle load start
   */
  public handleLoadStart(url: string): void {
    console.log(
      "🔄 Loading started:",
      this.urlService.formatUrlForLogging(url)
    );
    this.connectionMonitor.onLoadStart(url);
    this.callbacks.onLoadStart?.(url);
  }

  /**
   * Handle load end
   */
  public handleLoadEnd(url: string): void {
    console.log(
      "✅ Loading finished:",
      this.urlService.formatUrlForLogging(url)
    );
    this.connectionMonitor.onLoadEnd(url);
    this.callbacks.onLoadEnd?.(url);

    // Inject optimization script after page loads
    this.injectOptimizationScript();

    // Notify WebView is ready
    this.notifyWebViewReady();
  }

  /**
   * Share story image (готовый JPEG в base64 из веба) через системный share sheet.
   * Веб сам собирает картинку (фон + PNG-стикер) и присылает base64. Мы кладём
   * в кэш и открываем sheet через expo-sharing. FB App ID / react-native-share
   * не задействованы — это путь v2.
   *
   * Результат ("shared" / "dismissed" / "error") отправляем обратно в веб
   * через CustomEvent — веб дальше логирует канал в аналитику.
   */
  private async shareStoryImage(
    payload: ShareStoryImagePayload
  ): Promise<void> {
    let fileUri: string | null = null;
    let status: "shared" | "dismissed" | "error" = "error";

    try {
      if (!payload?.imageBase64 || !payload?.rentalId) {
        console.error(
          "[shareStoryImage] invalid payload — imageBase64 или rentalId отсутствуют"
        );
        this.dispatchShareStoryResult("error");
        return;
      }

      const mimeType = payload.mimeType || "image/jpeg";
      const extension = mimeType === "image/png" ? "png" : "jpg";
      const uti = mimeType === "image/png" ? "public.png" : "public.jpeg";

      // Иногда веб шлёт с data URL префиксом — обрезаем.
      const base64 = payload.imageBase64.replace(/^data:[^;]+;base64,/, "");

      fileUri = `${FileSystem.cacheDirectory}azv-story-${payload.rentalId}.${extension}`;
      await FileSystem.writeAsStringAsync(fileUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      console.log("📸 [shareStoryImage] Файл записан:", fileUri);

      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        console.warn("[shareStoryImage] Sharing недоступен на этой платформе");
        this.dispatchShareStoryResult("error");
        return;
      }

      await Sharing.shareAsync(fileUri, {
        mimeType,
        dialogTitle: "Поделиться поездкой",
        UTI: uti,
      });

      // expo-sharing не различает "поделился" и "закрыл шит" — считаем shared.
      status = "shared";
      console.log("✅ [shareStoryImage] Share sheet закрыт (shared)");
    } catch (error: any) {
      const msg = (error?.message || "").toString().toLowerCase();
      if (msg.includes("cancel") || msg.includes("dismiss")) {
        status = "dismissed";
        console.log("↩️ [shareStoryImage] Пользователь отменил шеринг");
      } else {
        status = "error";
        console.error("❌ [shareStoryImage] Ошибка шеринга:", error);
      }
    } finally {
      if (fileUri) {
        FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => {
          // best-effort очистка — молча игнорируем
        });
      }
      this.dispatchShareStoryResult(status);
    }
  }

  /**
   * Отправить результат шеринга обратно в веб через CustomEvent.
   * Веб слушает `window.addEventListener("shareStoryResult", ...)`
   * и логирует канал в аналитику.
   */
  private dispatchShareStoryResult(
    status: "shared" | "dismissed" | "error"
  ): void {
    const code = `window.dispatchEvent(new CustomEvent("shareStoryResult",{detail:{status:"${status}"}}));true;`;
    this.executeJavaScript(code);
  }

  /**
   * Handle explicit "openExternalUrl" postMessage from WebView.
   * Фронт (azv-client) шлёт это сообщение для платежных ссылок
   * (`/pay/forte?...`), чтобы гарантированно вывести юзера в системный
   * Chrome / Safari — на iOS WebView без native-bridge не отпускает.
   */
  private async handleOpenExternalUrl(data: any): Promise<void> {
    try {
      const url: string | undefined =
        typeof data === "string" ? data : data?.url;
      if (!url) {
        console.error("[openExternalUrl] no url in payload");
        return;
      }
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
        console.log("✅ External URL opened in system browser:", url);
      } else {
        console.error("❌ Cannot open URL:", url);
      }
    } catch (error) {
      console.error("[openExternalUrl] failed:", error);
    }
  }

  /**
   * Handle open privacy policy request
   */
  private async handleOpenPrivacyPolicy(data: string): Promise<void> {
    try {
      console.log("🔍 handleOpenPrivacyPolicy - data:", data);
      
      // Open external privacy policy URL
      const privacyPolicyUrl = AppConstants.privacyPolicyUrl;
      
      const canOpen = await Linking.canOpenURL(privacyPolicyUrl);
      if (canOpen) {
        await Linking.openURL(privacyPolicyUrl);
        console.log("✅ Privacy policy opened in external browser");
      } else {
        console.error("❌ Cannot open privacy policy URL:", privacyPolicyUrl);
        // Fallback to internal privacy policy if external URL fails
        if (this.callbacks.onOpenPrivacyPolicy) {
          this.callbacks.onOpenPrivacyPolicy();
        }
      }
      
    } catch (error) {
      console.error("Error opening privacy policy:", error);
      // Fallback to internal privacy policy if external URL fails
      if (this.callbacks.onOpenPrivacyPolicy) {
        this.callbacks.onOpenPrivacyPolicy();
      }
    }
  }

  /**
   * Handle payment success notification from WebView
   */
  private async handlePaymentSuccess(data: any): Promise<void> {
    try {
      console.log("💳 [PAYMENT SUCCESS] Получено уведомление об успешной оплате:", data);
      
      // Здесь можно добавить логику для обновления кэша баланса или других данных
      // Например:
      // - Обновить баланс в AsyncStorage
      // - Показать нативное уведомление об успешной оплате
      // - Обновить UI если нужно
      
      if (data?.amount && data?.newBalance) {
        console.log(`✅ [PAYMENT SUCCESS] Баланс пополнен на ${data.amount}, новый баланс: ${data.newBalance}`);
        if (data?.bonus > 0) {
          console.log(`🎁 [PAYMENT SUCCESS] Начислен бонус: ${data.bonus}`);
        }
        
        // Можно сохранить новый баланс в AsyncStorage для кэширования
        // await AsyncStorage.setItem("wallet_balance", data.newBalance.toString());
      }
      
    } catch (error) {
      console.error("❌ Error handling payment success:", error);
    }
  }

  /**
   * Handle payment error notification from WebView
   */
  private async handlePaymentError(data: any): Promise<void> {
    try {
      console.log("💳 [PAYMENT ERROR] Получено уведомление об ошибке оплаты:", data);
      
      // Здесь можно добавить логику для обработки ошибок оплаты
      // Например:
      // - Показать нативное уведомление об ошибке
      // - Логировать ошибку в аналитику
      
      if (data?.error && data?.status) {
        console.log(`❌ [PAYMENT ERROR] ${data.error} (статус: ${data.status})`);
      }
      
    } catch (error) {
      console.error("❌ Error handling payment error:", error);
    }
  }

  /**
   * Handle last car ID from WebView localStorage
   */
  private async handleLastCarId(data: string | null): Promise<void> {
    try {
      console.log("📱 [WEBVIEW] Last car ID received from WebView:", data);
      // Store last car ID for tracking service
      if (data && data !== "null" && data !== "undefined") {
        await AsyncStorage.setItem("last_car_id", data);
        console.log("✅ [WEBVIEW] Last car ID stored:", data);
      }
    } catch (error) {
      console.error("❌ Error handling last car ID:", error);
    }
  }

  /**
   * Clear last car ID from WebView localStorage and AsyncStorage
   */
  public async clearLastCarId(): Promise<void> {
    try {
      console.log("📱 [WEBVIEW] Starting clear last_car_id process");

      // First, clear from AsyncStorage
      await AsyncStorage.removeItem("last_car_id");
      console.log("✅ [WEBVIEW] Cleared last_car_id from AsyncStorage");

      if (!this.webViewRef) {
        console.warn("📱 [WEBVIEW] WebView reference is not available, only cleared AsyncStorage");
        return;
      }

      console.log("📱 [WEBVIEW] Injecting script to clear last_car_id from WebView localStorage");

      // Inject JavaScript to clear from WebView localStorage
      const script = `
        (function() {
          try {
            if (typeof localStorage !== 'undefined') {
              localStorage.removeItem('last_car_id');
              console.log('✅ [WEBVIEW] Cleared last_car_id from localStorage');
              
              // Send confirmation message back
              if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  action: 'clearLastCarId',
                  data: null
                }));
              }
            } else {
              console.warn('⚠️ [WEBVIEW] localStorage is not available');
            }
          } catch (e) {
            console.error('❌ [WEBVIEW] Error clearing last_car_id from localStorage:', e);
          }
        })();
        true; // Required for iOS
      `;

      this.webViewRef.injectJavaScript(script);
      console.log("✅ [WEBVIEW] Script injected to clear last_car_id from localStorage");
    } catch (error) {
      console.error("❌ [WEBVIEW] Error clearing last car ID:", error);
    }
  }

  /**
   * Handle clear last car ID from WebView localStorage
   */
  private async handleClearLastCarId(data: any): Promise<void> {
    try {
      console.log("📱 [WEBVIEW] Clear last car ID confirmed from WebView");
      // Also clear from AsyncStorage
      await AsyncStorage.removeItem("last_car_id");
      console.log("✅ [WEBVIEW] Last car ID cleared from AsyncStorage");
    } catch (error) {
      console.error("❌ Error handling clear last car ID:", error);
    }
  }

  /**
   * Get last car ID from WebView localStorage
   */
  public async getLastCarId(): Promise<string | null> {
    try {
      // First try to get from AsyncStorage
      const storedCarId = await AsyncStorage.getItem("last_car_id");
      if (storedCarId) {
        console.log("📱 [WEBVIEW] Using stored last car ID:", storedCarId);
        return storedCarId;
      }

      if (!this.webViewRef) {
        console.warn("📱 [WEBVIEW] WebView reference is not available");
        return null;
      }

      console.log("📱 [WEBVIEW] Requesting last car ID from WebView localStorage");

      return new Promise((resolve) => {
        const script = `
          (function() {
            try {
              const lastCarId = localStorage.getItem('last_car_id');
              console.log('📱 [WEBVIEW] Retrieved last_car_id from localStorage:', lastCarId);
              window.ReactNativeWebView.postMessage(JSON.stringify({
                action: 'lastCarId',
                data: lastCarId
              }));
            } catch (e) {
              console.error('📱 [WEBVIEW] Error getting last_car_id:', e);
              window.ReactNativeWebView.postMessage(JSON.stringify({
                action: 'lastCarId',
                data: null
              }));
            }
          })();
        `;

        if (this.webViewRef) {
          this.webViewRef.injectJavaScript(script);
        }
        
        // Resolve after timeout
        setTimeout(() => {
          resolve(null);
        }, 1000);
      });
    } catch (error) {
      console.error("📱 [WEBVIEW] Error getting last car ID:", error);
      return null;
    }
  }

  /**
   * Handle error
   */
  public handleError(error: any): void {
    console.error("❌ WebView error:", error);
    this.connectionMonitor.onLoadError(error);
    this.callbacks.onError?.(error);
  }

  /**
   * Clean up resources
   */
  public dispose(): void {
    this.webViewRef = null;
    this.callbacks = {};
  }
}
