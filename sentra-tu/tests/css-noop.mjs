// Node module hook for `node --test`: ignores `.css` imports in server-side/static React tests.
import { registerHooks } from "node:module";

if (typeof registerHooks === "function") {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith(".css") || url.includes(".css?")) {
        return {
          format: "module",
          shortCircuit: true,
          source: "export default {};",
        };
      }
      return nextLoad(url, context);
    },
  });
}
