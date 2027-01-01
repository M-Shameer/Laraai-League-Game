// Makes the model files of the fighters:
//   node tools/characters/build.mjs <folder with the MakeHuman files> [ustaad|dadi] [quick]
// The game doesn't need this tool; it only loads the finished files in src/assets/fighters.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makeFighter } from "./make.mjs";

const [source, name, ...flags] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url)), target = process.env.OUT ?? path.join(here, "../../src/assets/fighters");
if (!source || !name) throw new Error("Use: node tools/characters/build.mjs <folder> <fighter>");
fs.mkdirSync(target, { recursive: true });
const recipe = (await import(pathToFileURL(path.join(here, "fighters", `${name}.mjs`)))).default;
await makeFighter(recipe, { source, out: path.join(target, recipe.file), quick: flags.includes("quick") });
