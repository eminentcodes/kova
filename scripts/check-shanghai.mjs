import fs from "node:fs";
import path from "node:path";

const banned = new Map([
  [0x49, "BLOBHASH"],
  [0x4a, "BLOBBASEFEE"],
  [0x5c, "TLOAD"],
  [0x5d, "TSTORE"],
  [0x5e, "MCOPY"],
]);

const artifactDir = path.join(process.cwd(), "contracts", "out");
const files = fs.readdirSync(artifactDir).filter((file) => file.endsWith(".json"));
let failed = false;

for (const file of files) {
  const artifact = JSON.parse(fs.readFileSync(path.join(artifactDir, file), "utf8"));
  for (const field of ["bytecode", "deployedBytecode"]) {
    const hex = artifact[field];
    if (!hex || hex === "0x") continue;
    const bytes = Buffer.from(hex.slice(2), "hex");
    const hits = [];
    for (let i = 0; i < bytes.length; ) {
      const op = bytes[i];
      if (banned.has(op)) hits.push(`${banned.get(op)} at 0x${i.toString(16)}`);
      i += op >= 0x60 && op <= 0x7f ? 2 + (op - 0x60) : 1;
    }
    if (hits.length) {
      failed = true;
      console.error(`${artifact.contractName} ${field}: ${hits.join(", ")}`);
    }
  }
  console.log(`${artifact.contractName}: Shanghai opcode check passed`);
}

if (failed) process.exit(1);
