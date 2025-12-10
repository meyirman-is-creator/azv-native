/**
 * Сравнивает две версии в формате semver (например, "3.0.30")
 * @param version1 - первая версия
 * @param version2 - вторая версия
 * @returns -1 если version1 < version2, 0 если равны, 1 если version1 > version2
 */
export function compareVersions(version1: string, version2: string): number {
  const v1Parts = version1.split('.').map(Number);
  const v2Parts = version2.split('.').map(Number);

  // Нормализуем массивы до одинаковой длины
  const maxLength = Math.max(v1Parts.length, v2Parts.length);
  while (v1Parts.length < maxLength) v1Parts.push(0);
  while (v2Parts.length < maxLength) v2Parts.push(0);

  // Сравниваем каждую часть версии
  for (let i = 0; i < maxLength; i++) {
    if (v1Parts[i] < v2Parts[i]) return -1;
    if (v1Parts[i] > v2Parts[i]) return 1;
  }

  return 0;
}

/**
 * Проверяет, является ли текущая версия меньше требуемой
 */
export function isVersionLessThan(currentVersion: string, requiredVersion: string): boolean {
  return compareVersions(currentVersion, requiredVersion) < 0;
}


