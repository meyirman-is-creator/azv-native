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
        </PrivacyPolicyProvider>
      </SafeAreaProvider>
    </NotificationProvider>

  );
}
