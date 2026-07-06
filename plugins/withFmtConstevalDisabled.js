/**
 * Config plugin: чинит iOS-сборку под Xcode 26 / iOS 26 SDK.
 *
 * Xcode 26 ставит новый Clang, который жёстче относится к `consteval` в
 * `fmt::basic_format_string`. Этот шаблон тянет folly внутри Hermes и
 * React Native, поставляемых с Expo 53 — сборка падает с ошибкой
 * "call to consteval function ... is not a constant expression".
 *
 * Пока Expo/React Native не поедут на свежий fmt, глушим consteval-
 * ветку макросом `FMT_USE_CONSTEVAL=0`. Fmt автоматически падает на
 * не-consteval overload и всё компилируется. Runtime-поведение не
 * меняется — макрос влияет только на выбор compile-time overload.
 *
 * Патчим Podfile через withDangerousMod, потому что `expo prebuild`
 * регенерирует ios/ каждый раз, а плагин запускается ПОСЛЕ регенерации
 * и до `pod install`.
 */
const { withDangerousMod } = require("@expo/config-plugins");
const path = require("path");
const fs = require("fs");

const MARKER = "# FMT_USE_CONSTEVAL patch";

const PATCH = `
    ${MARKER}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        defs = config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] || ['$(inherited)']
        defs = [defs] unless defs.is_a?(Array)
        unless defs.include?('FMT_USE_CONSTEVAL=0')
          defs << 'FMT_USE_CONSTEVAL=0'
        end
        config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] = defs
      end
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
        return cfg;
      }
      let contents = fs.readFileSync(podfilePath, "utf8");
      if (contents.includes(MARKER)) {
        // уже пропатчен (повторный prebuild)
        return cfg;
      }
      // Ищем `react_native_post_install(` внутри post_install-блока и
      // вставляем патч после закрывающей скобки этого вызова. Это
      // единственный стабильный якорь во всех генерируемых Podfile'ах.
      const anchor = /react_native_post_install\([\s\S]*?\)\n/;
      if (!anchor.test(contents)) {
        console.warn(
          "[withFmtConstevalDisabled] react_native_post_install anchor not found, skipping"
        );
        return cfg;
      }
      contents = contents.replace(anchor, (match) => match + PATCH);
      fs.writeFileSync(podfilePath, contents);
      return cfg;
    },
  ]);
};
