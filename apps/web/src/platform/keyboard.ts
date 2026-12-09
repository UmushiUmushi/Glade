// The keyboard this browser has: on a Mac (and an iPad with a keyboard) ⌘ does what Ctrl does
// elsewhere, so the planner's commands take ⌘ there and its tooltips show it (docs/planner/
// behaviour.md, Full key map).

import { isMacPlatform } from "@glade/planner";

/** What the page can read of the platform: `navigator`, or a made-up one in a test. */
type Platform = Pick<Navigator, "platform"> & { userAgentData?: { platform?: string } };

/** Whether this browser runs on a Mac or an iPad: ⌘ takes Ctrl's place there. */
export function onMac(nav: Platform | undefined = globalThis.navigator): boolean {
  if (!nav) return false;
  return isMacPlatform(nav.userAgentData?.platform || nav.platform || "");
}
