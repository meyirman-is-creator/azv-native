# Трафареты для Камеры

## Обзор

Система камеры поддерживает различные типы трафаретов для разных типов фотографий:

### 1. **Селфи** (тип: `"image"`)
- Использует изображение `faceid.png` - контур головы и лица
- Белый контур с подсветкой и пульсацией
- Дополнительная круглая обводка для лучшей видимости
- Подсказка сверху: "Разместите лицо в контуре"
- **Когда использовать**: Для обычных селфи

**Визуальные элементы:**
- 🔆 Внешнее свечение для видимости на любом фоне
- ⚪ Полупрозрачная белая подложка
- 🖼️ Белый контур лица/головы
- 🔘 Круглая обводка для акцента
- 📝 Текстовая инструкция

```typescript
import { STENCIL_PRESETS } from '../contexts/CameraContext';

// Использование
openCamera({
  cameraType: "front",
  stencil: STENCIL_PRESETS.selfie,
  photoTitle: "Сделайте селфи"
});
```

### 2. **Удостоверение личности / Водительские права** (тип: `"rect"`)
- Прямоугольный трафарет
- Соотношение сторон 1.58:1 (как у ID карты)
- **Когда использовать**: Для фотографий документов

```typescript
openCamera({
  cameraType: "back",
  stencil: STENCIL_PRESETS.document,
  photoTitle: "Сфотографируйте удостоверение личности"
});
```

### 3. **Селфи с водительскими правами** (тип: `"rect+circle"`)
- Комбинация: овальный круг сверху + прямоугольник снизу
- **Когда использовать**: Для селфи с документом в руках

```typescript
openCamera({
  cameraType: "front",
  stencil: STENCIL_PRESETS.selfieWithDocument,
  photoTitle: "Сделайте селфи с водительскими правами"
});
```

### 4. **Фото машины** (тип: `"none"`)
- Без трафарета
- Только надпись сверху
- **Когда использовать**: Для фотографий автомобилей

```typescript
openCamera({
  cameraType: "back",
  stencil: STENCIL_PRESETS.none,
  photoTitle: "Сфотографируйте переднюю часть автомобиля"
});
```

## Все доступные пресеты

```typescript
export const STENCIL_PRESETS = {
  selfie: { type: "image" },           // Селфи с изображением faceid.png
  selfieCircle: { type: "circle" },    // Селфи с круглым трафаретом
  document: { type: "rect" },          // Прямоугольник для документов
  selfieWithDocument: { type: "rect+circle" }, // Селфи + документ
  none: { type: "none" }               // Без трафарета
};
```

## Примеры использования

### Пример 1: Верификация удостоверения личности
```typescript
const photos = await openCamera({
  minPhotos: 1,
  maxPhotos: 1,
  cameraType: "back",
  stencil: STENCIL_PRESETS.document,
  photoTitle: "Сфотографируйте удостоверение личности"
});
```

### Пример 2: Селфи пользователя
```typescript
const photos = await openCamera({
  minPhotos: 1,
  maxPhotos: 1,
  cameraType: "front",
  stencil: STENCIL_PRESETS.selfie,
  photoTitle: "Сделайте селфи"
});
```

### Пример 3: Фотографии автомобиля (несколько фото)
```typescript
const photos = await openCamera({
  minPhotos: 4,
  maxPhotos: 10,
  cameraType: "back",
  stencil: STENCIL_PRESETS.none,
  photoTitle: "Сфотографируйте автомобиль со всех сторон"
});
```

### Пример 4: Селфи с водительскими правами
```typescript
const photos = await openCamera({
  minPhotos: 1,
  maxPhotos: 1,
  cameraType: "front",
  stencil: STENCIL_PRESETS.selfieWithDocument,
  photoTitle: "Держите права рядом с лицом"
});
```

## Настройка кастомных трафаретов

Вы также можете создавать собственные трафареты:

```typescript
const customStencil: StencilConfig = {
  type: "rect",
  rect: {
    aspect: 1.5,           // Соотношение сторон
    widthPct: 80,          // Ширина в % от экрана
    borderRadiusPct: 5,    // Скругление углов
    offsetYPct: -10        // Сдвиг по вертикали
  }
};

openCamera({
  cameraType: "back",
  stencil: customStencil,
  photoTitle: "Пользовательский трафарет"
});
```

## Автоматический выбор трафарета

Если не указан `stencil`, система автоматически выбирает:
- **Фронтальная камера**: трафарет с изображением лица (selfie)
- **Задняя камера**: прямоугольный трафарет для документов (document)

```typescript
// Автоматически использует selfie stencil
openCamera({ cameraType: "front" });

// Автоматически использует document stencil
openCamera({ cameraType: "back" });
```

