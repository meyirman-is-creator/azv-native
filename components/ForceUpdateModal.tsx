import React from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface ForceUpdateModalProps {
  visible: boolean;
  updateLink: string | null;
  currentVersion: string;
  requiredVersion: string | null;
}

export const ForceUpdateModal: React.FC<ForceUpdateModalProps> = ({
  visible,
  updateLink,
  currentVersion,
  requiredVersion,
}) => {
  const insets = useSafeAreaInsets();

  const handleUpdate = async () => {
    if (updateLink) {
      try {
        const canOpen = await Linking.canOpenURL(updateLink);
        if (canOpen) {
          await Linking.openURL(updateLink);
        } else {
          console.error("❌ [FORCE_UPDATE] Cannot open URL:", updateLink);
        }
      } catch (error) {
        console.error("❌ [FORCE_UPDATE] Error opening update link:", error);
      }
    } else {
      // Fallback: открываем App Store или Google Play
      const storeUrl =
        Platform.OS === "ios"
          ? "https://apps.apple.com/app/azv-motors/id6739000000" // Замените на реальный ID
          : "https://play.google.com/store/apps/details?id=kz.azv.motors";

      try {
        await Linking.openURL(storeUrl);
      } catch (error) {
        console.error("❌ [FORCE_UPDATE] Error opening store:", error);
      }
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={() => {
        // Не позволяем закрыть модальное окно
      }}
    >
      <View style={[styles.overlay, { paddingTop: insets.top }]}>
        <View style={styles.modalContainer}>
          <View style={styles.content}>
            <Text style={styles.title}>Требуется обновление</Text>
            <Text style={styles.message}>
              Для продолжения работы необходимо обновить приложение до версии {requiredVersion || "новой"}.
            </Text>
            {currentVersion && (
              <Text style={styles.versionInfo}>
                Текущая версия: {currentVersion}
              </Text>
            )}
            <TouchableOpacity
              style={styles.updateButton}
              onPress={handleUpdate}
              activeOpacity={0.8}
            >
              <Text style={styles.updateButtonText}>Обновить приложение</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: "85%",
    maxWidth: 400,
    backgroundColor: "white",
    borderRadius: 20,
    padding: 0,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  content: {
    padding: 24,
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#191919",
    marginBottom: 16,
    textAlign: "center",
  },
  message: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 12,
    lineHeight: 22,
  },
  versionInfo: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    marginBottom: 24,
  },
  updateButton: {
    backgroundColor: "#000000",
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
  },
  updateButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
});

