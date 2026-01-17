/**
 * JSON objesini derinlemesine (recursive) alfabetik olarak sıralar.
 */
export function sortJsonObject(obj) {
  // Eğer gelen veri bir obje değilse veya null ise direkt döndür (recursion sonu)
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
    return obj;
  }

  // 1. Mevcut objenin anahtarlarını al ve sırala
  const sortedKeys = Object.keys(obj).sort((a, b) => a.localeCompare(b));

  const result = {};

  // 2. Her bir anahtar için derinleş
  for (const key of sortedKeys) {
    const value = obj[key];

    // Eğer değer bir objeyse, onun içine de girip sırala
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      result[key] = sortJsonObject(value); 
    } else {
      result[key] = value;
    }
  }

  return result;
}