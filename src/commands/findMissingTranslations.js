import fs from "fs";
import path from "path";
import { getAllFiles, loadJson, writeJson, ensureDir } from "../utils/fileUtils.js";

/* ------------------ HELPERS ------------------ */

function extractKeysFromContent(content) {
  const keys = new Set();
  const patterns = [
    /\b\$?t\s*\(\s*["'`]([^"'`$]+?)["'`]/g,
    /\b(?:i18n|i18next)\.t\s*\(\s*["'`]([^"'`$]+?)["'`]/g,
    /(?:id|i18nKey)=["'`]([^"'`]+?)["'`]/g,
    /\[\s*["'`]([^"'`$]+?)["'`]\s*\]/g
  ];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      if (match[1] && match[1].trim().length > 0) keys.add(match[1]);
    }
  }
  return keys;
}

function flattenKeys(obj, prefix = "", res = {}) {
  for (const key in obj) {
    const value = obj[key];
    const newKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      flattenKeys(value, newKey, res);
    } else {
      res[newKey] = value;
    }
  }
  return res;
}

function setDeep(obj, path, value) {
  const parts = path.split(".");
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!current[part] || typeof current[part] !== "object") {
      current[part] = {};
    }
    current = current[part];
  }
  const lastPart = parts[parts.length - 1];
  if (!(lastPart in current)) {
    current[lastPart] = value;
  }
}

/* ------------------ MAIN COMMAND ------------------ */

export default async function findMissingTranslations(masterFile, projectDir, fix = false) {
  if (!fs.existsSync(masterFile)) {
    console.error(`❌ Error: Master language file not found at ${masterFile}`);
    return;
  }

  const langFileName = path.basename(masterFile);
  const langName = path.basename(masterFile, ".json");
  const outDir = path.join(process.cwd(), "output", langName);
  
  const previouslyCleaned = path.join(outDir, `cleaned-${langFileName}`);
  const sourcePath = fs.existsSync(previouslyCleaned) ? previouslyCleaned : masterFile;

  ensureDir(outDir);

  const masterData = loadJson(sourcePath);
  const masterKeys = new Set(Object.keys(flattenKeys(masterData)));
  const files = getAllFiles(projectDir, [".js", ".jsx", ".ts", ".tsx", ".vue", ".html", ".svelte"]);
  const usedInCode = new Set();

  for (const file of files) {
    const content = fs.readFileSync(file, "utf-8");
    extractKeysFromContent(content).forEach(k => usedInCode.add(k));
  }

  const missing = Array.from(usedInCode).filter(key => !masterKeys.has(key));

  if (fix && missing.length > 0) {
    missing.forEach(key => setDeep(masterData, key, "")); 
    writeJson(path.join(outDir, `cleaned-${langFileName}`), masterData);
    console.log(`✨ Success: Added ${missing.length} stub keys to cleaned file.`);
  }

  // --- UPDATED REPORT STRUCTURE ---
  const reportPath = path.join(outDir, "missing-keys-report.json");
  const reportData = {
    timestamp: new Date().toISOString(),
    config: {
      comparedAgainst: sourcePath,
      projectDirectory: path.resolve(projectDir), // Shows the full absolute path of the scanned code
      totalFilesScanned: files.length
    },
    summary: { 
      uniqueKeysInCode: usedInCode.size, 
      missingKeysCount: missing.length 
    },
    missingKeys: missing.sort()
  };

  writeJson(reportPath, reportData);

  console.log(`──────────────────────────────────────────`);
  if (missing.length === 0) {
    console.log(`✅ Success: All keys found in code are defined.`);
  } else {
    console.log(`❌ Found ${missing.length} keys missing from ${path.basename(sourcePath)}:`);
    missing.slice(0, 10).forEach(k => console.log(` • ${k}`));
    if (missing.length > 10) console.log(` • ...and ${missing.length - 10} more.`);
    console.log(`\n📂 Report saved to: ${reportPath}`);
  }
}