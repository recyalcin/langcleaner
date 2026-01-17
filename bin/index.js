#!/usr/bin/env node
import { program } from "commander";
import path from "path";
import fs from "fs";

// Command Imports
import dedupe from "../src/commands/dedupe.js";
import applyCodeUpdates from "../src/commands/applyCodeUpdates.js";
import findUnusedKeys from "../src/commands/findUnusedKeys.js";
import findMissingTranslations from "../src/commands/findMissingTranslations.js";
import syncLang from "../src/commands/syncLang.js";
import syncAll from "../src/commands/syncAll.js";

program
  .name("langcleaner")
  .description("I18n nested JSON cleaner & synchronization CLI tool")
  .version("1.0.0");

/* --- THE SNOWBALL EFFECT ---
  Each command follows a prioritized path logic:
  1. Check for a "previously cleaned" version in ./output/{lang}/cleaned-{file}.json.
  2. If not found, fallback to the original source path.
  This allows the maintenance pipeline to build upon the results of previous steps.
*/

/**
 * 1. DEDUPE
 * Merges keys sharing identical values.
 * Sample: langcleaner dedupe ./locales/en.json --fix --sort
 */
program
  .command("dedupe <masterPath>")
  .description("Find repetitive values and generate an update-mapping.json")
  .option("--fix", "Generate a cleaned JSON file in the output folder")
  .option("--sort", "Sort keys alphabetically in the output file")
  .action(dedupe);

/**
 * 2. APPLY CODE UPDATES
 * Renames keys in source files based on dedupe mapping.
 * Sample: langcleaner apply-code-updates ./output/en/update-mapping.json ./src
 */
program
  .command("apply-code-updates <mappingPath> <projectDir>")
  .description("Update source code references based on the dedupe mapping file")
  .action(applyCodeUpdates);

/**
 * 3. FIND UNUSED KEYS
 * Removes keys from JSON that aren't found in the code.
 * Sample: langcleaner find-unused-keys ./locales/en.json ./src --fix
 */
program
  .command("find-unused-keys <masterPath> <projectDir>")
  .description("Find and optionally remove i18n keys not referenced in code")
  .option("--fix", "Generate a cleaned version (removes unused keys)")
  .action(async (masterPath, projectDir, options) => {
    await findUnusedKeys(masterPath, projectDir, options.fix);
  });

/**
 * 4. FIND MISSING TRANSLATIONS
 * Detects keys in code missing from JSON.
 * Sample: langcleaner find-missing-translations ./locales/en.json ./src --fix
 */
program
  .command("find-missing-translations <masterPath> <projectDir>")
  .description("Find keys present in code but missing from the master JSON file")
  .option("--fix", "Automatically add missing keys to the cleaned file as stubs")
  .action(async (masterPath, projectDir, options) => {
    await findMissingTranslations(masterPath, projectDir, options.fix);
  });

/**
 * 5. SYNC SINGLE LANGUAGE
 * Syncs one specific target to match the master structure.
 * Sample: langcleaner sync-lang ./locales/en.json ./locales/tr.json
 */
program
  .command("sync-lang <masterPath> <targetPath>")
  .description("Sync a single target file structure to match the master file")
  .action(syncLang);

/**
 * 6. SYNC ALL LANGUAGES
 * Bulk syncs all files in a folder against the master.
 * Sample: langcleaner sync-all ./locales/en.json ./locales
 */
program
  .command("sync-all <masterPath> <localesDir>")
  .description("Sync all JSON files in a directory to match the master structure")
  .action(syncAll);

/**
 * 7. FULL MAINTENANCE (THE AUTOMATED PIPELINE)
 * Runs the full sequence: Dedupe -> Apply -> Unused -> Missing -> Sync.
 * Sample: langcleaner maintenance ./locales/en.json ./src --fix
 */
program
  .command("maintenance <masterPath> <projectDir>")
  .description("Run full cycle: Dedupe -> Update Code -> Clean Unused -> Find Missing -> Sync All")
  .option("--fix", "Automatically apply changes to JSON and source code")
  .action(async (masterPath, projectDir, options) => {
    const langName = path.basename(masterPath, ".json");
    const langFileName = path.basename(masterPath);
    const outDir = path.join(process.cwd(), "output", langName);
    const mappingFile = path.join(outDir, "update-mapping.json");
    const cleanedFile = path.join(outDir, `cleaned-${langFileName}`);

    console.log("\n🚀 Starting Full Project Maintenance...");
    console.log("──────────────────────────────────────────────────");
    
    // Step 1: Dedupe (Initial Clean)
    console.log("\n[1/5] Deduping values...");
    await dedupe(masterPath, { fix: options.fix, sort: true });

    // Step 2: Update Code (Requires mapping from Step 1)
    if (options.fix) {
      console.log("\n[2/5] Updating source code references...");
      await applyCodeUpdates(mappingFile, projectDir);
    }

    // Step 3: Remove Unused (Refines Clean)
    console.log("\n[3/5] Cleaning unused keys...");
    await findUnusedKeys(masterPath, projectDir, options.fix);

    // Step 4: Audit/Add Missing (Finalizes Clean)
    console.log("\n[4/5] Checking and adding missing translations...");
    await findMissingTranslations(masterPath, projectDir, options.fix);

    // Step 5: Global Synchronization
    // Priority: Use the fully processed 'cleaned' file if it exists, otherwise use original.
    const syncSource = (options.fix && fs.existsSync(cleanedFile)) ? cleanedFile : masterPath;
    
    console.log(`\n[5/5] Syncing all languages using: ${path.basename(syncSource)}...`);
    await syncAll(syncSource, path.dirname(masterPath));

    console.log("\n──────────────────────────────────────────────────");
    console.log("✅ Maintenance completed! Review results in the 'output' folder.");
  });

program.parse();