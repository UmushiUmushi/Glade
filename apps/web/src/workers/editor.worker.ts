// The editor worker: a background thread that owns the real map, runs every edit, undo and redo,
// and asks the profile's rules what is wrong (docs/edit/README.md, The editor worker). The page
// talks to it through the bridge (platform/editor-bridge.ts) and draws a read-only copy.

import { serveEditor } from "@glade/edit";
import { editableMap } from "../app/game-edits";

serveEditor(self, editableMap);
