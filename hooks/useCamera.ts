import { useState, useCallback } from "react";
import { CameraService } from "../services/CameraService";
import { StencilConfig } from "../types/StencilTypes";

export interface UseCameraOptions {
  minPhotos?: number;
  maxPhotos?: number;
  cameraType?: "back" | "front";
  stencil?: StencilConfig;
  photoTitle?: string;
}

export const useCamera = () => {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraOptions, setCameraOptions] = useState<UseCameraOptions>({});
  const [onPhotosComplete, setOnPhotosComplete] = useState<
    ((photos: string[]) => void) | null
  >(null);

  const openCamera = useCallback(
    (options: UseCameraOptions = {}, callback?: (photos: string[]) => void) => {
      setCameraOptions(options);
      setOnPhotosComplete(() => callback || null);
      setIsCameraOpen(true);
    },
    []
  );

  const closeCamera = useCallback(() => {
    setIsCameraOpen(false);
    setOnPhotosComplete(null);
  }, []);

  const handlePhotosCompleted = useCallback(
    (photos: string[]) => {
      if (onPhotosComplete) {
        onPhotosComplete(photos);
      }
      closeCamera();
    },
    [onPhotosComplete, closeCamera]
  );

  // Camera capture methods only (no gallery selection)
  const capturePhoto = useCallback(
    async (cameraType: "back" | "front" = "back") => {
      const cameraService = CameraService.getInstance();
      return await cameraService.capturePhoto({ cameraType });
    },
    []
  );

  const captureMultiplePhotos = useCallback(
    async (options: UseCameraOptions = {}) => {
      const cameraService = CameraService.getInstance();
      return await cameraService.captureMultiplePhotos(options);
    },
    []
  );

  return {
    // Camera screen state
    isCameraOpen,
    cameraOptions,

    // Camera screen methods
    openCamera,
    closeCamera,
    handlePhotosCompleted,

    // Camera capture methods (gallery selection removed)
    capturePhoto,
    captureMultiplePhotos,
  };
};
