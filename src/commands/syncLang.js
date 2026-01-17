import path from "path";
import fs from "fs";
import { ensureDir, writeJson } from "../utils/fileUtils.js";
import { syncSingleLang } from "./syncLangCore.js";

/**
 * Syncs a specific target translation file with the master file.
 */
export default async function syncLang(masterFile, targetFile) {
  if (!fs.existsSync(masterFile) || !fs.existsSync(targetFile)) {
    console.error(`❌ Error: One or both translation files are missing.`);
    return;
  }

  const masterName = path.basename(masterFile);
  const targetName = path.basename(targetFile);
  const langCode = path.basename(targetFile, '.json');

  console.log(`🔄 Syncing: ${targetName} ← ${masterName}`);

  // 1. Perform recursive synchronization
  const { result, missing, extra } = syncSingleLang(masterFile, targetFile);

  // 2. Set output directory (e.g., output/tr for tr.json)
  const outDir = path.join(process.cwd(), "output", langCode);
  ensureDir(outDir);

  // 3. Write updated translation file
  const outFile = path.join(outDir, targetName);
  writeJson(outFile, result);

  // Helper to count total leaf nodes (actual translation strings)
  function countKeys(obj) {
    let count = 0;
    for (const key in obj) {
      if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
        count += countKeys(obj[key]);
      } else {
        count++;
      }
    }
    return count;
  }

  // 4. STANDARDIZED REPORT GENERATION
  const reportData = {
    timestamp: new Date().toISOString(),
    config: {
      masterSource: path.resolve(masterFile),
      targetSource: path.resolve(targetFile),
      masterFileName: masterName,
      targetFileName: targetName
    },
    summary: {
      missingKeysAdded: missing.length,
      extraKeysRemoved: extra.length,
      totalKeysInTarget: countKeys(result)
    },
    details: {
      addedKeys: missing.sort(),  // Alphabetical sort for readability
      removedKeys: extra.sort()   // Alphabetical sort for readability
    }
  };

  const reportFile = path.join(outDir, `sync-report.json`);
  writeJson(reportFile, reportData);

  console.log(`  ✔ File saved: ${outFile}`);
  console.log(`  ✔ Report: ${reportFile}`);
  console.log(`  • Added: ${missing.length} missing keys | Removed: ${extra.length} obsolete keys\n`);

  // Return data for syncAll if needed
  return { success: true, target: targetName, report: reportData };
}