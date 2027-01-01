import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths, so the build also works from a sub-folder (itch.io needs this).
  base: "./",
  // The 3D engine is one large file, so the default 500 kB warning is only noise.
  build: { chunkSizeWarningLimit: 1500 },
  // The folder with development guides is not part of the game.
  optimizeDeps: { entries: ["index.html"] },
  server: { watch: { ignored: ["**/Claude-Code-Game-Studios-main/**"] } },
});
