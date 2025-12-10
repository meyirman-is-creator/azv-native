import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// setNotificationHandler moved to _layout.tsx to avoid duplicate registration

async function sendPushNotification(expoPushToken: string) {
  const message = {
    to: expoPushToken,
    sound: 'default',
    title: 'Original Title',
    body: 'And here is the body!',
    data: { someData: 'goes here' },
  };

  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(message),
  });
}


function getErrorMessage(error: unknown): string {
  const errorString = String(error);
  
  // Проверяем на ошибки сервера (503, 502, 500)
  if (errorString.includes('503') || errorString.includes('502') || errorString.includes('500')) {
    return 'Сервис уведомлений временно недоступен. Попробуйте позже.';
  }
  
  // Проверяем на сетевые ошибки
  if (errorString.includes('upstream connect error') || 
      errorString.includes('connection termination') ||
      errorString.includes('network') ||
      errorString.includes('timeout')) {
    return 'Проблема с подключением к серверу. Проверьте интернет-соединение.';
  }
  
  // Для других ошибок возвращаем общее сообщение
  return 'Не удалось зарегистрировать устройство для уведомлений.';
}

export async function registerForPushNotificationsAsync(retries: number = 3): Promise<string | undefined> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  if (!Device.isDevice) {
    console.warn('⚠️ Push notifications require a physical device');
    return undefined;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  
  if (finalStatus !== 'granted') {
    console.warn('⚠️ Permission not granted for push notifications');
    return undefined;
  }
  
  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) {
    console.error('❌ Project ID not found');
    return undefined;
  }
  
  // Retry логика для временных ошибок сервера
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const pushTokenString = (
        await Notifications.getExpoPushTokenAsync({
          projectId,
        })
      ).data;
      console.log('✅ Expo push token received:', pushTokenString);
      return pushTokenString;
    } catch (e: unknown) {
      lastError = e;
      const errorString = String(e);
      
      // Если это временная ошибка сервера (503, 502, 500) и есть попытки - повторяем
      const isTemporaryError = errorString.includes('503') || 
                               errorString.includes('502') || 
                               errorString.includes('500') ||
                               errorString.includes('upstream connect error');
      
      if (isTemporaryError && attempt < retries) {
        const delay = attempt * 1000; // Увеличиваем задержку с каждой попыткой
        console.warn(`⚠️ Temporary server error, retrying in ${delay}ms (attempt ${attempt}/${retries})...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      // Если это не временная ошибка или закончились попытки - логируем и возвращаем undefined
      const userMessage = getErrorMessage(e);
      console.error('❌ Error getting Expo push token:', errorString);
      console.warn('ℹ️ User message:', userMessage);
      
      // Не показываем alert для временных ошибок сервера - они не критичны
      // Приложение может работать без push-токена
      return undefined;
    }
  }
  
  // Если все попытки исчерпаны
  const userMessage = getErrorMessage(lastError);
  console.error('❌ Failed to get Expo push token after', retries, 'attempts');
  console.warn('ℹ️ User message:', userMessage);
  return undefined;
}
