/**
 * Config plugin: чинит iOS-сборку под Xcode 26 / iOS 26 SDK.
 *
 * Xcode 26 ставит Clang, который жёстче относится к `consteval` в
 * `fmt::basic_format_string`, который тянет folly внутри Hermes и
 * React Native из Expo 53.
 *
 * Простой prepend `#define FMT_USE_CONSTEVAL 0` в fmt-заголовки НЕ
 * помогает: fmt/base.h внутри делает БЕЗУСЛОВНЫЙ `#define
 * FMT_USE_CONSTEVAL 1` в ветке `#elif defined(__cpp_consteval)`,
 * которая срабатывает у Clang 26 — и перезатирает наш prepend.
 *
 * Патчим fmt-исходники напрямую: заменяем `#define FMT_USE_CONSTEVAL 1`
 * на `#define FMT_USE_CONSTEVAL 0` во всех .h файлах Pods/fmt/. После
 * этого `FMT_CONSTEVAL` разворачивается в пустой макрос — конструкторы
 * `basic_format_string` становятся обычными `constexpr`, и archive идёт.
 *
 * Идемпотентный: маркер-guard в конце каждого пропатченного файла
 * защищает от повторного прогона.
 *
 * Runtime-поведение не меняется — макрос влияет только на compile-time
 * overload resolution. Удалить, когда Expo/React-Native поставят
 * fmt >= 11 или newer folly без старого fmt.
 */
const { withDangerousMod } = require("@expo/config-plugins");
const path = require("path");
const fs = require("fs");

const PODFILE_MARKER = "# FMT_USE_CONSTEVAL patch";

const PODFILE_PATCH = `
    ${PODFILE_MARKER}
    fmt_headers = Dir.glob(File.join(installer.sandbox.root.to_s, 'fmt', 'include', 'fmt', '*.h'))
    fmt_headers.each do |header|
      contents = File.read(header)
      guard = '/* FMT_USE_CONSTEVAL forced off */'
      next if contents.include?(guard)
      # Все безусловные ветки автодетекта — переводим в "0". У fmt это
      # исключительно "#  define FMT_USE_CONSTEVAL 1" (два пробела в отступе).
      patched = contents.gsub(/^#\\s*define\\s+FMT_USE_CONSTEVAL\\s+1\\s*$/, '#  define FMT_USE_CONSTEVAL 0')
      # Маркер в конце файла как guard для повторных запусков.
      patched += "\\n" + guard + "\\n"
      File.write(header, patched)
    end
`;

module.exports = function withFmtConstevalDisabled(config) {
  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const podfilePath = path.join(
        cfg.modRequest.platformProjectRoot,
        "Podfile"
      );
      if (!fs.existsSync(podfilePath)) {
        console.warn(
          "[withFmtConstevalDisabled] Podfile not found at " + podfilePath
        );
        return cfg;
      }
      let contents = fs.readFileSync(podfilePath, "utf8");
      if (contents.includes(PODFILE_MARKER)) {
        return cfg;
      }
      const anchor = /react_native_post_install\([\s\S]*?\)\n/;
      if (!anchor.test(contents)) {
        console.warn(
          "[withFmtConstevalDisabled] react_native_post_install anchor not found"
        );
        return cfg;
      }
      contents = contents.replace(anchor, (match) => match + PODFILE_PATCH);
      fs.writeFileSync(podfilePath, contents);
      console.log(
        "[withFmtConstevalDisabled] Podfile patched — will rewrite `#define FMT_USE_CONSTEVAL 1` → 0 in Pods/fmt/include/fmt/*.h"
      );
      return cfg;
    },
  ]);
};
