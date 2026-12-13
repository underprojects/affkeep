// Prints the CHANGELOG.md section for the version in package.json.
// Used by the release workflow: this text becomes the GitHub Release body
// and the "What's new" notes shown by the in-app updater.
import { readFileSync } from "node:fs";

const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const lines = readFileSync("CHANGELOG.md", "utf8").split(/\r?\n/);
const start = lines.findIndex((l) => /^##\s/.test(l) && l.includes(`[${version}]`));
if (start < 0) {
  console.error(`CHANGELOG.md has no section for ${version}`);
  process.exit(1);
}
const rest = lines.slice(start + 1);
const end = rest.findIndex((l) => /^##\s/.test(l));
console.log((end < 0 ? rest : rest.slice(0, end)).join("\n").trim());
