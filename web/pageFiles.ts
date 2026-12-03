import type { Plugin } from "vite";

/**
 * A static host only knows files: without `k-means.html`, GitHub Pages serves /k-means through 404.html,
 * so the page shows but the status says it does not exist. Each path gets a copy of the built index.
 */
export function pageFiles(paths: readonly string[]): Plugin {
  return {
    name: "atlas-page-files",
    apply: "build",
    enforce: "post", // after Vite has written the script and style tags into index.html
    generateBundle(_, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset") throw new Error("index.html is missing from the build");
      for (const path of paths) this.emitFile({ type: "asset", fileName: `${path.slice(1)}.html`, source: index.source });
    },
  };
}
