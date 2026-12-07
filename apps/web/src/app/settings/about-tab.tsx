// Settings → About: the Glade mark, the name and the version, then five links, each a row with an
// icon, a name, a quiet line and an "opens outside" arrow: GitHub, License, Privacy policy, Report
// an issue and Buy me a Ko-fi (in a warm fill). Last, the fan-made line, naming the game whose
// planner this is. A link with nowhere to go yet (no privacy page, no issue form, no Ko-fi page)
// is shown greyed, like everything else that waits. The build is in Debugging, not here.

import { Icon, type IconId } from "@glade/ui";
import type { Build } from "./settings-window";

export const SOURCE_URL = "https://github.com/UmushiUmushi/Glade";
export const LICENSE_URL = `${SOURCE_URL}/blob/main/LICENSE`;

interface AboutLink {
  name: string;
  note: string;
  icon: IconId;
  /** Where it goes; left out while there is nowhere yet. */
  href?: string;
  /** The friendly ask: the warm fill. */
  warm?: boolean;
}

export const ABOUT_LINKS: readonly AboutLink[] = [
  {
    name: "GitHub",
    note: "Source code and releases · github.com/UmushiUmushi/Glade",
    icon: "code",
    href: SOURCE_URL,
  },
  { name: "License", note: "MIT · free and open source", icon: "file-text", href: LICENSE_URL },
  { name: "Privacy policy", note: "What Glade keeps and why", icon: "shield" },
  { name: "Report an issue", note: "Something broken? Tell us", icon: "report" },
  { name: "Buy me a Ko-fi", note: "Help keep Glade running", icon: "coffee", warm: true },
];

function LinkRow({ link }: { link: AboutLink }) {
  const ready = link.href !== undefined;
  return (
    <a
      className="glade-settings-link"
      data-warm={link.warm ? "" : undefined}
      {...(ready
        ? { href: link.href, target: "_blank", rel: "noreferrer" }
        : { role: "link", "aria-disabled": true })}
    >
      <span className="glade-settings-link-disc" aria-hidden="true">
        <Icon id={link.icon} size={20} strokeWidth={2.4} />
      </span>
      <span className="glade-settings-text">
        <span className="glade-settings-link-name">{link.name}</span>
        <span className="glade-settings-link-note">{link.note}</span>
      </span>
      <Icon id="external" size={18} strokeWidth={2.6} />
    </a>
  );
}

export function AboutTab(props: { build: Build; gameTitle: string }) {
  return (
    <div className="glade-settings-about">
      <div className="glade-settings-about-head">
        <span className="glade-settings-mark" aria-hidden="true">
          <span className="glade-settings-mark-disc">
            <Icon id="leaf" size={22} strokeWidth={2.6} />
          </span>
        </span>
        <span className="glade-settings-text">
          <span className="glade-settings-about-name">Glade</span>
          <span className="glade-settings-card-sub">
            Version {props.build.version} · planners for cosy building games
          </span>
        </span>
      </div>
      <div className="glade-settings-links">
        {ABOUT_LINKS.map((link) => (
          <LinkRow key={link.name} link={link} />
        ))}
      </div>
      <p className="glade-settings-fan">
        Glade is a fan-made tool. It isn’t made by or affiliated with the makers of{" "}
        {props.gameTitle}.
      </p>
    </div>
  );
}
