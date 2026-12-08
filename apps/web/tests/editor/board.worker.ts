// A real editor worker for the browser tests: the worker's own code (`serveEditor`), with the
// test ops added to the registry's maps, since no game ships ops yet.

import { serveEditor } from "@glade/edit";
import { findWithOps } from "./board";

serveEditor(self, findWithOps);
