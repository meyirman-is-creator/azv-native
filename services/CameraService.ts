import * as ImagePicker from "expo-image-picker";
import { AppConstants } from "../constants/AppConstants";
import { Alert, Linking } from "react-native";
import { CameraScreen } from "../components/CameraScreen";

export interface CameraOptions {
  cameraType?: "back" | "front";
  quality?: number;
  maxWidth?: number;
  maxHeight?: number;
  isDocument?: boolean; // Для документов включается обрезка
}

export interface MultiplePhotoOptions {
  minPhotos?: number;
  maxPhotos?: number;
  cameraType?: "back" | "front";
}

export class CameraService {
  private static instance: CameraService;

  private constructor() {}

  public static getInstance(): CameraService {
    if (!CameraService.instance) {
      CameraService.instance = new CameraService();
    }
    return CameraService.instance;
  }

  /**
   * Request camera permissions only
   */
  public async requestPermissions(): Promise<boolean> {
    try {
      // First check current permission status
      const currentPermission = await ImagePicker.getCameraPermissionsAsync();
      
      // If already granted, return true
      if (currentPermission.status === "granted") {
        console.log("✅ Camera permission already granted");
        return true;
      }

      // Request camera permissions
      console.log("📷 Requesting camera permission...");
      const cameraPermission =
        await ImagePicker.requestCameraPermissionsAsync();
      
      if (cameraPermission.status !== "granted") {
        console.log("❌ Camera permission denied:", cameraPermission.status);
        Alert.alert(
          "Permission Required",
          "Camera permission is required to capture photos. Please enable it in your device settings.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings() },
          ]
        );
        return false;
      }

      console.log("✅ Camera permission granted");
      return true;
    } catch (error) {
      console.error("Error requesting camera permissions:", error);
      Alert.alert(
        "Error",
        "Failed to request camera permission. Please try again."
      );
      return false;
    }
  }

  /**
   * Capture a single photo with camera
   */
  public async capturePhoto(
    options: CameraOptions = {}
  ): Promise<string | null> {
    try {
      console.log(
        "🔍 CameraService.capturePhoto - cameraType:",
        options.cameraType,
        "isDocument:",
        options.isDocument
      );

      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        return null;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: options.isDocument || false, // Включаем обрезку для документов
        aspect: options.isDocument ? [158, 100] : undefined, // Соотношение сторон документа
        quality: options.quality || 0.85,
        base64: true,
        cameraType:
          options.cameraType === "front"
            ? ImagePicker.CameraType.front
            : ImagePicker.CameraType.back,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (asset.base64) {
          return this.processImage(asset.base64);
        }
      }

      return null;
    } catch (error) {
      console.error("Error capturing photo:", error);
      return null;
    }
  }

  /**
   * Pick a single photo from gallery
   */
  public async pickSinglePhoto(isDocument: boolean = false): Promise<string | null> {
    try {
      console.log("🔍 CameraService.pickSinglePhoto - isDocument:", isDocument);

      // Request media library permissions
      const mediaLibraryPermission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (mediaLibraryPermission.status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Photo library permission is required to select photos."
        );
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: isDocument || false,
        aspect: isDocument ? [158, 100] : undefined,
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (asset.base64) {
          return this.processImage(asset.base64);
        }
      }

      return null;
    } catch (error) {
      console.error("Error picking photo:", error);
      return null;
    }
  }

  /**
   * Pick multiple photos from gallery
   */
  public async pickMultiplePhotos(maxImages: number = 10): Promise<string[]> {
    try {
      console.log("🔍 CameraService.pickMultiplePhotos - maxImages:", maxImages);

      // Request media library permissions
      const mediaLibraryPermission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (mediaLibraryPermission.status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Photo library permission is required to select photos."
        );
        return [];
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photos: string[] = [];
        for (const asset of result.assets.slice(0, maxImages)) {
          if (asset.base64) {
            const processedImage = this.processImage(asset.base64);
            if (processedImage) {
              photos.push(processedImage);
            }
          }
        }
        return photos;
      }

      return [];
    } catch (error) {
      console.error("Error picking multiple photos:", error);
      return [];
    }
  }

  /**
   * Capture multiple photos with camera
   */
  public async captureMultiplePhotos(
    options: MultiplePhotoOptions = {}
  ): Promise<string[]> {
    try {
      const {
        minPhotos = AppConstants.defaultMinPhotos,
        maxPhotos = AppConstants.defaultMaxPhotos,
        cameraType = "back",
      } = options;

      console.log("🔍 CameraService.captureMultiplePhotos - options:", options);

      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        return [];
      }

      const capturedPhotos: string[] = [];

      for (let i = 0; i < maxPhotos; i++) {
        const currentCount = i + 1;
        const isRequired = currentCount <= minPhotos;

        try {
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            // Убираем aspect ratio ограничения, чтобы сохранить оригинальные пропорции
            quality: 0.85,
            base64: true,
            cameraType:
              cameraType === "front"
                ? ImagePicker.CameraType.front
                : ImagePicker.CameraType.back,
          });

          if (!result.canceled && result.assets && result.assets.length > 0) {
            const asset = result.assets[0];
            if (asset.base64) {
              const processedImage = this.processImage(asset.base64);
              if (processedImage) {
                capturedPhotos.push(processedImage);
              }
            }
          } else {
            // User canceled
            if (isRequired && capturedPhotos.length < minPhotos) {
              Alert.alert(
                "Required Photos",
                `You need to capture at least ${minPhotos} photos. Current count: ${capturedPhotos.length}`
              );
              i--; // Retry this iteration
              continue;
            } else {
              // User chose to stop or we have enough photos
              break;
            }
          }

          // Ask if user wants to continue (only after minimum is met)
          if (capturedPhotos.length >= minPhotos && currentCount < maxPhotos) {
            const continueCapture = await this.showContinueDialog(
              capturedPhotos.length,
              maxPhotos
            );
            if (!continueCapture) {
              break;
            }
          }
        } catch (error) {
          console.error(`Error capturing photo ${currentCount}:`, error);
          if (isRequired) {
            Alert.alert(
              "Error",
              `Failed to capture photo ${currentCount}. Please try again.`
            );
            i--; // Retry this iteration
          }
        }
      }

      return capturedPhotos;
    } catch (error) {
      console.error("Error capturing multiple photos:", error);
      return [];
    }
  }

  /**
   * Open custom camera screen for multiple photos (similar to Flutter version)
   */
  public async openCameraScreen(
    options: MultiplePhotoOptions = {}
  ): Promise<string[]> {
    const {
      minPhotos = AppConstants.defaultMinPhotos,
      maxPhotos = AppConstants.defaultMaxPhotos,
      cameraType = "back",
    } = options;

    console.log("🔍 CameraService.openCameraScreen - options:", options);

    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      return [];
    }

    // This method now requires the CameraContext to be available
    // The actual implementation will be handled by the context
    console.log(
      "🔍 Custom camera screen requested - use CameraContext.openCamera instead"
    );

    // For backward compatibility, fall back to ImagePicker
    return this.captureMultiplePhotos(options);
  }

  /**
   * Show dialog asking if user wants to continue capturing photos
   */
  private async showContinueDialog(
    currentCount: number,
    maxCount: number
  ): Promise<boolean> {
    return new Promise((resolve) => {
      Alert.alert(
        "Continue Capturing?",
        `You have captured ${currentCount} photos. Would you like to capture more? (Max: ${maxCount})`,
        [
          {
            text: "Stop",
            onPress: () => resolve(false),
            style: "cancel",
          },
          {
            text: "Continue",
            onPress: () => resolve(true),
          },
        ]
      );
    });
  }

  /**
   * Process and format image as base64 data URL
   */
  private processImage(base64: string): string {
    try {
      // Remove data URL prefix if present
      const cleanBase64 = base64.replace(/^data:image\/[a-z]+;base64,/, "");

      // Return as data URL
      return `data:image/jpeg;base64,${cleanBase64}`;
    } catch (error) {
      console.error("Error processing image:", error);
      return `data:image/jpeg;base64,${base64}`;
    }
  }

  /**
   * Get image picker options for camera
   */
  private getCameraOptions(
    cameraType: "back" | "front" = "back"
  ): ImagePicker.ImagePickerOptions {
    return {
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      // Убираем aspect ratio ограничения, чтобы сохранить оригинальные пропорции
      quality: 0.85,
      base64: true,
      cameraType:
        cameraType === "front"
          ? ImagePicker.CameraType.front
          : ImagePicker.CameraType.back,
    };
  }

  /**
   * REMOVED: Gallery options - not needed for car rental app
   * We only use camera to take photos, not select from gallery
   */
}
