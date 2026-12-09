// Where the planner's actions log (docs/planner/internals.md, The action pipeline): a logger with
// the planner's events, writing to the lines Settings → Debugging shows, and the action ids, one
// count for the whole visit so no two actions share one. The page's own is made with its logging
// (platform/logging.ts); stories and tests get one in memory.

import { actionIds, createLogger, plannerEvents, type Logger, type Sink } from "@glade/logging";

export interface ActionLog {
  logger: Logger<typeof plannerEvents>;
  /** A new action id: a_0001, a_0002, … */
  newAction(): string;
}

/** An action log in memory, writing to `sink` (a memory log's lines), strict about its events. */
export function memoryActions(sink: Sink): ActionLog {
  const logger = createLogger(plannerEvents, {
    clock: { now: () => performance.now(), epoch: () => Date.now() },
    session: "s_memory00",
    sinks: [sink],
    strict: true,
  });
  return { logger, newAction: actionIds() };
}
