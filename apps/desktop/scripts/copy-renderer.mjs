import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, "../src/renderer");
const dest = path.join(root, "../dist/renderer");

await fs.mkdir(dest, { recursive: true });
await fs.cp(src, dest, { recursive: true });
