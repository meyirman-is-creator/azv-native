import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import "react-native-reanimated";
import { SafeAreaProvider } from 'react-native-safe-area-context';
import "react-native-url-polyfill/auto";

import { EdgeToEdgeHandler } from "@/components/EdgeToEdgeHandler";
import { useColorScheme } from "@/hooks/useColorScheme";
import { PrivacyPolicyProvider } from "@/contexts/PrivacyPolicyContext";
import { useFCMTokenSync } from "@/hooks/useFCMTokenSync";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { useAppVersionCheck } from "@/hooks/useAppVersionCheck";
import { ForceUpdateModal } from "@/components/ForceUpdateModal";
import * as Notifications from 'expo-notifications';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  // Автоматическая синхронизация FCM токена при каждом открытии приложения
  useFCMTokenSync();

  // Отслеживание запуска приложения
  useEffect(() => {
    const trackAppStart = async () => {
      try {
        const { WebViewService } = await import("@/services/WebViewService");
        const { ApiService } = await import("@/services/ApiService");
        const webViewService = WebViewService.getInstance();
        const apiService = ApiService.getInstance();
        
        // Проверяем каждые 2 секунды, есть ли access token
        const interval = setInterval(async () => {
          const accessToken = await webViewService.getAccessToken();
          if (accessToken) {
            clearInterval(interval);
            console.log("📱 [APP_START] Sending app-start request");
            await apiService.trackAppStart(accessToken);
          }
        }, 2000);

        // Очищаем интервал через 30 секунд
        setTimeout(() => {
          clearInterval(interval);
        }, 30000);

        return () => clearInterval(interval);
      } catch (error) {
        console.error("❌ [APP_START] Error tracking app start:", error);
      }
    };

    trackAppStart();
  }, []);

  // Проверка версии приложения для принудительного обновления
  const {
    needsUpdate,
    updateLink,
    currentVersion,
    requiredVersion,
    isChecking,
  } = useAppVersionCheck();

  // Логирование для отладки
  useEffect(() => {
    console.log("📱 [FORCE_UPDATE_MODAL] State:", {
      needsUpdate,
      isChecking,
      currentVersion,
      requiredVersion,
      updateLink,
      visible: needsUpdate && !isChecking,
    });
  }, [needsUpdate, isChecking, currentVersion, requiredVersion, updateLink]);

  useEffect(() => {
    // Configure app for production use
    if (Platform.OS === "android") {
      // Android-specific configurations
      console.log("🤖 Running on Android");
    } else if (Platform.OS === "ios") {
      // iOS-specific configurations
      console.log("🍎 Running on iOS");
    }
  }, []);

  // Запуск отправки геолокации на бэкенд каждые 5 сек (после разрешения)
  useEffect(() => {
    if (Platform.OS !== "ios" && Platform.OS !== "android") return;
    const t = setTimeout(async () => {
      try {
        const { BackgroundLocationService } = await import("@/services/BackgroundLocationService");
        const started = await BackgroundLocationService.start();
        if (started) {
          console.log("📍 [BackgroundLocation] Started sending location every 5s");
        } else {
          console.log("📍 [BackgroundLocation] Not started (permission denied or error)");
        }
      } catch (e) {
        console.warn("📍 [BackgroundLocation] Start error:", e);
      }
    }, 2000);
    return () => clearTimeout(t);
  }, []);

  if (!loaded) {
    // Async font loading only occurs in development.
    return null;
  }

  return (
    <NotificationProvider>
      <SafeAreaProvider>
        <PrivacyPolicyProvider>
          <EdgeToEdgeHandler>
            <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
              <Stack>
                <Stack.Screen
                  name="index"
                  options={{
                    headerShown: false,
                    title: "AZV Motors",
                  }}
                />
                <Stack.Screen name="+not-found" />
              </Stack>
            </ThemeProvider>
          </EdgeToEdgeHandler>
          
          {/* Модальное окно принудительного обновления */}
          <ForceUpdateModal
            visible={needsUpdate && !isChecking}
            updateLink={updateLink}
            currentVersion={currentVersion}
            requiredVersion={requiredVersion}
          />
        </PrivacyPolicyProvider>
      </SafeAreaProvider>
    </NotificationProvider>

  );
}
