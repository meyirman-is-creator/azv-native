import { useFocusEffect } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  AppStateStatus,
  BackHandler,
  StyleSheet,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { AppConstants } from "../constants/AppConstants";

// Мост «веб → нативные вибрации».
//
// Веб может тригерить двумя способами:
//   1) Явное сообщение через bridge:
//      window.ReactNativeWebView.postMessage(JSON.stringify({
//        t: "haptic", kind: "<one-of>"
//      }))
//   2) Удобный шорткат-объект, инжектится нативкой ДО загрузки страницы:
//      window.AZVHaptics.impact("medium")
//      window.AZVHaptics.notify("success")
//      window.AZVHaptics.select()
//      В обычном браузере window.AZVHaptics отсутствует — веб-код
//      делает `window.AZVHaptics?.impact('medium')` и работает без no-op.
//
// Поддерживаемые kind в bridge-сообщении:
//   impactLight | impactMedium | impactHeavy — тактильные тапы (кнопки, свайпы);
//   notificationSuccess | notificationWarning | notificationError — статусы;
//   selection — «щелчок» выбора (переключатели, слайдеры).
//
// Никогда не бросает: haptics — UX-polish, тихое поглощение ошибок норм.
async function triggerHaptic(kind: string): Promise<void> {
  try {
    switch (kind) {
      case "impactLight":
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case "impactMedium":
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case "impactHeavy":
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case "notificationSuccess":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case "notificationWarning":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case "notificationError":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      case "selection":
        await Haptics.selectionAsync();
        break;
      default:
        // Неизвестный kind — тихий лёгкий тап, лучше чем no-op на опечатку.
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    /* ignore */
  }
}

// Инжектится в веб-контекст ДО первой загрузки страницы (см. проп
// `injectedJavaScriptBeforeContentLoaded` у WebView). Определяет
// `window.AZVHaptics` со всеми kind'ами, чтобы фронту не пришлось
// писать свой postMessage-хелпер. Все методы возвращают void и
// молча падают, если bridge недоступен.
const AZV_HAPTICS_INJECTED = `
(function () {
  try {
    if (typeof window === 'undefined' || window.AZVHaptics) return;
    function send(kind) {
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'haptic', kind: kind }));
        }
      } catch (e) {}
    }
    window.AZVHaptics = {
      impact: function (strength) {
        var s = String(strength || 'light').toLowerCase();
        var kind = 'impactLight';
        if (s === 'medium') kind = 'impactMedium';
        else if (s === 'heavy') kind = 'impactHeavy';
        send(kind);
      },
      notify: function (type) {
        var t = String(type || 'success').toLowerCase();
        var kind = 'notificationSuccess';
        if (t === 'warning') kind = 'notificationWarning';
        else if (t === 'error') kind = 'notificationError';
        send(kind);
      },
      select: function () { send('selection'); },
      raw: send,
    };
  } catch (e) {}
})();
true;
`;
import { CameraProvider, useCamera } from "../contexts/CameraContext";
import { usePrivacyPolicy } from "../contexts/PrivacyPolicyContext";
import { FirebaseMessagingService } from "../services/FirebaseMessagingService";
import { WebViewService, setCameraContext } from "../services/WebViewService";
import { CarViewTrackingService } from "../services/CarViewTrackingService";
import { CameraWrapper } from "./CameraWrapper";
import { ConnectionManagerWrapper } from "./ConnectionManagerWrapper";
import { SplashScreen } from "./SplashScreen";

interface AZVWebViewProps {
  onError?: (error: any) => void;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
}

const AZVWebViewInner: React.FC<AZVWebViewProps> = ({
  onError,
  onLoadStart,
  onLoadEnd,
}) => {
  const cameraContext = useCamera();
  const { showPrivacyPolicy } = usePrivacyPolicy();

  // Set camera context in WebViewService
  useEffect(() => {
    setCameraContext(cameraContext);
  }, [cameraContext]);

  // Set privacy policy callback in WebViewService
  useEffect(() => {
    const webViewService = WebViewService.getInstance();
    webViewService.setCallbacks({
      onOpenPrivacyPolicy: () => {
        showPrivacyPolicy();
      },
    });
  }, [showPrivacyPolicy]);

  const webViewRef = useRef<WebView>(null);
  const webViewService = WebViewService.getInstance();
  const firebaseService = FirebaseMessagingService.getInstance();
  const carViewTrackingService = CarViewTrackingService.getInstance();
  const [isLoading, setIsLoading] = useState(true);
  const [splashAnimationCompleted, setSplashAnimationCompleted] =
    useState(false);
  const [webViewReady, setWebViewReady] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const pongCounterRef = useRef(0);
  const [webKey, setWebKey] = useState(0);
  const lastReloadRef = useRef(0);
  const reloadAttemptsRef = useRef(0);

  const hardRemount = useCallback(() => {
    setIsLoading(true);
    setWebKey(k => k + 1);
  }, [])

  const softReload = useCallback(() => {
    setIsLoading(true);
    if (webViewRef.current) webViewRef.current.reload();
    else hardRemount();
  }, [hardRemount]);


  const safeReload = useCallback((hard = false) => {
    const now = Date.now();
    if (now - lastReloadRef.current < 1500) return; // дебаунс 1.5s
    lastReloadRef.current = now;
    reloadAttemptsRef.current += 1;

    if (hard || reloadAttemptsRef.current >= 3) {
      reloadAttemptsRef.current = 0;
      hardRemount(); // эскалация после 3 мягких
    } else {
      softReload();
    }
  }, [hardRemount, softReload]);

  const checkIfShouldHideLoading = useCallback(() => {
    if (splashAnimationCompleted && webViewReady) {
      setIsLoading(false);
    }
  }, [splashAnimationCompleted, webViewReady]);

  const onContentProcessDidTerminate = useCallback(() => {
    safeReload(true); // сразу hard
  }, [safeReload]);


// Android: Chromium процесс "render process gone"
  const onRenderProcessGone = useCallback((e: any) => {
    if (e?.nativeEvent?.didCrash) {
      // чаще помогает именно ремоунт
      hardRemount();
    } else {
      softReload();
    }
  }, [hardRemount, softReload]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s: AppStateStatus) => {
      if (s === "active") {
        const before = pongCounterRef.current;
        const token = String(Date.now());

        webViewRef.current?.injectJavaScript(`
        (function(){
          try {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              t:'pong', token:'${token}',
              rs: document.readyState,
              h: document.body ? document.body.offsetHeight : null
            }));
          } catch (e) {}
          true;
        })();
      `);

        setTimeout(() => {
          if (pongCounterRef.current === before) {
            safeReload(); // <- вместо softReload
          }
        }, 1200);
      }
    });
    return () => sub.remove();
  }, [safeReload]);


  useEffect(() => {
    // Initialize Firebase messaging
    const initFirebase = async () => {
      try {
        await firebaseService.init();
        // Set WebView service reference in Firebase service
        firebaseService.setWebViewService(webViewService);
      } catch (error) {
        console.error("Failed to initialize Firebase:", error);
      }
    };

    initFirebase();

    // Start car view tracking
    carViewTrackingService.startTracking();

    // Set up WebView service callbacks
    webViewService.setCallbacks({
      onWebViewReady: () => {
        setWebViewReady(true);
        checkIfShouldHideLoading();
      },
      onLoadStart: (url) => {
        console.log("🔄 Load started:", url);
        onLoadStart?.();
      },
      onLoadEnd: (url) => {
        console.log("✅ Load finished:", url);
        onLoadEnd?.();
      },
      onError: (error) => {
        console.error("❌ WebView error:", error);
        onError?.(error);
      },
    });

    return () => {
      carViewTrackingService.stopTracking();
      webViewService.dispose();
    };
  }, [
    onError,
    onLoadStart,
    onLoadEnd,
    webViewService,
    firebaseService,
    checkIfShouldHideLoading,
  ]);

  // Handle Android back button
  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        if (canGoBack && webViewRef.current) {
          webViewRef.current.goBack();
          return true;
        }
        return false;
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress
      );

      return () => subscription.remove();
    }, [canGoBack])
  );

  useEffect(() => {
    checkIfShouldHideLoading();
  }, [checkIfShouldHideLoading]);

  const handleSplashAnimationComplete = useCallback(() => {
    setSplashAnimationCompleted(true);
  }, []);

  const handleWebViewLoadStart = useCallback(() => {
    webViewService.handleLoadStart(AppConstants.baseUrl);
  }, [webViewService]);

  const handleWebViewLoadEnd = useCallback(() => {
    reloadAttemptsRef.current = 0;
    webViewService.handleLoadEnd(AppConstants.baseUrl);
  }, [webViewService]);


  const handleWebViewError = useCallback(
    (error: any) => {
      console.error("WebView error:", error);
      webViewService.handleError(error);

      Alert.alert(
        "Connection Error",
        "Failed to load the application. Please check your internet connection and try again.",
        [
          {
            text: "Retry",
            onPress: () => {
              webViewRef.current?.reload();
            },
          },
        ]
      );
    },
    [webViewService]
  );

  const handleMessage = useCallback(
    (event: any) => {
      const raw = event.nativeEvent.data;
      try {
        const data = JSON.parse(raw);
        if (data?.t === "pong") {
          pongCounterRef.current++;
          return; // страница жива — дальше ничего не делаем
        }
        if (data?.t === "haptic") {
          // fire-and-forget: не блокируем поток сообщений
          void triggerHaptic(typeof data.kind === "string" ? data.kind : "impactLight");
          return;
        }
      } catch {}
      // остальное — как было
      webViewService.handleWebViewMessage(raw);
    },
    [webViewService]
  );

  const handleNavigationStateChange = useCallback((navState: any) => {
    setCanGoBack(navState.canGoBack);
  }, []);

  const onHttpError = useCallback((e: any) => {
    const status = e?.nativeEvent?.statusCode;
    if (status >= 500 || status === 0) {
      safeReload();
    } // 401/403/404 оставляем приложению
  }, [safeReload]);


  const handleShouldStartLoadWithRequest = useCallback(
    (request: any): boolean => {
      return webViewService.handleNavigationRequest(request.url);
    },
    [webViewService]
  );

  // Set WebView reference when component mounts
  useEffect(() => {
    if (webViewRef.current) {
      webViewService.setWebViewRef(webViewRef.current);
    }
  }, [webViewService]);

  // Set WebView reference immediately when ref is available
  const setWebViewRef = useCallback(
    (ref: WebView | null) => {
      if (ref) {
        webViewService.setWebViewRef(ref);
      }
    },
    [webViewService]
  );

  const handleWebViewReload = useCallback(() => {
    safeReload(true);
  }, [safeReload]);

  // Handle geolocation permission requests from WebView
  const handleGeolocationPermission = useCallback(async (event: any) => {
    const origin = event.nativeEvent.origin;
    
    console.log("📍 [GEOLOCATION] Запрос разрешения от:", origin);
    
    // Проверяем, что это наш домен
    const isOurDomain = origin?.includes('azvmotors.kz') || 
                        origin?.includes('localhost') ||
                        origin?.includes('192.168') ||
                        origin?.includes('172.20');
    
    if (!isOurDomain) {
      console.log("❌ [GEOLOCATION] Отклоняем запрос от неизвестного домена");
      event.nativeEvent.callback(origin, false, false);
      return;
    }
    
    // Автоматически разрешаем для нашего домена и запоминаем выбор (retain: true)
    // WebView сам будет кэшировать это разрешение и не будет спрашивать снова
    console.log("✅ [GEOLOCATION] Автоматически разрешаем для нашего домена");
    event.nativeEvent.callback(origin, true, true);
  }, []);

  return (
    <ConnectionManagerWrapper onWebViewReload={handleWebViewReload}>
      <View style={styles.container}>
        <WebView
          key={webKey}
          ref={(ref) => {
            webViewRef.current = ref;
            setWebViewRef(ref);
          }}
          source={{uri: AppConstants.baseUrl}}
          style={styles.webview}
          onLoadStart={handleWebViewLoadStart}
          onLoadEnd={handleWebViewLoadEnd}
          onError={handleWebViewError}
          onHttpError={onHttpError}
          onMessage={handleMessage}
          onNavigationStateChange={handleNavigationStateChange}
          onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
          onGeolocationPermissionsShowPrompt={handleGeolocationPermission}
          injectedJavaScriptBeforeContentLoaded={AZV_HAPTICS_INJECTED}
          javaScriptEnabled={true}
          onContentProcessDidTerminate={onContentProcessDidTerminate}
          onRenderProcessGone={onRenderProcessGone}
          domStorageEnabled={true}
          startInLoadingState={true}
          scalesPageToFit={false}
          bounces={false}
          scrollEnabled={true}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={true}
          allowsBackForwardNavigationGestures={true}
          allowsLinkPreview={false}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="always"
          thirdPartyCookiesEnabled={true}
          sharedCookiesEnabled={true}
          geolocationEnabled={true}
          userAgent="AZV-React-Native-WebView"
          renderLoading={() => (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#007AFF"/>
            </View>
          )}
          setSupportMultipleWindows={false}
          androidLayerType="hardware"
        />

        {isLoading && (
          <SplashScreen onAnimationComplete={handleSplashAnimationComplete}/>
        )}

        {/* Custom Camera Screen */}
        <CameraWrapper/>
      </View>
    </ConnectionManagerWrapper>
  );
};

const AZVWebView: React.FC<AZVWebViewProps> = (props) => {
  return (
    <CameraProvider>
      <AZVWebViewInner {...props} />
    </CameraProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  webview: {
    flex: 1,
  },
  loadingContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
});

export default AZVWebView;
