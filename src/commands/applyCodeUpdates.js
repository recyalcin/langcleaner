import fs from "fs";
import path from "path";
import { getAllFiles, loadJson } from "../utils/fileUtils.js";


export default async function applyCodeUpdates(mappingFile, projectPath) {
  if (!fs.existsSync(mappingFile)) {
    console.error(`❌ Error: Mapping file not found at ${mappingFile}`);
    return;
  }

  // updateMapping: { "auth.login.old": "auth.login.new" }
  const { updateMapping } = loadJson(mappingFile);
  const files = getAllFiles(projectPath, [".js", ".jsx", ".ts", ".tsx", ".vue", ".html", ".svelte"]);
  
  console.log(`\n🛠  Updating code references...`);
  console.log(`──────────────────────────────────────────────────`);

  let fileCount = 0;
  let replacementCount = 0;

  files.forEach(file => {
    let content = fs.readFileSync(file, "utf8");
    let isModified = false;

    for (const [oldKey, newKey] of Object.entries(updateMapping)) {
      /**
       * REGEX STRATEGY:
       * 1. (['"`]) : Opening quote (single, double, or backtick)
       * 2. ${escapedOldKey} : The exact i18n path to be replaced
       * 3. (['"`]) : Closing quote
       * * This structure catches:
       * - t("auth.button")
       * - translation['auth.button']
       * - [ "auth.button" ]
       * - i18nKey="auth.button"
       */
      const escapedOldKey = oldKey.replace(/\./g, "\\.");
      const regex = new RegExp(`(['"\`])${escapedOldKey}(['"\`])`, "g");

      if (regex.test(content)) {
        // $1 and $2 put the captured quotes back, replacing only the key inside
        content = content.replace(regex, `$1${newKey}$2`);
        isModified = true;
        replacementCount++;
      }
    }

    if (isModified) {
      fs.writeFileSync(file, content, "utf8");
      console.log(`  ✔ Updated: ${path.relative(projectPath, file)}`);
      fileCount++;
    }
  });

  console.log(`──────────────────────────────────────────────────`);
  console.log(`✅ Update Complete!`);
  console.log(`  • ${replacementCount} key references replaced.`);
  console.log(`  • ${fileCount} files updated.`);
}