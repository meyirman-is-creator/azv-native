# Исправление проблемы с локализацией в iOS приложении

## Проблема
Диалоги запроса разрешений (геолокация, камера и т.д.) отображались только на английском языке, независимо от языка устройства.

## Причина
В файле `app.json` были жестко прописаны описания разрешений на английском языке в секции `ios.infoPlist`, которые переопределяли локализованные файлы `InfoPlist.strings`.

## Что было исправлено

### 1. Файл `app.json`
- **Удалены** английские описания разрешений из `ios.infoPlist`:
  - `NSCameraUsageDescription`
  - `NSPhotoLibraryUsageDescription`
  - `NSPhotoLibraryAddUsageDescription`
  - `NSLocationWhenInUseUsageDescription`
  - `NSLocationAlwaysUsageDescription`
  - `NSLocationAlwaysAndWhenInUseUsageDescription`
  
- **Упрощен** плагин `expo-camera` (удалено описание разрешения)

### 2. Файл `ios/AZVMotors/Info.plist`
- **Удалены** жестко прописанные описания разрешений на английском языке
- Теперь iOS будет автоматически брать описания из локализованных файлов

### 3. Файл `ios/AZVMotors.xcodeproj/project.pbxproj`
- **Добавлены** языки в `knownRegions`:
  - `ru` (Русский)
  - `kk` (Қазақша)
  - `zh-Hans` (中文)

## Локализованные файлы (уже существуют)

Описания разрешений для всех языков находятся в:
- `ios/AZVMotors/en.lproj/InfoPlist.strings` - Английский
- `ios/AZVMotors/ru.lproj/InfoPlist.strings` - Русский
- `ios/AZVMotors/kk.lproj/InfoPlist.strings` - Казахский
- `ios/AZVMotors/zh-Hans.lproj/InfoPlist.strings` - Китайский (упрощенный)

## Как собрать и протестировать

### Вариант 1: Локальная сборка (для быстрого тестирования)
```bash
cd azv-native

# Переустановить pods (iOS)
cd ios
pod install
cd ..

# Собрать и запустить на симуляторе iOS
npx expo run:ios

# Или на реальном устройстве
npx expo run:ios --device
```

### Вариант 2: Сборка через EAS (для production)
```bash
cd azv-native

# Сборка для iOS
eas build --platform ios --profile preview

# Или для production
eas build --platform ios --profile production
```

## Проверка результата

1. **Установите приложение** на устройство или симулятор
2. **Смените язык устройства**:
   - Settings → General → Language & Region → iPhone Language
   - Выберите Русский / Қазақша / 中文
3. **Удалите и переустановите приложение** (важно!)
4. **Запустите приложение** и предоставьте разрешения

Теперь диалоги запроса разрешений должны отображаться на выбранном языке устройства.

## Android

Для Android локализация разрешений работает через `permissionsPolicy` в `app.json`, которая уже правильно настроена и содержит переводы для русского и английского языков.

## Важные замечания

⚠️ **После изменения Info.plist или InfoPlist.strings необходимо:**
1. Удалить приложение с устройства
2. Пересобрать и переустановить приложение
3. iOS кэширует описания разрешений, простая переустановка без пересборки может не сработать

⚠️ **При использовании Expo:**
- Expo prebuild может переопределить некоторые настройки из `app.json`
- Убедитесь, что в `app.json` нет жестко прописанных описаний разрешений
- При необходимости используйте config plugins для более тонкой настройки

## Версия приложения

После исправлений текущая версия в `app.json`:
```json
"version": "3.0.28"
```

Рекомендуется обновить версию перед следующей сборкой:
```json
"version": "3.0.29"
```

И обновить `versionCode` для Android:
```json
"versionCode": 40
```

---

**Дата исправления:** 24 ноября 2024  
**Автор:** AI Assistant

