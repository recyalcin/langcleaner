import fs from "fs";
import path from "path";
import { getAllFiles, ensureDir, writeJson, loadJson } from "../utils/fileUtils.js";

/* ------------------ HELPERS ------------------ */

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

function removeEmptyObjects(obj) {
  for (const key in obj) {
    if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
      removeEmptyObjects(obj[key]);
      if (Object.keys(obj[key]).length === 0) {
        delete obj[key];
      }
    }
  }
}

function deepDelete(obj, keyPath) {
  const parts = keyPath.split('.');
  const last = parts.pop();
  const target = parts.reduce((acc, part) => acc && acc[part], obj);
  if (target && typeof target === 'object' && last in target) {
    delete target[last];
  }
}

/* ------------------ MAIN COMMAND ------------------ */

export default async function findUnusedKeys(langFilePath, projectPath, fix = false) {
  if (!fs.existsSync(langFilePath)) {
    console.error(`❌ Error: Language file not found at ${langFilePath}`);
    return;
  }

  const langFileName = path.basename(langFilePath);
  const langName = path.basename(langFilePath, ".json");
  const outDir = path.join(process.cwd(), "output", langName);
  
  const previouslyCleaned = path.join(outDir, `cleaned-${langFileName}`);
  const sourcePath = fs.existsSync(previouslyCleaned) ? previouslyCleaned : langFilePath;
  
  if (sourcePath === previouslyCleaned) {
    console.log(`💡 Note: Using previously cleaned file as source: ${previouslyCleaned}`);
  }

  ensureDir(outDir);
  console.log(`\n🔍 Scanning project for unused keys in [${langName}]...`);

  const langData = loadJson(sourcePath);
  const flatLangKeys = Object.keys(flattenKeys(langData));
  const projectFiles = getAllFiles(projectPath, [".js", ".jsx", ".ts", ".tsx", ".vue", ".html", ".svelte"]);

  let allProjectContent = "";
  for (const file of projectFiles) {
    allProjectContent += fs.readFileSync(file, "utf-8") + "\n";
  }

  const unused = flatLangKeys.filter(key => {
    const escapedKey = key.replace(/\./g, "\\.");
    const regex = new RegExp(`(['"\`])${escapedKey}(['"\`])`, "g");
    return !regex.test(allProjectContent);
  });

  const totalKeys = flatLangKeys.length;
  const unusedCount = unused.length;

  if (fix && unusedCount > 0) {
    unused.forEach(key => deepDelete(langData, key));
    removeEmptyObjects(langData); 
    const cleanFilePath = path.join(outDir, `cleaned-${langFileName}`);
    writeJson(cleanFilePath, langData);
    console.log(`✨ Success: Updated cleaned file created at ${cleanFilePath}`);
  }

  // --- STANDARDIZED REPORT STRUCTURE ---
  const reportPath = path.join(outDir, "unused-keys-report.json");
  const reportData = {
    timestamp: new Date().toISOString(),
    config: {
      sourceUsed: path.resolve(sourcePath),
      projectDirectory: path.resolve(projectPath),
      totalFilesScanned: projectFiles.length,
      isCleaned: !!fix
    },
    summary: { 
      totalKeysInJSON: totalKeys, 
      unusedCount: unusedCount, 
      usedCount: totalKeys - unusedCount,
      percentageUnused: totalKeys > 0 ? ((unusedCount / totalKeys) * 100).toFixed(2) + "%" : "0%"
    },
    details: {
      unusedKeys: unused.sort()
    }
  };

  writeJson(reportPath, reportData);

  console.log(`──────────────────────────────────────────`);
  console.log(`✅ Used: ${totalKeys - unusedCount} | ❌ Unused: ${unusedCount}`);
  console.log(`📂 Report saved to: ${reportPath}`);
}