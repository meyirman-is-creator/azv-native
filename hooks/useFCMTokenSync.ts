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
 * - Каждые 30 секунд (поллинг)
 * - При смене аккаунта (когда меняется access_token)
 * 
 * @returns {object} { syncTokenToBackend, initializeFCM }
 */
export const useFCMTokenSync = () => {
  const appState = useRef(AppState.currentState);
  const lastSyncRef = useRef<number>(0);
  const syncInProgressRef = useRef<boolean>(false);
  const fcmInitializedRef = useRef<boolean>(false);
  const pollingIntervalRef = useRef<number | null>(null);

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
  const syncTokenToBackend = async () => {
    try {
      // Предотвратить множественные одновременные вызовы
      if (syncInProgressRef.current) {
        console.log("🔄 [FCM SYNC] Синхронизация уже выполняется, пропускаем...");
        return;
      }

      syncInProgressRef.current = true;
      const now = Date.now();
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
        console.log("⏳ [FCM SYNC] FCM токен еще не сгенерирован");
        syncInProgressRef.current = false;
        return;
      }

      console.log("🔑 [FCM SYNC] Native FCM токен:", fcmToken.substring(0, 20) + "...");

      // Получить access token из AsyncStorage
      let accessToken = await AsyncStorage.getItem("access_token");

      if (!accessToken) {
        console.log("⏳ [FCM SYNC] Access token не доступен, пользователь не авторизован. Пропускаем...");
        syncInProgressRef.current = false;
        return;
      }

      console.log("🔐 [FCM SYNC] Access token получен:", accessToken.substring(0, 10) + "...");
      console.log("📤 [FCM SYNC] Отправляем FCM токен на бэкенд...");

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
      syncTokenToBackend();
    }, 4000); // 4 секунды после запуска (даем время Firebase и access token)

    // 3. Настроить поллинг каждые 30 секунд
    pollingIntervalRef.current = setInterval(() => {
      console.log("⏰ [FCM POLLING] Периодическая отправка токена (каждые 30 сек)...");
      syncTokenToBackend();
    }, 30000); // 30 секунд

    console.log("✅ [FCM HOOK] Поллинг настроен: отправка каждые 30 секунд");

    // Очистка при размонтировании
    return () => {
      clearTimeout(initTimer);
      clearTimeout(syncTimer);
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        console.log("🧹 [FCM HOOK] Поллинг остановлен");
      }
      console.log("🧹 [FCM HOOK] Хук размонтирован, очистка завершена");
    };
  }, []); // Пустой массив зависимостей - выполнится только при монтировании

  return {
    syncTokenToBackend, // Экспортируем функцию для ручного вызова
    initializeFCM, // Экспортируем функцию инициализации
  };
};

