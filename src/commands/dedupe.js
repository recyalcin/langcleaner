import path from "path";
import { loadJson, writeJson, ensureDir } from "../utils/fileUtils.js";
import { dedupeValues } from "../utils/dedupeUtils.js";
import { sortJsonObject } from "../utils/sortUtils.js";

/**
 * Finds repetitive values in the language file, reports them, and optionally cleans them.
 * @param {string} file - Path to the language file (e.g., ./locales/en.json)
 * @param {object} options - CLI options (--fix, --sort)
 */
export default async function dedupe(file, options) {
  if (!file) {
    console.error("❌ Error: Please provide a valid language file path.");
    return;
  }

  // 1. Prepare File and Language Info
  const json = loadJson(file);
  const fileName = path.basename(file);
  const langName = path.basename(file, ".json");
  const absoluteSourcePath = path.resolve(file); // Get full path for the report

  // 2. Set Output Directory
  const outDir = path.join(process.cwd(), "output", langName);
  ensureDir(outDir);

  console.log(`\n🔍 Analyzing [${fileName}]...`);

  // 3. Deduplication Logic
  const { cleaned, removedValues, updateMapping } = dedupeValues(json);
  const duplicateCount = Object.keys(removedValues).length;

  // 4. Enhanced Report Data (Matching the format of other commands)
  const reportPath = path.join(outDir, `repetitive-keys-report.json`);
  const mappingPath = path.join(outDir, `update-mapping.json`);

  const reportData = {
    timestamp: new Date().toISOString(),
    config: {
      sourceFile: fileName,
      absoluteSourcePath: absoluteSourcePath,
      isCleaned: !!options.fix,
      isSorted: !!options.sort
    },
    summary: {
      totalDuplicatesFound: duplicateCount
    },
    details: {
      duplicates: removedValues,
      mapping: updateMapping
    }
  };

  // Write reports
  writeJson(reportPath, reportData);
  
  if (duplicateCount > 0) {
    // We save a clean version of the mapping file for the code-updater to read easily
    writeJson(mappingPath, { updateMapping });
  }

  // 5. FIX & SORT Operations
  if (options.fix && duplicateCount > 0) {
    let finalJson = cleaned;

    if (options.sort) {
      console.log("  Sorting keys alphabetically (recursive)...");
      finalJson = sortJsonObject(cleaned);
    }

    const cleanedFile = path.join(outDir, `cleaned-${fileName}`);
    writeJson(cleanedFile, finalJson);
    
    console.log(`  ✅ Success: Cleaned file created at ${cleanedFile}`);
  } else if (duplicateCount > 0) {
    console.log(`  ℹ️  ${duplicateCount} duplicates found. Use --fix to clean them.`);
  } else {
    console.log(`  ✅ Great! No repetitive values found.`);
  }

  console.log(`  📄 Report: ${reportPath}`);
  if (duplicateCount > 0) {
    console.log(`  🔗 Mapping: ${mappingPath} (Ready for apply-code-updates)`);
  }
}