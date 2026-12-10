// Starts Glade in the browser: logging first (so a crash while starting is logged), then the API
// client, the browser's history, the saved settings, the maps kept on this device and the log for
// Settings, then the screen. Everything the app needs from the browser is handed in here.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";
import { browserHistory } from "./app/routes";
import { browserSettings } from "./app/settings";
import { createApiClient } from "./platform/api-client";
import { browserMaps } from "./platform/map-store";
import { pageLog, saveFile, startLogging } from "./platform/logging";

const glade = {
  version: import.meta.env.VITE_GLADE_VERSION ?? "0.0.0-dev",
  commit: import.meta.env.VITE_GLADE_COMMIT ?? "dev",
};

const logging = startLogging({
  window,
  indexedDB: window.indexedDB,
  clock: { now: () => performance.now(), epoch: () => Date.now() },
  timers: {
    setInterval: (run, ms) => window.setInterval(run, ms),
    clearInterval: (h) => window.clearInterval(h as number),
  },
  rng: Math.random,
  glade,
  strict: import.meta.env.DEV,
});

const log = pageLog(logging, { navigator, save: saveFile(document, URL) });

const api = createApiClient({ fetch: (input, init) => window.fetch(input, init) });

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App
        api={api}
        history={browserHistory(window)}
        settings={browserSettings(window)}
        maps={browserMaps(window.indexedDB)}
        build={glade}
        log={log}
        actions={logging}
        onError={(error) => logging.logger.error(error)}
      />
    </StrictMode>,
  );
}
