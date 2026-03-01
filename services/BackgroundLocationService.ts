import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import type { TaskManagerTaskBody } from "expo-task-manager";
import { AppConstants } from "../constants/AppConstants";
import { AppState, AppStateStatus, Platform } from "react-native";
import Constants from "expo-constants";

const LOCATION_TASK_NAME = "BACKGROUND_LOCATION_SEND";

// Кэшируем URL при загрузке модуля, чтобы background task имел его в headless-режиме
const DEVICE_LOCATION_URL =
  `${AppConstants.apiBaseUrl.replace(/\/$/, "")}${(AppConstants as { deviceLocationEndpoint?: string }).deviceLocationEndpoint ?? "/device/location"}`;

function getDeviceLocationUrl(): string {
  return DEVICE_LOCATION_URL;
}

if (Platform.OS === "ios" || Platform.OS === "android") {
  TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: TaskManagerTaskBody) => {
    if (error) {
      console.warn("[BackgroundLocation] task error:", error.message, error.code);
      return;
    }
    const loc = (data as { locations?: Array<{ coords: { latitude: number; longitude: number; accuracy?: number }; timestamp: number }> })?.locations?.[0];
    if (loc?.coords) {
      const url = DEVICE_LOCATION_URL;
      const appVersion = Constants.expoConfig?.version ?? "unknown";
      try {
        await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: Number(loc.coords.latitude),
            longitude: Number(loc.coords.longitude),
            accuracy: loc.coords.accuracy != null ? Number(loc.coords.accuracy) : null,
            timestamp: Math.round(Number(loc.timestamp)) || 0,
            device_id: null,
            app_version: appVersion ?? null,
          }),
        });
      } catch (e) {
        console.warn("[BackgroundLocation] task POST error:", e);
      }
    }
  });
}

export interface BackgroundLocationServiceState {
  isRunning: boolean;
  hasPermission: boolean;
}

/**
 * Запрос разрешения на геолокацию в фоне и запуск отправки местоположения каждые 5 секунд.
 * В фоне используется startLocationUpdatesAsync (iOS/Android), в foreground — интервал + getCurrentPositionAsync.
 */
class BackgroundLocationServiceClass {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private appStateSubscription: { remove: () => void } | null = null;
  private isRunning = false;
  private foregroundIntervalMs = AppConstants.backgroundLocationIntervalMs ?? 5000;

  private async sendLocationToBackend(
    latitude: number,
    longitude: number,
    accuracy?: number,
    timestamp?: number
  ): Promise<void> {
    const url = getDeviceLocationUrl();
    const appVersion = Constants.expoConfig?.version ?? "unknown";
    const body = {
      latitude: Number(latitude),
      longitude: Number(longitude),
      accuracy: accuracy != null ? Number(accuracy) : null,
      timestamp: Math.round((timestamp ?? Date.now()) / 1) | 0,
      device_id: null as string | null,
      app_version: appVersion ?? null,
    };
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        console.log("[BackgroundLocation] Sent:", latitude.toFixed(5), longitude.toFixed(5));
      } else {
        console.warn("[BackgroundLocation] POST failed:", res.status);
      }
    } catch (e) {
      console.warn("[BackgroundLocation] POST error:", e);
    }
  }

  /**
   * Запросить разрешение на геолокацию в фоне (и в foreground, если ещё нет).
   */
  async requestBackgroundPermission(): Promise<boolean> {
    try {
      const foreground = await Location.getForegroundPermissionsAsync();
      if (foreground.status !== "granted") {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return false;
      }

      if (Platform.OS === "android") {
        const background = await Location.getBackgroundPermissionsAsync();
        if (background.status !== "granted") {
          const { status } = await Location.requestBackgroundPermissionsAsync();
          if (status !== "granted") {
            console.warn("[BackgroundLocation] Background permission denied");
            return false;
          }
        }
      }

      return true;
    } catch (e) {
      console.error("[BackgroundLocation] requestBackgroundPermission error:", e);
      return false;
    }
  }

  /**
   * Запуск: сначала подписка на нативные location updates (для фона), затем интервал для foreground.
   */
  async start(): Promise<boolean> {
    if (this.isRunning) return true;

    const hasPermission = await this.requestBackgroundPermission();
    if (!hasPermission) return false;

    this.isRunning = true;

    // 1. Сначала запускаем нативные location updates — в фоне только они доставляют события
    if (Platform.OS === "ios" || Platform.OS === "android") {
      try {
        await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: this.foregroundIntervalMs,
          distanceInterval: 5,
          showsBackgroundLocationIndicator: true,
          foregroundService: Platform.OS === "android"
            ? {
                notificationTitle: "AZV Motors",
                notificationBody: "Отправка местоположения для безопасности аренды",
                killServiceOnDestroy: false,
              }
            : undefined,
        });
        console.log("[BackgroundLocation] startLocationUpdatesAsync OK (background will use this)");
      } catch (e) {
        console.warn("[BackgroundLocation] startLocationUpdatesAsync error:", e);
      }
    }

    const tick = async () => {
      try {
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        await this.sendLocationToBackend(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy ?? undefined,
          position.timestamp
        );
      } catch (e) {
        console.warn("[BackgroundLocation] getCurrentPosition error:", e);
      }
    };

    await tick();
    this.intervalId = setInterval(tick, this.foregroundIntervalMs);

    this.appStateSubscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active" && this.isRunning) {
        tick();
      }
    });

    return true;
  }

  stop(): void {
    if (this.intervalId != null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.appStateSubscription?.remove();
    this.appStateSubscription = null;
    this.isRunning = false;
    Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME).then((started: boolean) => {
      if (started) Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => {});
    }).catch(() => {});
  }

  getState(): BackgroundLocationServiceState {
    return {
      isRunning: this.isRunning,
      hasPermission: true,
    };
  }
}

export const BackgroundLocationService = new BackgroundLocationServiceClass();
