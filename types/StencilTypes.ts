export type StencilType = 'rect' | 'circle' | 'rect+circle' | 'image' | 'none';

export interface StencilConfig {
  type: StencilType;
  // прямоугольник под документ (ID/права)
  rect?: {
    aspect?: number;        // соотношение сторон (ширина/высота), по умолч. 1.58 для ID
    widthPct?: number;      // ширина "окна" в % от ширины экрана, по умолч. 80
    borderRadiusPct?: number; // скругление углов в % от ширины прямоугольника (напр. 2–4)
    offsetYPct?: number;    // вертикальный сдвиг, % высоты экрана (напр. -5 = чуть выше центра)
  };
  // овал под лицо (вертикально вытянутый)
  circle?: {
    diameterPct?: number;   // ширина овала в % от ширины экрана, по умолч. 55 (высота автоматически x1.3)
    offsetYPct?: number;    // вертикальный сдвиг овала, % высоты экрана (напр. -10)
  };
  // изображение трафарета (для селфи с контуром лица)
  image?: {
    source: any;            // require('../assets/images/faceid.png')
    widthPct?: number;      // ширина в % от ширины экрана, по умолч. 70
    offsetYPct?: number;    // вертикальный сдвиг, % высоты экрана
    guideText?: string;     // текст подсказки сверху трафарета
  };
}

export interface PhotoConfig {
  id: string;
  title: string;
  isSelfy?: boolean;
  cameraType?: "front" | "back";
  multiple?: { min: number; max: number };
  stencil?: StencilConfig;
}
