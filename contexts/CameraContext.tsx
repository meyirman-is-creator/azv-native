import React, { createContext, useContext, useState, useCallback } from "react";
import { StencilConfig } from "../types/StencilTypes";

export interface CameraContextType {
  isCameraVisible: boolean;
  cameraOptions: {
    minPhotos: number;
    maxPhotos: number;
    cameraType: "back" | "front";
    stencil?: StencilConfig;
    photoTitle?: string;
  };
  openCamera: (options: {
    minPhotos?: number;
    maxPhotos?: number;
    cameraType?: "back" | "front";
    stencil?: StencilConfig;
    photoTitle?: string;
  }) => Promise<string[]>;
  closeCamera: () => void;
  onPhotosCompleted: (photos: string[]) => void;
}

// Предустановленные трафареты для удобного использования
export const STENCIL_PRESETS = {
  // Трафарет с изображением лица для селфи (основной)
  selfie: {
    type: "image" as const,
    image: {
      source: require("../assets/images/faceid.png"),
      widthPct: 70,
      offsetYPct: 0,
      guideText: "Разместите лицо в контуре",
    },
  },
  // Круглый трафарет для селфи (альтернативный)
  selfieCircle: {
    type: "circle" as const,
    circle: {
      diameterPct: 65,
      offsetYPct: -5,
    },
  },
  // Прямоугольный трафарет для документов
  document: {
    type: "rect" as const,
    rect: {
      aspect: 1.58,
      widthPct: 85,
      borderRadiusPct: 3,
      offsetYPct: 0,
    },
  },
  // Комбинированный трафарет (селфи с документом)
  selfieWithDocument: {
    type: "rect+circle" as const,
    rect: {
      aspect: 1.58,
      widthPct: 70,
      borderRadiusPct: 3,
      offsetYPct: 15,
    },
    circle: {
      diameterPct: 60,
      offsetYPct: -15,
    },
  },
  // Без трафарета (для фотографий машин)
  none: {
    type: "none" as const,
  },
};

const CameraContext = createContext<CameraContextType | undefined>(undefined);

export const useCamera = () => {
  const context = useContext(CameraContext);
  if (!context) {
    throw new Error("useCamera must be used within a CameraProvider");
  }
  return context;
};

interface CameraProviderProps {
  children: React.ReactNode;
}

export const CameraProvider: React.FC<CameraProviderProps> = ({ children }) => {
  const [isCameraVisible, setIsCameraVisible] = useState(false);
  const [cameraOptions, setCameraOptions] = useState({
    minPhotos: 1,
    maxPhotos: 5,
    cameraType: "back" as "back" | "front",
    stencil: undefined as StencilConfig | undefined,
    photoTitle: undefined as string | undefined,
  });
  const [resolvePromise, setResolvePromise] = useState<
    ((photos: string[]) => void) | null
  >(null);

  const openCamera = useCallback(
    (options: {
      minPhotos?: number;
      maxPhotos?: number;
      cameraType?: "back" | "front";
      stencil?: StencilConfig;
      photoTitle?: string;
    }) => {
      return new Promise<string[]>((resolve) => {
        setCameraOptions({
          minPhotos: options.minPhotos || 1,
          maxPhotos: options.maxPhotos || 5,
          cameraType: options.cameraType || "back",
          stencil: options.stencil,
          photoTitle: options.photoTitle,
        });
        setResolvePromise(() => resolve);
        setIsCameraVisible(true);
      });
    },
    []
  );

  const closeCamera = useCallback(() => {
    setIsCameraVisible(false);
    if (resolvePromise) {
      resolvePromise([]);
      setResolvePromise(null);
    }
  }, [resolvePromise]);

  const onPhotosCompleted = useCallback(
    (photos: string[]) => {
      setIsCameraVisible(false);
      if (resolvePromise) {
        resolvePromise(photos);
        setResolvePromise(null);
      }
    },
    [resolvePromise]
  );

  const value: CameraContextType = {
    isCameraVisible,
    cameraOptions,
    openCamera,
    closeCamera,
    onPhotosCompleted,
  };

  return (
    <CameraContext.Provider value={value}>{children}</CameraContext.Provider>
  );
};
