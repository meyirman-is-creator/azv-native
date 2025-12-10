import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Dimensions, Animated, Image } from "react-native";
import { StencilConfig } from "../types/StencilTypes";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

interface StencilOverlayProps {
  stencil?: StencilConfig;
  visible: boolean;
}

export const StencilOverlay: React.FC<StencilOverlayProps> = ({ 
  stencil, 
  visible 
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      // Создаем пульсирующую анимацию
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [visible, pulseAnim]);

  if (!visible || !stencil || stencil.type === "none") return null;

  const rect = stencil.rect ?? {};
  const circle = stencil.circle ?? {};
  const image = stencil.image ?? { source: null, widthPct: 70, offsetYPct: 0, guideText: "Разместите лицо в контуре" };

  const rectWidth = rect.widthPct ?? 80;
  const rectAspect = rect.aspect ?? 1.58;
  const rectRadius = rect.borderRadiusPct ?? 3;
  const rectOffsetY = rect.offsetYPct ?? 0;

  const circDia = circle.diameterPct ?? 55;
  const circOffsetY = circle.offsetYPct ?? 0;

  const imageWidth = image.widthPct ?? 70;
  const imageOffsetY = image.offsetYPct ?? 0;

  // Calculate dimensions
  const rectWidthPx = (rectWidth / 100) * screenWidth;
  const rectHeightPx = rectWidthPx / rectAspect;
  const rectRadiusPx = (rectRadius / 100) * rectWidthPx;
  const rectTopPx = (screenHeight / 2) + ((rectOffsetY / 100) * screenHeight) - (rectHeightPx / 2);

  // Овал для селфи - ширина и высота отдельно
  const circWidthPx = (circDia / 100) * screenWidth;
  const circHeightPx = circWidthPx * 1.3; // Овал: высота в 1.3 раза больше ширины
  const circTopPx = (screenHeight / 2) + ((circOffsetY / 100) * screenHeight) - (circHeightPx / 2);

  const imageWidthPx = (imageWidth / 100) * screenWidth;
  const imageTopPx = (screenHeight / 2) + ((imageOffsetY / 100) * screenHeight);

  return (
    <View style={styles.container} pointerEvents="none">
      {/* Затемнение фона с градиентом */}
      <View style={styles.darkOverlay} />

      {/* Овал для селфи */}
      {(stencil.type === "circle" || stencil.type === "rect+circle") && (
        <Animated.View
          style={[
            styles.circleContainer,
            {
              width: circWidthPx,
              height: circHeightPx,
              top: circTopPx,
              left: screenWidth / 2 - circWidthPx / 2,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          {/* Внешнее свечение - овальная форма */}
          <View style={[styles.circleGlow, { 
            borderRadius: circWidthPx / 2,
          }]} />
          
          {/* Основной овал с градиентной границей */}
          <View style={[styles.circleOuter, { 
            borderRadius: circWidthPx / 2,
          }]}>
            <View style={[styles.circleInner, { 
              borderRadius: (circWidthPx - 8) / 2,
            }]} />
          </View>

          {/* Угловые метки */}
          <View style={[styles.cornerMark, styles.cornerTopLeft]} />
          <View style={[styles.cornerMark, styles.cornerTopRight]} />
          <View style={[styles.cornerMark, styles.cornerBottomLeft]} />
          <View style={[styles.cornerMark, styles.cornerBottomRight]} />
        </Animated.View>
      )}

      {/* Прямоугольник для документов */}
      {(stencil.type === "rect" || stencil.type === "rect+circle") && (
        <Animated.View
          style={[
            styles.rectangleContainer,
            {
              width: rectWidthPx,
              height: rectHeightPx,
              top: rectTopPx,
              left: screenWidth / 2 - rectWidthPx / 2,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          {/* Внешнее свечение */}
          <View style={[styles.rectangleGlow, { borderRadius: rectRadiusPx }]} />
          
          {/* Основной прямоугольник с градиентной границей */}
          <View style={[styles.rectangleOuter, { borderRadius: rectRadiusPx }]}>
            <View style={[styles.rectangleInner, { borderRadius: rectRadiusPx - 2 }]} />
          </View>

          {/* Угловые метки для документа */}
          <View style={[styles.docCorner, styles.docCornerTopLeft]} />
          <View style={[styles.docCorner, styles.docCornerTopRight]} />
          <View style={[styles.docCorner, styles.docCornerBottomLeft]} />
          <View style={[styles.docCorner, styles.docCornerBottomRight]} />
        </Animated.View>
      )}

      {/* Изображение трафарета (для селфи с контуром лица) */}
      {stencil.type === "image" && image.source && (
        <Animated.View
          style={[
            styles.imageContainer,
            {
              top: imageTopPx,
              left: screenWidth / 2 - imageWidthPx / 2,
              width: imageWidthPx,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          {/* Внешнее свечение для видимости */}
          <View style={styles.imageGlow} />
          
          {/* Белая подложка для контрастности */}
          <View style={styles.imageBackdrop} />
          
          {/* Основное изображение контура лица */}
          <Image 
            source={image.source} 
            style={styles.stencilImage}
            resizeMode="contain"
          />
          
          {/* Дополнительная обводка для усиления видимости */}
          <View style={styles.imageOutline} />
          
          {/* Направляющие метки */}
          {image.guideText && (
            <View style={styles.faceGuideTop}>
              <Text style={styles.guideText}>{image.guideText}</Text>
            </View>
          )}
        </Animated.View>
      )}

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },
  darkOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  // Стили для круга (селфи)
  circleContainer: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
  },
  circleGlow: {
    position: "absolute",
    width: "100%",
    height: "100%",
    backgroundColor: "transparent",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 25,
    elevation: 15,
  },
  circleOuter: {
    width: "100%",
    height: "100%",
    borderWidth: 5,
    borderColor: "#FFFFFF",
    backgroundColor: "transparent",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  circleInner: {
    width: "100%",
    height: "100%",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.5)",
    backgroundColor: "transparent",
  },
  cornerMark: {
    position: "absolute",
    width: 5,
    height: 5,
    backgroundColor: "#FFFFFF",
    borderRadius: 2.5,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 8,
  },
  cornerTopLeft: { top: -8, left: -8 },
  cornerTopRight: { top: -8, right: -8 },
  cornerBottomLeft: { bottom: -8, left: -8 },
  cornerBottomRight: { bottom: -8, right: -8 },
  
  // Стили для прямоугольника (документ)
  rectangleContainer: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
  },
  rectangleGlow: {
    position: "absolute",
    width: "100%",
    height: "100%",
    backgroundColor: "transparent",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 25,
    elevation: 15,
  },
  rectangleOuter: {
    width: "100%",
    height: "100%",
    borderWidth: 5,
    borderColor: "#FFFFFF",
    backgroundColor: "transparent",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  rectangleInner: {
    width: "100%",
    height: "100%",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.5)",
    backgroundColor: "transparent",
  },
  docCorner: {
    position: "absolute",
    width: 24,
    height: 24,
    borderColor: "#FFFFFF",
    borderWidth: 4,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 8,
  },
  docCornerTopLeft: {
    top: -3,
    left: -3,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  docCornerTopRight: {
    top: -3,
    right: -3,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  docCornerBottomLeft: {
    bottom: -3,
    left: -3,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  docCornerBottomRight: {
    bottom: -3,
    right: -3,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  
  // Стили для изображения трафарета
  imageContainer: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
    aspectRatio: 1,
  },
  imageGlow: {
    position: "absolute",
    width: "105%",
    height: "105%",
    backgroundColor: "transparent",
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 40,
    elevation: 20,
    borderRadius: 9999,
  },
  imageBackdrop: {
    position: "absolute",
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 9999,
  },
  imageOutline: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 9999,
    borderWidth: 3,
    borderColor: "rgba(255, 255, 255, 0.7)",
    backgroundColor: "transparent",
  },
  stencilImage: {
    width: "100%",
    height: "100%",
    opacity: 1,
    tintColor: "#FFFFFF",
  },
  faceGuideTop: {
    position: "absolute",
    top: -50,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  guideText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 5,
  },
});
