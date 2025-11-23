import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from "react";
import * as Notifications from "expo-notifications";
import { registerForPushNotificationsAsync } from "../utils/registerForPushNotificationsAsync";

// Типы для подписок - используем тип возвращаемый методами Notifications
type NotificationSubscription = ReturnType<typeof Notifications.addNotificationReceivedListener>;
type NotificationResponseSubscription = ReturnType<typeof Notifications.addNotificationResponseReceivedListener>;

// Типы для контекста
interface NotificationContextType {
  expoPushToken: string | null;
  notification: Notifications.Notification | null;
  notificationResponse: Notifications.NotificationResponse | null;
  error: string | null;
}

// Создание контекста
const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

// Hook для использования контекста
export const useNotificationContext = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      "useNotificationContext must be used within a NotificationProvider"
    );
  }
  return context;
};

// Props для провайдера
interface NotificationProviderProps {
  children: ReactNode;
}

// Провайдер контекста уведомлений
export const NotificationProvider: React.FC<NotificationProviderProps> = ({
  children,
}) => {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [notification, setNotification] =
    useState<Notifications.Notification | null>(null);
  const [notificationResponse, setNotificationResponse] =
    useState<Notifications.NotificationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ссылки на подписки для очистки
  const notificationListener = useRef<NotificationSubscription | null>(null);
  const responseListener = useRef<NotificationResponseSubscription | null>(null);

  useEffect(() => {
    // Регистрация устройства для получения push-уведомлений
    registerForPushNotificationsAsync()
      .then((token: string | undefined) => {
        if (token) {
          setExpoPushToken(token);
          console.log("📱 Expo Push Token:", token);
        }
      })
      .catch((err: Error) => {
        console.error("❌ Error registering for push notifications:", err);
        setError(err.message || "Failed to register for push notifications");
      });

    // Слушатель для уведомлений, полученных когда приложение открыто (foreground)
    // Этот слушатель вызывается, когда уведомление получено, пока приложение работает
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log("📬 Notification received while app is running");
        console.log("Notification:", notification);
        setNotification(notification);
      });

    // Слушатель для ответов на уведомления (когда пользователь взаимодействует с уведомлением)
    // Этот слушатель вызывается, когда пользователь нажимает на уведомление или взаимодействует с ним
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        console.log("👆 User interacted with notification");
        console.log("Response:", response);
        setNotificationResponse(response);
        // Также устанавливаем notification из response для удобства доступа
        setNotification(response.notification);
      });

    // Очистка подписок при размонтировании компонента
    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, []);

  const value: NotificationContextType = {
    expoPushToken,
    notification,
    notificationResponse,
    error,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};

