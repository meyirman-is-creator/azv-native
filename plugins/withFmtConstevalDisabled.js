/**
 * Config plugin: чинит iOS-сборку под Xcode 26 / iOS 26 SDK.
 *
 * Xcode 26 ставит новый Clang, который жёстче относится к `consteval` в
 * `fmt::basic_format_string`. Этот шаблон тянет folly внутри Hermes и
 * React Native, поставляемых с Expo 53 — сборка падает с ошибкой
 * "call to consteval function ... is not a constant expression".
 *
 * Побеждаем в две руки:
 *   1) Podfile.post_install: раскидываем `FMT_USE_CONSTEVAL=0` во все
 *      `GCC_PREPROCESSOR_DEFINITIONS` и на project-уровне, и на каждом
 *      target'e. Это официальный канал — должен закрыть 99% случаев.
 *   2) На всякий случай — прямой патч заголовков `Pods/fmt/include/fmt/*.h`
 *      прямо в том же post_install. Дописываем `#undef FMT_USE_CONSTEVAL`
 *      + `#define FMT_USE_CONSTEVAL 0` в начало файла. Если xcconfig не
 *      донёс define до конкретного таргета — заголовок сам его задекларит.
 *
 * Runtime-поведение не меняется: `FMT_USE_CONSTEVAL=0` переключает
 * `FMT_CONSTEVAL` с `consteval` на `constexpr`, fmt автоматически падает
 * на не-consteval overload. Влияет только на compile-time overload
 * resolution.
 *
 * Удалить, когда Expo/React-Native поставят fmt >= 11.
 */
const { withDangerousMod } = require("@expo/config-plugins");
const path = require("path");
const fs = require("fs");

const PODFILE_MARKER = "# FMT_USE_CONSTEVAL patch";

// Ruby-код, который дописываем в конец `post_install do |installer|` блока.
// Действует на Pods.xcodeproj build_configurations (project-level) + все
// pod-таргеты (target-level) + патчит физические заголовки fmt.
const PODFILE_PATCH = `
    ${PODFILE_MARKER}
    # 1) Project-level define — покрывает всё, что использует xcconfig.
    installer.pods_project.build_configurations.each do |config|
      defs = config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] || ['$(inherited)']
      defs = [defs] unless defs.is_a?(Array)
      defs << '$(inherited)' unless defs.include?('$(inherited)')
      unless defs.include?('FMT_USE_CONSTEVAL=0')
        defs << 'FMT_USE_CONSTEVAL=0'
      end
      config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] = defs
    end
    # 2) Target-level define — на случай если проектная настройка перезаписана.
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        defs = config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] || ['$(inherited)']
        defs = [defs] unless defs.is_a?(Array)
        defs << '$(inherited)' unless defs.include?('$(inherited)')
        unless defs.include?('FMT_USE_CONSTEVAL=0')
          defs << 'FMT_USE_CONSTEVAL=0'
        end
        config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] = defs
      end
    end
    # 3) Прямой патч заголовков fmt — бронебойная страховка на случай,
    # если ни project, ни target xcconfig не долетают до fmt-таргета.
    fmt_headers = Dir.glob(File.join(installer.sandbox.root.to_s, 'fmt', 'include', 'fmt', '*.h'))
    fmt_headers.each do |header|
      contents = File.read(header)
      guard = '/* FMT_USE_CONSTEVAL patch */'
      next if contents.include?(guard)
      File.write(header, "#{guard}\\n#undef FMT_USE_CONSTEVAL\\n#define FMT_USE_CONSTEVAL 0\\n" + contents)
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
        // уже пропатчен (повторный prebuild)
        return cfg;
      }
      // Ищем `react_native_post_install(` внутри post_install-блока и
      // вставляем патч после закрывающей скобки этого вызова. Это
      // единственный стабильный якорь во всех генерируемых Podfile'ах.
      const anchor = /react_native_post_install\([\s\S]*?\)\n/;
      if (!anchor.test(contents)) {
        console.warn(
          "[withFmtConstevalDisabled] react_native_post_install anchor not found — Podfile format changed?"
        );
        return cfg;
      }
      contents = contents.replace(anchor, (match) => match + PODFILE_PATCH);
      fs.writeFileSync(podfilePath, contents);
      console.log(
        "[withFmtConstevalDisabled] Podfile patched (project + target defines + fmt header rewrite)"
      );
      return cfg;
    },
  ]);
};
