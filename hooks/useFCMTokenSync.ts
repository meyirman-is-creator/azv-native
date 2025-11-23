import { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { FirebaseMessagingService } from "../services/FirebaseMessagingService";
import { WebViewService } from "../services/WebViewService";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Hook для автоматической генерации и синхронизации FCM токена с бэкендом
 * 
 * Генерирует FCM токен на стороне Native (React Native + Firebase)
 * Отправляет токен на бэкенд:
 * - При первом запуске приложения (после получения access_token)
 * - При каждом возвращении приложения в активное состояние
 * - При получении нового токена от Firebase
 * 
 * @returns {object} { syncTokenToBackend, initializeFCM }
 */
export const useFCMTokenSync = () => {
  const appState = useRef(AppState.currentState);
  const lastSyncRef = useRef<number>(0);
  const syncInProgressRef = useRef<boolean>(false);
  const fcmInitializedRef = useRef<boolean>(false);

  /**
   * Инициализировать Firebase и сгенерировать FCM токен
   */
  const initializeFCM = async () => {
    try {
      if (fcmInitializedRef.current) {
        console.log("🔥 [FCM INIT] Firebase уже инициализирован");
        return;
      }

      console.log("🔥 [FCM INIT] Инициализация Firebase и генерация FCM токена...");
      
      const firebaseService = FirebaseMessagingService.getInstance();
      
      // Инициализировать Firebase Messaging
      await firebaseService.init();
      
      fcmInitializedRef.current = true;
      console.log("✅ [FCM INIT] Firebase успешно инициализирован");

      // Получить токен сразу после инициализации
      const fcmToken = firebaseService.getCurrentToken();
      if (fcmToken) {
        console.log("✅ [FCM INIT] FCM токен сгенерирован:", fcmToken.substring(0, 20) + "...");
        
        // Сохранить токен локально
        await AsyncStorage.setItem("fcm_token_native", fcmToken);
        
        // Попытаться отправить токен на бэкенд, если есть access_token
        // Используем forceSync = false, так как это обычная инициализация
        syncTokenToBackend(false);
      } else {
        console.log("⏳ [FCM INIT] FCM токен еще генерируется...");
      }

    } catch (error) {
      console.error("❌ [FCM INIT] Ошибка при инициализации Firebase:", error);
    }
  };

  /**
   * Отправить FCM токен на бэкенд
   */
  const syncTokenToBackend = async (forceSync: boolean = false) => {
    try {
      // Предотвратить множественные одновременные вызовы
      if (syncInProgressRef.current) {
        console.log("🔄 [FCM SYNC] Синхронизация уже выполняется, пропускаем...");
        return;
      }

      // Дебаунс: не отправлять чаще, чем раз в 30 секунд (если не форсируем)
      // При forceSync = true всегда отправляем токен (например, при перезаходе в приложение)
      const now = Date.now();
      if (!forceSync && now - lastSyncRef.current < 30000) {
        console.log("🔄 [FCM SYNC] Слишком частые запросы, пропускаем...");
        return;
      }
      
      if (forceSync) {
        console.log("🔄 [FCM SYNC] Принудительная синхронизация (перезаход в приложение)...");
      }

      syncInProgressRef.current = true;
      lastSyncRef.current = now;

      console.log("🔄 [FCM SYNC] Начинаем синхронизацию FCM токена...");

      const firebaseService = FirebaseMessagingService.getInstance();
      const webViewService = WebViewService.getInstance();

      // Получить текущий FCM токен (сгенерированный Native)
      let fcmToken = firebaseService.getCurrentToken();
      
      // Если токена нет, попробовать получить из AsyncStorage
      if (!fcmToken) {
        const storedToken = await AsyncStorage.getItem("fcm_token_native");
        fcmToken = storedToken || undefined;
      }
      
      if (!fcmToken) {
        console.log("⏳ [FCM SYNC] FCM токен еще не сгенерирован, инициализируем Firebase...");
        await initializeFCM();
        fcmToken = firebaseService.getCurrentToken();
        
        if (!fcmToken) {
          console.log("❌ [FCM SYNC] Не удалось получить FCM токен после инициализации");
          syncInProgressRef.current = false;
          return;
        }
      }

      console.log("🔑 [FCM SYNC] Native FCM токен:", fcmToken.substring(0, 20) + "...");

      // Получить access token из AsyncStorage или WebView
      let accessToken = await AsyncStorage.getItem("access_token");
      
      if (!accessToken) {
        console.log("🔍 [FCM SYNC] Access token не найден в AsyncStorage, запрашиваем из WebView...");
        // Попробовать получить из WebView
        await webViewService.requestAccessTokenFromWebView();
        
        // Подождать и попробовать несколько раз (WebView может загружаться)
        for (let attempt = 0; attempt < 5; attempt++) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          accessToken = await AsyncStorage.getItem("access_token");
          if (accessToken) {
            console.log(`✅ [FCM SYNC] Access token получен с попытки ${attempt + 1}`);
            break;
          }
        }
      }

      if (!accessToken) {
        console.log("⏳ [FCM SYNC] Access token не доступен, пользователь не авторизован. Пропускаем...");
        syncInProgressRef.current = false;
        return;
      }

      console.log("🔐 [FCM SYNC] Access token получен:", accessToken.substring(0, 10) + "...");
      console.log("📤 [FCM SYNC] Отправляем FCM токен на бэкенд...");
      console.log("   FCM Token:", fcmToken.substring(0, 30) + "...");
      console.log("   Access Token:", accessToken.substring(0, 30) + "...");

      // Отправить Native FCM токен на бэкенд
      const success = await webViewService.sendFCMTokenToBackend(fcmToken);

      if (success) {
        console.log("✅ [FCM SYNC] Native FCM токен успешно отправлен на бэкенд");
        await AsyncStorage.setItem("last_fcm_sync", now.toString());
        await AsyncStorage.setItem("fcm_token_sent", fcmToken);
      } else {
        console.log("❌ [FCM SYNC] Не удалось отправить FCM токен на бэкенд");
      }

    } catch (error) {
      console.error("❌ [FCM SYNC] Ошибка при синхронизации токена:", error);
    } finally {
      syncInProgressRef.current = false;
    }
  };

  useEffect(() => {
    console.log("🎯 [FCM HOOK] Инициализация хука...");
    
    // 1. Инициализировать Firebase и сгенерировать токен СРАЗУ
    const initTimer = setTimeout(() => {
      console.log("🔥 [FCM HOOK] Запуск инициализации Firebase...");
      initializeFCM();
    }, 1000); // 1 секунда после запуска приложения

    // 2. Первая синхронизация с бэкендом (после того как Firebase инициализирован)
    const syncTimer = setTimeout(() => {
      console.log("🔄 [FCM HOOK] Запуск первой синхронизации с бэкендом...");
      syncTokenToBackend(true); // forceSync = true
    }, 4000); // 4 секунды после запуска (даем время Firebase)

    // 3. Слушать изменения состояния приложения
    const subscription = AppState.addEventListener(
      "change",
      (nextAppState: AppStateStatus) => {
        console.log(
          `📱 [FCM HOOK] AppState изменился: ${appState.current} → ${nextAppState}`
        );

        // Когда приложение возвращается в активное состояние
        if (
          appState.current.match(/inactive|background/) &&
          nextAppState === "active"
        ) {
          console.log("🔄 [FCM HOOK] Приложение вернулось в фокус, синхронизируем токен...");
          
          // Сначала проверим, инициализирован ли Firebase
          if (!fcmInitializedRef.current) {
            console.log("🔥 [FCM HOOK] Firebase не инициализирован, инициализируем...");
            initializeFCM().then(() => {
              // После инициализации синхронизируем с forceSync = true
              // Увеличиваем задержку, чтобы WebView успел загрузиться и отправить access token
              setTimeout(() => {
                console.log("🔄 [FCM HOOK] Запуск синхронизации после инициализации Firebase...");
                syncTokenToBackend(true); // forceSync = true для перезахода в приложение
              }, 2000); // 2 секунды для загрузки WebView
            });
          } else {
            // Firebase уже инициализирован, синхронизируем с forceSync = true
            // Увеличиваем задержку, чтобы WebView успел загрузиться и отправить access token
            setTimeout(() => {
              console.log("🔄 [FCM HOOK] Запуск синхронизации при перезаходе в приложение...");
              syncTokenToBackend(true); // forceSync = true для перезахода в приложение
            }, 2000); // 2 секунды для загрузки WebView
          }
        }

        appState.current = nextAppState;
      }
    );

    // Очистка при размонтировании
    return () => {
      clearTimeout(initTimer);
      clearTimeout(syncTimer);
      subscription.remove();
      console.log("🧹 [FCM HOOK] Хук размонтирован, очистка завершена");
    };
  }, []); // Пустой массив зависимостей - выполнится только при монтировании

  return {
    syncTokenToBackend, // Экспортируем функцию для ручного вызова
    initializeFCM, // Экспортируем функцию инициализации
  };
};

