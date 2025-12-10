import * as Device from 'expo-device';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

export interface DeviceInfo {
  device_id: string | null;
  platform: string;
  model: string;
  os_version: string;
  app_version: string;
  app_type: string;
  last_ip?: string;
  last_lat?: number;
  last_lng?: number;
}

/**
 * Получить уникальный ID устройства
 */
export function getDeviceId(): string | null {
  // Для iOS и Android используем уникальный ID устройства
  if (Platform.OS === 'ios') {
    return Device.osInternalBuildId || null;
  } else if (Platform.OS === 'android') {
    return Device.osInternalBuildId || null;
  }
  return null;
}

/**
 * Получить информацию о платформе
 */
export function getPlatform(): string {
  return Platform.OS; // 'ios' or 'android'
}

/**
 * Получить модель устройства
 */
export function getDeviceModel(): string {
  return Device.modelName || Device.deviceName || 'Unknown';
}

/**
 * Получить версию ОС
 */
export function getOsVersion(): string {
  return `${Platform.OS} ${Device.osVersion || 'Unknown'}`;
}

/**
 * Получить версию приложения из app.json
 */
export function getAppVersion(): string {
  return Constants.expoConfig?.version || '3.0.30';
}

/**
 * Получить тип приложения
 */
export function getAppType(): string {
  return 'mobile-native'; // или 'mobile-ios', 'mobile-android'
}

/**
 * Получить IP адрес устройства
 */
export async function getIpAddress(): Promise<string | null> {
  try {
    const response = await fetch('https://api.ipify.org?format=json', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    if (!response.ok) {
      console.log('⚠️ Failed to get IP address');
      return null;
    }
    
    const data = await response.json();
    return data.ip || null;
  } catch (error) {
    console.error('❌ Error getting IP address:', error);
    return null;
  }
}

/**
 * Получить текущие координаты устройства
 */
export async function getCurrentLocation(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    // Проверяем разрешение на геолокацию
    const { status } = await Location.getForegroundPermissionsAsync();
    
    if (status !== 'granted') {
      console.log('📍 Location permission not granted');
      return null;
    }

    // Получаем текущую позицию
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  } catch (error) {
    console.error('❌ Error getting location:', error);
    return null;
  }
}

/**
 * Получить полную информацию об устройстве
 */
export async function getDeviceInfo(): Promise<DeviceInfo> {
  // Получаем IP адрес и координаты параллельно
  const [ipAddress, location] = await Promise.all([
    getIpAddress(),
    getCurrentLocation(),
  ]);

  return {
    device_id: getDeviceId(),
    platform: getPlatform(),
    model: getDeviceModel(),
    os_version: getOsVersion(),
    app_version: getAppVersion(),
    app_type: getAppType(),
    last_ip: ipAddress || undefined,
    last_lat: location?.latitude,
    last_lng: location?.longitude,
  };
}

