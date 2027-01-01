// Runs every file in this folder that ends in .test.ts. It uses Vite, which the project
// already has, so no test library is needed. Start with: npm test
import { readdirSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  cacheDir: "node_modules/.vite-test", // leaves the files of a running dev server alone
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: "error",
});
let failed = 1;
try {
  const { result } = await server.ssrLoadModule("/tests/helpers.ts");
  for (const file of readdirSync("tests").filter((name) => name.endsWith(".test.ts"))) {
    const before = { ...result };
    await server.ssrLoadModule(`/tests/${file}`);
    console.log(`${file}: ${result.passed - before.passed} passed, ${result.failed - before.failed} failed`);
  }
  console.log(`Total: ${result.passed} passed, ${result.failed} failed`);
  failed = result.failed;
} finally {
  await server.close();
}
process.exit(failed ? 1 : 0);
