import { loadJson } from "../utils/fileUtils.js";

/**
 * Recursive function to synchronize nested objects.
 * Deeply identifies missing keys and extra keys based on a master object.
 */
function recursiveSync(master, target = {}, currentPath = "") {
  const result = {};
  const missing = [];
  const extra = [];

  // 1. Iterate through Master (Build structure and find missing keys)
  for (const key in master) {
    const fullPath = currentPath ? `${currentPath}.${key}` : key;
    const masterValue = master[key];
    const targetValue = target && typeof target === 'object' ? target[key] : undefined;

    if (typeof masterValue === 'object' && masterValue !== null && !Array.isArray(masterValue)) {
      // If it's an object, dive deeper
      const sub = recursiveSync(masterValue, targetValue || {}, fullPath);
      result[key] = sub.result;
      missing.push(...sub.missing);
      extra.push(...sub.extra);
    } else {
      // If it's a value: keep target value if it exists, otherwise add empty string
      if (target && key in target) {
        result[key] = target[key];
      } else {
        result[key] = ""; // New key added as empty
        missing.push(fullPath);
      }
    }
  }

  // 2. Identify keys in Target that do not exist in Master (Extra/Obsolete keys)
  if (target && typeof target === 'object') {
    for (const key in target) {
      const fullPath = currentPath ? `${currentPath}.${key}` : key;
      if (!(key in master)) {
        extra.push(fullPath);
        // We don't add these to 'result', so they are effectively removed (Cleanup)
      }
    }
  }

  return { result, missing, extra };
}

/**
 * Synchronizes a single target language file with the master file.
 */
export function syncSingleLang(masterFile, targetFile) {
  const master = loadJson(masterFile);
  const target = loadJson(targetFile);

  // Start the recursive synchronization process
  const { result, missing, extra } = recursiveSync(master, target);

  return { 
    result, 
    missing, 
    extra 
  };
}