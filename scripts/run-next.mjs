import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);

const env = { ...process.env };

// If native next-swc cannot load on this OS/Node ABI, fall back cleanly to @next/swc-wasm-nodejs
let nativeOk = false;
try {
  const triplePkg =
    process.platform === "win32" && process.arch === "x64"
      ? "@next/swc-win32-x64-msvc"
      : null;
  if (triplePkg) {
    require(triplePkg);
    nativeOk = true;
  } else {
    nativeOk = true;
  }
} catch {
  nativeOk = false;
}

if (!nativeOk && !env.NEXT_TEST_WASM_DIR) {
  try {
    const wasmPkgJson = require.resolve("@next/swc-wasm-nodejs/package.json");
    env.NEXT_TEST_WASM = "1";
    env.NEXT_TEST_WASM_DIR = path.dirname(wasmPkgJson);
  } catch {
    // Let Next.js attempt its default loader
  }
}

const nextBin = require.resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, ...args], {
  stdio: "inherit",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
