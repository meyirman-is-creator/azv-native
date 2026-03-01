const { withDangerousMod, AndroidConfig } = require("@expo/config-plugins");
const path = require("path");
const fs = require("fs");

/**
 * Config plugin для добавления мультиязычных описаний разрешений для Android
 */
module.exports = function withAndroidPermissionStrings(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      // Переводы разрешений из app.json
      const permissionsPolicy = config.android?.permissionsPolicy || {};

      // Создаем strings.xml для каждого языка
      const languages = {
        en: "values",
        ru: "values-ru",
        kk: "values-kk",
        zh: "values-zh",
      };

      // Маппинг разрешений Android на строковые ресурсы
      const permissionStringKeys = {
        CAMERA: "permission_camera_rationale",
        ACCESS_FINE_LOCATION: "permission_location_rationale",
        ACCESS_COARSE_LOCATION: "permission_coarse_location_rationale",
        ACCESS_BACKGROUND_LOCATION: "permission_background_location_rationale",
        INTERNET: "permission_internet_rationale",
        VIBRATE: "permission_vibrate_rationale",
        SYSTEM_ALERT_WINDOW: "permission_overlay_rationale",
        POST_NOTIFICATIONS: "permission_notifications_rationale",
      };

      // Функция для экранирования XML
      function escapeXml(text) {
        return text
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&apos;")
          .replace(/\n/g, "\\n");
      }
      const projectRoot = config.modRequest.platformProjectRoot;
      const resDir = path.join(projectRoot, "app", "src", "main", "res");

      // Создаем директорию res если не существует
      if (!fs.existsSync(resDir)) {
        console.log("⚠️ Creating res directory:", resDir);
        fs.mkdirSync(resDir, { recursive: true });
      }

      // ВАЖНО: Сначала создаем дефолтную локаль (values) со ВСЕМИ строками
      const defaultLangCode = "en";
      const defaultValuesDir = languages[defaultLangCode];
      const defaultValuesPath = path.join(resDir, defaultValuesDir);
      const defaultStringsPath = path.join(defaultValuesPath, "strings.xml");

      // Создаем директорию если не существует
      if (!fs.existsSync(defaultValuesPath)) {
        fs.mkdirSync(defaultValuesPath, { recursive: true });
      }

      // Создаем дефолтный strings.xml со ВСЕМИ permission строками
      let defaultStringsXml = '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n';
      defaultStringsXml += '    <string name="app_name">AZV Motors</string>\n\n';
      defaultStringsXml += '    <!-- Permission Descriptions -->\n';

      // Добавляем ВСЕ строки разрешений в дефолтную локаль
      for (const [permission, stringKey] of Object.entries(permissionStringKeys)) {
        const translations = permissionsPolicy[permission];
        // Для дефолтной локали всегда используем английский перевод
        let description = translations?.en;

        // Если английского нет, используем первый доступный перевод
        if (!description && translations) {
          description = Object.values(translations)[0];
        }

        // Если перевода нет вообще, создаем fallback
        if (!description) {
          description = `Permission required for ${permission}`;
        }

        const escapedDescription = escapeXml(description);
        defaultStringsXml += `    <string name="${stringKey}">${escapedDescription}</string>\n`;
      }

      defaultStringsXml += "</resources>\n";

      // Записываем файл дефолтной локали
      fs.writeFileSync(defaultStringsPath, defaultStringsXml, "utf-8");
      console.log(`✅ Created ${defaultValuesDir}/strings.xml with ALL permission strings`);

      // Теперь обрабатываем остальные локали (ru, kk, zh)
      for (const [langCode, valuesDir] of Object.entries(languages)) {
        // Пропускаем дефолтную локаль, она уже обработана
        if (langCode === defaultLangCode) {
          continue;
        }

        const valuesPath = path.join(resDir, valuesDir);
        const stringsPath = path.join(valuesPath, "strings.xml");

        // Создаем директорию если не существует
        if (!fs.existsSync(valuesPath)) {
          fs.mkdirSync(valuesPath, { recursive: true });
        }

        // Формируем XML содержимое для локализованного файла
        let stringsXml = '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n';
        stringsXml += '    <string name="app_name">AZV Motors</string>\n\n';
        stringsXml += '    <!-- Permission Descriptions -->\n';

        for (const [permission, stringKey] of Object.entries(permissionStringKeys)) {
          const translations = permissionsPolicy[permission];
          const description = translations?.[langCode];

          // Добавляем только если перевод существует
          if (description) {
            const escapedDescription = escapeXml(description);
            stringsXml += `    <string name="${stringKey}">${escapedDescription}</string>\n`;
          }
        }

        stringsXml += "</resources>\n";

        // Записываем файл
        fs.writeFileSync(stringsPath, stringsXml, "utf-8");
        console.log(`✅ Created ${valuesDir}/strings.xml with ${langCode} translations`);
      }

      return config;
    },
  ]);
};

