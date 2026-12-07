// The pieces a Settings tab is made of: a setting's name with its quiet line under it, and a
// switch on a row of its own. Rows are split by dotted lines (settings-window.css).

import { Switch } from "@glade/ui";

/** A setting's name, with its quiet line under it when it has one. */
export function Named(props: { name: string; note?: string }) {
  return (
    <span className="glade-settings-text">
      <span className="glade-settings-name">{props.name}</span>
      {props.note && <span className="glade-settings-note">{props.note}</span>}
    </span>
  );
}

/** A switch on a row of its own: its name and quiet line on the left, the switch at the right. */
export function SwitchRow(props: {
  name: string;
  note: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="glade-settings-row">
      <Switch size="lg" note={props.note} isSelected={props.on} onChange={props.onChange}>
        {props.name}
      </Switch>
    </div>
  );
}
