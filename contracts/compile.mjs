import fs from "node:fs";
import path from "node:path";
import solc from "solc";

const root = process.cwd();
const sourceRoot = path.join(root, "contracts", "src");
const outRoot = path.join(root, "contracts", "out");
const abiRoot = path.join(root, "lib", "abi");

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.name.endsWith(".sol")) files.push(full);
  }
  return files;
}

const sources = {};
for (const file of walk(sourceRoot)) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  sources[rel] = { content: fs.readFileSync(file, "utf8") };
}

const input = {
  language: "Solidity",
  sources,
  settings: {
    evmVersion: "shanghai",
    viaIR: true,
    optimizer: { enabled: true, runs: 200 },
    outputSelection: {
      "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] },
    },
  },
};

function findImports(importPath) {
  const candidates = [
    path.join(root, "node_modules", importPath),
    path.join(root, importPath),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { contents: fs.readFileSync(candidate, "utf8") };
    }
  }
  return { error: `File not found: ${importPath}` };
}

const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
const errors = (output.errors ?? []).filter((error) => error.severity === "error");
if (errors.length) {
  for (const error of errors) console.error(error.formattedMessage);
  process.exit(1);
}
for (const warning of (output.errors ?? []).filter((error) => error.severity === "warning")) {
  console.warn(warning.formattedMessage);
}

fs.mkdirSync(outRoot, { recursive: true });
fs.mkdirSync(abiRoot, { recursive: true });

const names = ["KovaRegistry", "KovaCheckout", "KovaLinkDrop"];
for (const name of names) {
  const contract = output.contracts[`contracts/src/${name}.sol`]?.[name];
  if (!contract) throw new Error(`Missing compiled contract: ${name}`);
  const artifact = {
    contractName: name,
    abi: contract.abi,
    bytecode: `0x${contract.evm.bytecode.object}`,
    deployedBytecode: `0x${contract.evm.deployedBytecode.object}`,
  };
  fs.writeFileSync(path.join(outRoot, `${name}.json`), JSON.stringify(artifact, null, 2));
  fs.writeFileSync(path.join(abiRoot, `${name}.json`), JSON.stringify(artifact, null, 2));
  console.log(`${name}: ${artifact.bytecode.length / 2 - 1} bytes`);
}

console.log("Compiled Shanghai-safe artifacts into contracts/out and lib/abi");
