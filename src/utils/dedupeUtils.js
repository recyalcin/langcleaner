/**
 * 🔵 1. Duplicate KEY temizleme (JSON.parse sonrası)
 * Not: Standart JSON.parse zaten son anahtarı alır. 
 * Bu fonksiyon manuel inşa edilen objeler için recursive çalışır.
 */
export function dedupeKeys(obj, strategy = "first") {
  const cleaned = {};
  const removedKeys = {};

  for (const key in obj) {
    const value = obj[key];
    
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      const sub = dedupeKeys(value, strategy);
      cleaned[key] = sub.cleaned;
      if (Object.keys(sub.removedKeys).length > 0) {
        removedKeys[key] = sub.removedKeys;
      }
    } else {
      cleaned[key] = value;
    }
  }

  return { cleaned, removedKeys };
}

/**
 * 🔵 2. Duplicate VALUE temizleme (JSON Object Mode - Recursive)
 * Tüm hiyerarşiyi tarar ve aynı değere sahip anahtarları bulur.
 */
export function dedupeValues(obj) {
  const removedValues = {}; 
  const valueMap = {};      // value -> firstKeyPath
  const updateMapping = {}; // duplicateKeyPath -> firstKeyPath

  function walk(currentObj, path = "") {
    const result = {};

    for (const key in currentObj) {
      const fullPath = path ? `${path}.${key}` : key;
      const value = currentObj[key];

      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        result[key] = walk(value, fullPath);
        // Eğer iç obje boş kaldıysa temizle (isteğe bağlı)
        if (Object.keys(result[key]).length === 0) delete result[key];
      } else {
        // Değer kontrolü (Normalizasyon: Boşlukları temizle)
        const normalized = String(value).trim();
        
        if (!Object.prototype.hasOwnProperty.call(valueMap, normalized)) {
          valueMap[normalized] = fullPath;
          result[key] = value;
        } else {
          removedValues[fullPath] = value;
          updateMapping[fullPath] = valueMap[normalized];
          // Duplicate olduğu için result'a eklemiyoruz
        }
      }
    }
    return result;
  }

  const cleaned = walk(obj);
  return { cleaned, removedValues, updateMapping };
}

/**
 * 🔵 3. Duplicate VALUE temizleme (RAW MODE)
 * i18n dosyalarında yorumları korumak kritikse kullanılır.
 * (Genelde düz yapılar için daha sağlıklıdır)
 */
export function dedupeValuesRaw(rawText) {
  const lines = rawText.split("\n");
  const valueMap = {}; 
  const removedValues = {};
  const updateMapping = {};
  const outputLines = [];

  const keyValueRegex = /^\s*"([^"]+)"\s*:\s*"([\s\S]*?)"\s*(,)?\s*$/;

  for (const line of lines) {
    const match = line.match(keyValueRegex);
    if (!match) {
      outputLines.push(line);
      continue;
    }

    const key = match[1];
    const value = match[2];
    const normalized = value.replace(/\s+/g, " ").trim();

    if (!Object.prototype.hasOwnProperty.call(valueMap, normalized)) {
      valueMap[normalized] = key;
      outputLines.push(line);
    } else {
      removedValues[key] = value;
      updateMapping[key] = valueMap[normalized];
    }
  }

  return { cleanedText: outputLines.join("\n"), removedValues, updateMapping };
}