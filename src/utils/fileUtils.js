import fs from "fs";
import path from "path";

/**
 * Loads and parses a JSON file.
 */
export function loadJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch (error) {
    console.error(`❌ Error parsing JSON at ${file}:`, error.message);
    return {};
  }
}

/**
 * Writes an object to a JSON file with 2-space indentation.
 */
export function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf-8");
}

/**
 * Ensures a directory exists, creating it recursively if needed.
 */
export function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/**
 * Generates a standardized output path: output/[langName]
 */
export function getOutputDir(file) {
  const fileName = path.basename(file, path.extname(file));
  const outputDir = path.join("output", fileName);
  ensureDir(outputDir);
  return outputDir;
}

/**
 * Recursively scans a directory for files with specific extensions.
 * Centralized here to keep commands dry (Don't Repeat Yourself).
 */
export function getAllFiles(dir, exts, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      // Ignore unnecessary directories to speed up scanning
      if (!["node_modules", ".git", "dist", "build", ".next", "out"].includes(entry.name)) {
        getAllFiles(fullPath, exts, files);
      }
    } else if (exts.includes(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}