// Settings → Account (docs/planner/screen.md; docs/server/accounts.md). Logged out: one card,
// "You're not logged in", with Log in, and under it Delete my data, because a logged-out person's
// maps are kept on the server too. Logged in: a card with the picture, the username and Log out,
// then Download my data and Delete my account. Everything that needs the server waits for
// accounts, and is disabled until then.

import type { Account } from "@glade/planner";
import { Button, Icon } from "@glade/ui";
import type { ReactNode } from "react";
import { Named } from "./settings-rows";

/** The card at the top: a round picture, two lines, and a button at the right end. */
function Card(props: { loggedIn: boolean; title: string; sub: string; children: ReactNode }) {
  return (
    <div className="glade-settings-card">
      <span className="glade-settings-avatar" data-logged-in={props.loggedIn ? "" : undefined}>
        <Icon id="user" size={28} strokeWidth={2.4} />
      </span>
      <span className="glade-settings-text">
        <span className="glade-settings-card-title">{props.title}</span>
        <span className="glade-settings-card-sub">{props.sub}</span>
      </span>
      {props.children}
    </div>
  );
}

/** Deleting, in a box ringed in the alert colour. */
function Danger(props: { name: string; note: string; button: string }) {
  return (
    <div className="glade-settings-danger">
      <Named name={props.name} note={props.note} />
      <Button variant="danger" icon="trash" isDisabled>
        {props.button}
      </Button>
    </div>
  );
}

export function AccountTab(props: { account: Account | null; onLogOut?: () => void }) {
  if (!props.account) {
    return (
      <div className="glade-settings-rows">
        <Card
          loggedIn={false}
          title="You’re not logged in"
          sub="Log in to keep your maps in your Library and share them."
        >
          <Button variant="primary" icon="log-in" isDisabled>
            Log in
          </Button>
        </Card>
        <Danger
          name="Delete my data"
          note="Deletes your maps, packs and Library. Shared links stop working. This can’t be undone."
          button="Delete data"
        />
      </div>
    );
  }
  return (
    <div className="glade-settings-rows">
      <Card loggedIn title={props.account.username} sub="Signed in with Google">
        <Button variant="soft" icon="log-out" onPress={props.onLogOut} isDisabled={!props.onLogOut}>
          Log out
        </Button>
      </Card>
      <div className="glade-settings-row">
        <Named name="Download my data" note="A .zip of your maps, packs, Library and settings." />
        <Button variant="soft" icon="download" isDisabled>
          Request download
        </Button>
      </div>
      <Danger
        name="Delete my account"
        note="Deletes your account, maps, packs and Library. Shared links stop working. This can’t be undone."
        button="Delete account"
      />
    </div>
  );
}
