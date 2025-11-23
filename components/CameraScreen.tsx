import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  Modal,
  FlatList,
  Image,
  ActivityIndicator,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StencilOverlay } from "./StencilOverlay";
import { StencilConfig } from "../types/StencilTypes";
import * as ImageManipulator from "expo-image-manipulator";

const { width, height } = Dimensions.get("window");

export interface CameraScreenProps {
  minPhotos: number;
  maxPhotos: number;
  cameraType: "back" | "front";
  onPhotosCompleted: (photos: string[]) => void;
  onClose: () => void;
  isVisible: boolean;
  stencil?: StencilConfig;
  photoTitle?: string;
}

export const CameraScreen: React.FC<CameraScreenProps> = ({
  minPhotos,
  maxPhotos,
  cameraType: initialCameraType,
  onPhotosCompleted,
  onClose,
  isVisible,
  stencil,
  photoTitle,
}) => {
  console.log("🔴 CameraScreen рендерится, isVisible:", isVisible);

  const [permission, requestPermission] = useCameraPermissions();
  const [cameraType, setCameraType] = useState<"back" | "front">(
    initialCameraType
  );
  
  const [flashMode, setFlashMode] = useState<"auto" | "on" | "off">("auto");
  const [capturedPhotos, setCapturedPhotos] = useState<string[]>([]);
  const [isCapturing, setIsCapturing] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);

  const cameraRef = useRef<CameraView>(null);
  const insets = useSafeAreaInsets();

  // Трафарет для селфи по умолчанию (изображение контура лица)
  const selfieStencil: StencilConfig = {
    type: "image",
    image: {
      source: require("../assets/images/faceid.png"),
      widthPct: 70,
      offsetYPct: 0,
      guideText: "Разместите лицо в контуре",
    },
  };

  // Трафарет для документов по умолчанию
  const documentStencil: StencilConfig = {
    type: "rect",
    rect: {
      aspect: 1.58,      // Соотношение сторон как у ID карты
      widthPct: 85,      // Ширина 85% от ширины экрана
      borderRadiusPct: 3, // Скругление углов
      offsetYPct: 0,     // По центру экрана
    },
  };

  // Выбираем трафарет: если нет переданного - используем дефолтный
  // Если явно передан stencil (включая type: "none"), используем его
  // Иначе выбираем дефолтный в зависимости от камеры
  const activeStencil = stencil !== undefined
    ? stencil
    : (cameraType === "front" ? selfieStencil : documentStencil);

  console.log("🔴 Camera permissions:", permission);
  console.log("🔴 Camera type:", cameraType);
  console.log("🔴 Active stencil:", activeStencil);
  console.log("🔴 Stencil visible:", !!activeStencil);

  console.log("🔴 CameraScreen permission:", permission);

  useEffect(() => {
    if (isVisible) {
      // Reset state when modal opens
      setCapturedPhotos([]);
      setCameraType(initialCameraType);
      setFlashMode("auto");
    }
  }, [isVisible, initialCameraType]);

  const capturePhoto = async () => {
    if (
      !cameraRef.current ||
      isCapturing ||
      capturedPhotos.length >= maxPhotos
    ) {
      return;
    }

    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1.0, // Максимальное качество без сжатия
        base64: true,
        skipProcessing: true, // Пропускаем обработку для сохранения оригинальных пропорций
      });

      if (photo.base64) {
        let finalPhoto = `data:image/jpeg;base64,${photo.base64}`;
        
        // Если есть прямоугольный трафарет для документов - обрезаем фото
        if (activeStencil && (activeStencil.type === "rect" || activeStencil.type === "rect+circle")) {
          finalPhoto = await cropPhotoByStencil(finalPhoto, photo.width, photo.height);
        }
        
        setCapturedPhotos((prev) => [...prev, finalPhoto]);
      }
    } catch (error) {
      console.error("Error capturing photo:", error);
      Alert.alert("Ошибка", "Не удалось сделать фотографию");
    } finally {
      setIsCapturing(false);
    }
  };

  /**
   * Обрезает фото по прямоугольному трафарету
   */
  const cropPhotoByStencil = async (
    imageUri: string,
    originalWidth: number,
    originalHeight: number
  ): Promise<string> => {
    try {
      if (!activeStencil?.rect) {
        return imageUri;
      }

      // Вычисляем координаты трафарета на экране
      const rect = activeStencil.rect;
      const rectWidth = rect.widthPct ?? 80;
      const rectAspect = rect.aspect ?? 1.58;
      const rectOffsetY = rect.offsetYPct ?? 0;

      // Размеры трафарета на экране
      const stencilWidthPx = (rectWidth / 100) * width;
      const stencilHeightPx = stencilWidthPx / rectAspect;
      const stencilTopPx = (height / 2) + ((rectOffsetY / 100) * height) - (stencilHeightPx / 2);
      const stencilLeftPx = width / 2 - stencilWidthPx / 2;

      // Вычисляем соотношение между размером экрана и размером фото
      const scaleX = originalWidth / width;
      const scaleY = originalHeight / height;

      // Координаты для обрезки в пикселях оригинала
      const originX = Math.max(0, stencilLeftPx * scaleX);
      const originY = Math.max(0, stencilTopPx * scaleY);
      const cropWidth = Math.min(originalWidth - originX, stencilWidthPx * scaleX);
      const cropHeight = Math.min(originalHeight - originY, stencilHeightPx * scaleY);

      console.log("🔍 Cropping photo:", {
        stencilScreen: { left: stencilLeftPx, top: stencilTopPx, width: stencilWidthPx, height: stencilHeightPx },
        stencilPhoto: { originX, originY, cropWidth, cropHeight },
        originalSize: { width: originalWidth, height: originalHeight },
        scale: { scaleX, scaleY }
      });

      // Выполняем обрезку
      const manipResult = await ImageManipulator.manipulateAsync(
        imageUri,
        [
          {
            crop: {
              originX,
              originY,
              width: cropWidth,
              height: cropHeight,
            },
          },
        ],
        {
          compress: 1.0, // Максимальное качество без сжатия
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );

      if (manipResult.base64) {
        return `data:image/jpeg;base64,${manipResult.base64}`;
      }

      return imageUri;
    } catch (error) {
      console.error("Error cropping photo:", error);
      return imageUri;
    }
  };


  const toggleCameraType = () => {
    setCameraType((current) => (current === "back" ? "front" : "back"));
  };

  const toggleFlashMode = () => {
    setFlashMode((current) => {
      switch (current) {
        case "auto":
          return "on";
        case "on":
          return "off";
        case "off":
          return "auto";
        default:
          return "auto";
      }
    });
  };

  const getFlashIcon = () => {
    switch (flashMode) {
      case "auto":
        return "flash-auto";
      case "on":
        return "flash-on";
      case "off":
        return "flash-off";
      default:
        return "flash-auto";
    }
  };

  const deletePhoto = (index: number) => {
    setCapturedPhotos((prev) => prev.filter((_, i) => i !== index));
    setShowPhotoModal(false);
  };

  const showPhotoPreview = (index: number) => {
    setSelectedPhotoIndex(index);
    setShowPhotoModal(true);
  };

  const finishCapture = () => {
    if (capturedPhotos.length < minPhotos) {
      Alert.alert("Ошибка", `Минимум ${minPhotos} фотографий`);
      return;
    }
    onPhotosCompleted(capturedPhotos);
    onClose();
  };

  if (!permission) {
    return <View />;
  }

  if (!permission.granted) {
    return (
      <Modal visible={isVisible} animationType="slide">
        <View style={styles.errorContainer}>
          <MaterialIcons name="camera-alt" size={80} color="#9CA3AF" />
          <Text style={styles.errorTitle}>Проблема с камерой</Text>
          <Text style={styles.errorText}>
            Разрешение на использование камеры не предоставлено
          </Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={requestPermission}
          >
            <Text style={styles.errorButtonText}>Запросить разрешение</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.errorButton} onPress={onClose}>
            <Text style={styles.errorButtonText}>Закрыть</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={isVisible} animationType="slide">
      <StatusBar hidden />
      <View style={styles.container}>
        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing={cameraType}
          flash={flashMode}
        >
          {/* Header */}
          <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
            <TouchableOpacity 
              onPress={() => {
                console.log("🔴 Back button pressed");
                onClose();
              }} 
              style={styles.headerButton}
            >
              <Ionicons name="arrow-back" size={26} color="#191919" />
            </TouchableOpacity>
            <Text style={styles.headerText}>
              мин. {minPhotos} • макс. {maxPhotos} • снято{" "}
              {capturedPhotos.length}
            </Text>
            <View style={styles.headerButton} />
          </View>

          {/* Photo Title */}
          {photoTitle && (
            <View style={styles.photoTitleContainer}>
              <Text style={styles.photoTitleText}>{photoTitle}</Text>
            </View>
          )}

          {/* Photo previews */}
          {capturedPhotos.length > 0 && (
            <View style={styles.photoPreviewContainer}>
              <FlatList
                data={capturedPhotos}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(_, index) => index.toString()}
                renderItem={({ item, index }) => (
                  <TouchableOpacity
                    onPress={() => showPhotoPreview(index)}
                    style={styles.photoPreviewItem}
                  >
                    <Image source={{ uri: item }} style={styles.photoPreview} />
                  </TouchableOpacity>
                )}
              />
            </View>
          )}

          {/* Controls */}
          <View style={[styles.controls, { paddingBottom: insets.bottom + 20 }]}>
            {/* Finish button */}
            {capturedPhotos.length >= minPhotos && (
              <TouchableOpacity
                onPress={finishCapture}
                style={styles.finishButton}
              >
                <Ionicons name="checkmark-circle" size={24} color="white" />
                <Text style={styles.finishButtonText}>Отправить</Text>
              </TouchableOpacity>
            )}

            {/* Camera controls */}
            <View style={styles.cameraControls}>
              {/* Flash button */}
              <TouchableOpacity
                onPress={toggleFlashMode}
                style={styles.controlButton}
              >
                <MaterialIcons name={getFlashIcon()} size={28} color="#191919" />
              </TouchableOpacity>

              {/* Capture button */}
              <TouchableOpacity
                onPress={() => {
                  console.log("🔴 Capture button pressed");
                  capturePhoto();
                }}
                disabled={isCapturing || capturedPhotos.length >= maxPhotos}
              >
                {isCapturing ? (
                  <ActivityIndicator color="#191919" size="large" />
                ) : (
                  <View style={styles.captureButtonInner}>
                    <View style={styles.captureButtonCircle} />
                  </View>
                )}
              </TouchableOpacity>

              {/* Switch camera button */}
              <TouchableOpacity
                onPress={toggleCameraType}
                style={styles.controlButton}
              >
                <Ionicons name="camera-reverse" size={28} color="#191919" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Stencil Overlay - скрываем когда достаточно фото или если type === "none" */}
          <StencilOverlay 
            stencil={activeStencil} 
            visible={!!activeStencil && activeStencil.type !== "none" && capturedPhotos.length < minPhotos} 
          />
        </CameraView>

        {/* Photo modal */}
        <Modal
          visible={showPhotoModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPhotoModal(false)}
        >
          <View style={styles.modalContainer}>
            <Image
              source={{ uri: capturedPhotos[selectedPhotoIndex] }}
              style={styles.modalImage}
              resizeMode="contain"
            />
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowPhotoModal(false)}
            >
              <Ionicons name="close" size={28} color="#191919" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalDeleteButton}
              onPress={() => deletePhoto(selectedPhotoIndex)}
            >
              <Ionicons name="trash" size={26} color="white" />
            </TouchableOpacity>
          </View>
        </Modal>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "black",
  },
  camera: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "rgba(25, 25, 25, 0.85)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.15)",
  },
  headerButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 10,
  },
  headerText: {
    color: "white",
    fontSize: 14,
    fontWeight: "700",
    backgroundColor: "rgba(25, 25, 25, 0.6)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    overflow: "hidden",
    letterSpacing: 0.4,
  },
  photoTitleContainer: {
    position: "absolute",
    top: 100,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: 20,
    zIndex: 5,
  },
  photoTitleText: {
    color: "white",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    backgroundColor: "rgba(25, 25, 25, 0.9)",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
    letterSpacing: 0.5,
  },
  photoPreviewContainer: {
    position: "absolute",
    bottom: 200,
    left: 0,
    right: 0,
    height: 100,
    paddingHorizontal: 20,
  },
  photoPreviewItem: {
    marginRight: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 10,
  },
  photoPreview: {
    width: 80,
    height: 80,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    backgroundColor: "rgba(0, 0, 0, 0.2)",
    resizeMode: "cover",
  },
  controls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 30,
    paddingTop: 20,
    zIndex: 10, // Добавляем z-index для контролов
  },
  finishButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#10B981",
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 30,
    marginBottom: 40,
    alignSelf: "center",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  finishButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 8,
    letterSpacing: 0.5,
  },
  cameraControls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  controlButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 12,
    zIndex: 15,
  },
  captureButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "white",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  captureButtonInner: {
    width: 78,
    height: 78,
    borderRadius: 9999,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 5,
    borderColor: "#FFFFFF",
    backgroundColor: "transparent",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 18,
    zIndex: 20,
  },
  captureButtonCircle: {
    width: 60,
    height: 60,
    borderRadius: 9999,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 10,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000000",
    padding: 20,
  },
  errorTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "white",
    marginTop: 20,
    letterSpacing: 0.5,
  },
  errorText: {
    fontSize: 16,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 10,
    lineHeight: 24,
  },
  errorButton: {
    backgroundColor: "#10B981",
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 30,
    marginTop: 20,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  errorButtonText: {
    color: "white",
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalImage: {
    width: width * 0.95,
    height: height * 0.8,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.1)",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.1)",
    maxWidth: width * 0.95,
    maxHeight: height * 0.8,
  },
  modalCloseButton: {
    position: "absolute",
    bottom: 30,
    right: 30,
    width: 56,
    height: 56,
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    borderWidth: 0,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 12,
  },
  modalDeleteButton: {
    position: "absolute",
    bottom: 30,
    left: 30,
    width: 56,
    height: 56,
    backgroundColor: "#EF4444",
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#EF4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
});
