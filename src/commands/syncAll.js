import fs from "fs";
import path from "path";
import syncLang from "./syncLang.js";

/**
 * Syncs all JSON files in a directory with the master language file.
 * Automatically excludes the master file from being treated as a target.
 */
export default async function syncAll(masterFile, dirPath) {
  if (!fs.existsSync(dirPath)) {
    console.error(`❌ Error: Locales directory not found at ${dirPath}`);
    return;
  }

  const masterAbsPath = path.resolve(masterFile);
  const masterName = path.basename(masterFile);
  
  // Find other .json files in the folder (excluding the master file)
  const files = fs.readdirSync(dirPath).filter(f => {
    const fullPath = path.resolve(path.join(dirPath, f));
    return f.endsWith(".json") && fullPath !== masterAbsPath;
  });

  console.log(`\n🌍 Bulk Sync Started`);
  console.log(`──────────────────────────────────`);
  console.log(`Master Source: ${masterName}`);
  console.log(`Target Count:  ${files.length} files\n`);

  const results = [];

  for (const file of files) {
    const fullPath = path.join(dirPath, file);
    try {
      await syncLang(masterFile, fullPath);
      results.push({ lang: file, status: "✔ Success" });
    } catch (error) {
      results.push({ lang: file, status: "✖ Failed", error: error.message });
    }
  }

  console.log(`──────────────────────────────────`);
  console.log(`🏁 Sync All Completed!`);
  results.forEach(res => {
    const statusMsg = res.status.padEnd(12);
    const errorDetail = res.error ? `(Error: ${res.error})` : "";
    console.log(`${statusMsg} ${res.lang} ${errorDetail}`);
  });
}