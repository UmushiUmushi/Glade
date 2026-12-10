# Saving, library and sharing

> **In short:** Your maps and packs are **drafts**, saved to the server as you work and owned by
> your account ([accounts](accounts.md)). **Share** publishes a **snapshot**: a frozen copy that
> never changes, behind a link anyone can open. To edit someone's map, you **make a copy**. The
> copy is yours and doesn't depend on the original, so nothing breaks if the author changes or
> removes theirs.

## A map's life

```mermaid
flowchart LR
    D["Draft<br/>(owner edits, autosaved)"] -- "Share" --> S1["Snapshot v1<br/>(frozen)"]
    D -- "Update shared map" --> S2["Snapshot v2<br/>(frozen)"]
    S1 --> L["Share link<br/>/m/7Hq2xV9…<br/>shows the latest snapshot"]
    S2 --> L
    L -- "Make a copy" --> C["Someone else's draft<br/>'copied from 7Hq2xV9 v2'"]
```

| Step                     | Who    | What happens                                                                                                                           | Can it change later? |
| ------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| 1. **Draft**             | Owner  | The map autosaves to the server, owned by the owner's account.                                                                         | ✅ By the owner      |
| 2. **Share**             | Owner  | The server freezes the draft as snapshot v1 and returns a link.                                                                        | ❌ Never             |
| 3. **Open the link**     | Anyone | Shows the latest snapshot, read-only. No account needed.                                                                               | —                    |
| 4. **Make a copy**       | Anyone | A new draft for the visitor, with a note "copied from 7Hq2xV9 v1".                                                                     | ✅ By the visitor    |
| 5. **Update shared map** | Owner  | Freezes the current draft as snapshot v2. The link now shows v2. v1 still exists.                                                      | ❌ v1 never changes  |
| 6. **Make private**      | Owner  | The owner picks **Private** in the Share dialog. The link shows the [private map page](#draft-urls). Copies from step 4 are untouched. | —                    |
| 7. **Make public again** | Owner  | The same link comes back with the **same** shared version. It does not update: the owner updates when they choose.                     | —                    |

So:

- **Edit rights are always "only the owner".** No edit keys, no edit links, nothing to revoke.
- **A shared map can't be wiped from under people.** Each copy holds its own full map. Example: 40
  people copy Ana's island, then Ana makes it private. All 40 copies keep working.
- **Shared maps never update by themselves.** The owner decides when, with **Update shared map**.

## Drafts and autosave

```mermaid
flowchart LR
    W["Editor worker<br/>(each commit)"] --> B[("IndexedDB<br/>edit buffer")]
    B -- "2 s quiet, or every 10 s<br/>while editing, or tab hidden" --> API["PUT /drafts/:id<br/>(If-Match: revision)"]
    API --> Row[("drafts row<br/>overwritten in place")]
```

1. Every commit is written to **IndexedDB** at once (debounced by 1 second). This is a buffer, so a
   closed tab or a dropped connection loses nothing.
2. The browser uploads the draft after **2 seconds** with no edits, at most every **10 seconds**
   while editing goes on, and when the tab is hidden.
3. The server **overwrites** the draft's row and adds 1 to its `revision`. Drafts keep no history
   on the server. Undo history lives in the browser.
4. The draft's map file is checked like any upload ([upload checks](README.md#upload-checks-in-order)).

Example: Amy places a brick, then another brick 1 second later. The server only ever sees the
2-brick map, because the first upload waits for 2 quiet seconds.

**Built so far: saving on this device.** There is no server for drafts yet, so IndexedDB is the
only copy. Each game's map is kept apart, as one map file (`glade-maps`, under "game/map"). The
planner opens the kept map, or a new one when none is kept; a reload brings the map back as it was,
with Undo and Redo empty. A change is kept 1 second after the last one, at most 10 seconds after the
first while changes keep coming, and at once when the tab is hidden or the planner is left. The page
keeps its own copy of the map, which always equals the editor worker's after a change, so a save
needs no message to the worker; the worker reads the kept file when the map opens
([the editor worker](../edit/README.md#the-editor-worker)). A browser that refuses (a private
window, a full disk) logs `GLD-STORE-001`, and every change after it tries again quietly. Code:
`apps/web/src/platform/map-store.ts` (IndexedDB) and `apps/web/src/platform/saving.ts` (opening the
kept map, the autosave).

**The save status** sits after the map's name (on a phone under Undo and Redo). The save status
says where the autosave stands:

| The status reads | On the phone | Meaning                                    | Detail line                                                                    |
| ---------------- | ------------ | ------------------------------------------ | ------------------------------------------------------------------------------ |
| **Saved**        | "Saved"      | Every change is saved.                     | "Saved just now"                                                               |
| **Saving…**      | "Saving"     | Glade is saving changes right now.         | "Saving your changes…"                                                         |
| **Not saved**    | "Retry"      | The last save failed. A click tries again. | "Couldn't save. Click to try again" (phone: "Couldn't save. Tap to try again") |

The detail line shows on hover or focus. On the phone, a tap on the save status shows the detail
line.

A failed save also adds the problem "Couldn't save your changes" to the problems chip. Its
**Details** say: "Glade lost its connection while saving. Your changes are kept on this device and
will save once you're back online. You can also retry from the save status next to Undo and Redo."

**Offline or server down:** editing goes on. Edits wait in IndexedDB and the save status reads
"Not saved". Glade retries with back-off and uploads when the server is back. A click on "Not
saved" tries again at once. Maps opened recently are cached in IndexedDB, so they still open.

**Two devices at once:** see [accounts](accounts.md#two-devices-editing-the-same-map).

**Save points** are left out of the first version. The Menu has New, Save As and Share, and no Save
entry: **Save As** makes a copy to go back to, and Undo covers the rest (Q-50).

## The Library

One window, opened from **Menu → Library** (Maps · Packs). It lists what your account owns, and the
shared maps you have opened.

| Part   | Detail                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Header | The title "Library", the tabs **Maps** · **Packs**, and a ✕ button (**Close Library**).                                                                                                    |
| Filter | **All** · **Drafts** (your maps that are not shared yet) · **Shared** (your maps with a public link) · **View only** (other people's maps you opened). Each filter button shows its count. |
| Search | By name. The field says "Search maps" (on the Packs tab: "Search packs"). A ✕ in the field clears the search.                                                                              |
| Sort   | **Last changed** (default) · **Oldest first** · **Name A–Z**                                                                                                                               |
| Cards  | One card per map or pack ([cards](#library-cards)).                                                                                                                                        |
| Footer | The count ("9 maps"), and the **Select** button. When a filter or a search hides cards, the count reads "Showing 3 of 9 maps".                                                             |

In the Library, the word **Draft** means "not shared yet". A map that you share leaves the Drafts
filter and shows under Shared. A map that you make Private again is a draft again. Example: Ana has 5 maps and shares 2 of them. Drafts counts 3 and
Shared counts 2. (Elsewhere on this page, "draft" is the server's word for the copy that you edit,
shared or not.)

### Library cards

| Card | Shows                                                                                                     |
| ---- | --------------------------------------------------------------------------------------------------------- |
| Map  | A thumbnail of the island, the badges, the name, and when the map last changed ("Changed 2 hours ago")    |
| Pack | Three of the pack's items on a coloured ground, the badges, the name, and "8 items · Changed 5 hours ago" |

- A click on the picture opens the map or pack ("Open Lagoon Village").
- The **⋯** button ("More") shows when the pointer is over the card. The ⋯ button opens the card
  menu.
- A right click on the card opens the same card menu.

| Badge            | Meaning                                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| Draft            | Yours, and not shared yet.                                                                           |
| Shared           | Has a public share link.                                                                             |
| Unshared changes | Shared, and the draft has changed since the shared version.                                          |
| View only        | Someone else's shared map that you opened.                                                           |
| New changes      | The owner of a view-only map has updated it since you last looked. Opening the map clears the badge. |
| Under review     | Your shared map is hidden until the site owner has looked at reports ([cases](admin.md#cases)).      |

### The card menu

| Card                  | Entries, in order                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Your own map or pack  | **Update shared map** (on a pack: **Update shared pack**), only when the card has unshared changes · **Open** · **Rename** · **Duplicate** · **Share** · **Delete** |
| View-only map or pack | **Open** · **Make a copy** · **Copy link** · **Remove from Library**                                                                                                |

| Entry               | What happens                                                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Update shared map   | Only on a card with the badge Unshared changes. The entry comes first and is highlighted. The shared map updates at once. A toast says "Shared map updated" (or "Shared pack updated"). |
| Open                | Opens the map or pack.                                                                                                                                                                  |
| Rename              | The name on the card turns into a text field. `Enter` keeps the new name. `Esc` keeps the old name. An empty field keeps the old name too.                                              |
| Duplicate           | A copy appears right after the card, as a draft, with " (copy)" after the name. A toast says "Duplicated "Lagoon Village"".                                                             |
| Share               | Opens the Share dialog ([below](#the-share-dialog)). The link of your own map is in the Share dialog, so your own cards have no Copy link entry.                                        |
| Delete              | The card goes at once, with no question. A toast says "Deleted "Lagoon Village"" and has an **Undo** button.                                                                            |
| Make a copy         | A copy appears right after the card, as a draft of yours, with " (copy)" after the name. A toast says "Copied to your drafts".                                                          |
| Copy link           | Copies the share link. A toast says "Link copied".                                                                                                                                      |
| Remove from Library | The card goes at once. A toast says "Removed "Pebble Point"" and has an Undo button. The owner's map is untouched.                                                                      |

The card menu has no Export entry: maps move between people by links ([no files](#no-files)).

### Selecting several cards

1. Click **Select** in the footer. Each card gets a tick box in place of the ⋯ button. A click on
   a card ticks the card.
2. A bar replaces the footer: "2 selected" · **Select all** · **Cancel** · **Delete 2**.
3. Select all ticks every card that the filter and the search show. The button then reads **Select
   none**.
4. The Delete button carries the number of ticked cards. With no card ticked, the button reads
   "Delete", and a click shows the toast "Pick the maps to delete first".
5. Delete removes the ticked cards at once and ends the selection. A toast says "Deleted 2 maps"
   and has an Undo button.

On the Packs tab, these texts say "pack" and "packs".

### When the Library has nothing to show

| Filter                 | Title                    | Text under the title                                                              |
| ---------------------- | ------------------------ | --------------------------------------------------------------------------------- |
| All                    | "No maps yet"            | "Maps you make, or open from someone else, show up here."                         |
| Drafts                 | "No drafts"              | "Drafts are maps you haven't shared yet."                                         |
| Shared                 | "Nothing shared yet"     | "Share a map and it shows up here, with its link."                                |
| View only              | "Nothing view-only yet"  | "When you open a map someone else shared, it lands here. Make a copy to edit it." |
| A search finds nothing | "No maps match "picnic"" | "Try another name, or clear the search.", with the button **Clear search**        |

On the Packs tab, the texts say "pack" in place of "map". The text for All reads "Catalog packs you
make, or open from someone else, show up here."

### Deleting and making private

**Deleting a shared map** deletes the draft and its shared versions. The toast with **Undo** stays
10 seconds, and Undo brings everything back. After that the link shows the
[private-map page](#draft-urls), as a link to any map that doesn't exist does.

**Making a map private never deletes your draft**, and keeps its shared version for when you make it
public again. A draft that was never shared is never deleted (except by the
[clean-up](accounts.md#clean-up) of anonymous accounts unused for 12 months).

## Share a map, step by step

The **Menu** shows where a map stands, and the Menu opens the **Share dialog**.

| Where                                  | What it shows                                                                                                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The pill beside the map's name         | **Private** or **Public**. A click on the pill opens the Share dialog.                                                                                                                                        |
| The line under the map's name          | "Changes not shared yet", with a yellow dot, when a public map has changes. A click on the line opens the Share dialog. Tooltip: "Only you can see your newest changes. Open Share to update the shared map". |
| The **Share** tile                     | Opens the Share dialog. Tooltip: "Share this map". When a public map has changes, the tile carries a yellow dot and the tooltip reads "Share this map. Your newest changes aren't shared yet".                |
| The save status, next to Undo and Redo | When a public map has changes, the save status carries a yellow dot. A click on the save status then opens the Share dialog.                                                                                  |

In the planner, a yellow dot is the one mark for changes that are not shared yet.

| State   | The pill says | The pill's tooltip                                                   | The Share dialog shows                                                          |
| ------- | ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Private | "Private"     | "Private: only you can see it. Click to share"                       | One preview of the map. The Link field is greyed.                               |
| Public  | "Public"      | "Public: anyone with the link can view. Click to change"             | One preview, "Shared map is up to date" and when. The link, with **Copy Link**. |
| Changes | "Public"      | "Public, but your newest changes aren't shared yet. Click to update" | "Shared version" beside "Your version", and the button **Update shared map**.   |

On the phone, the tooltips say "Tap" in place of "Click".

While a public map has changes not shared yet, the detail line of the save status reads "Saved just
now · only you see changes until you update". On the phone, the detail line reads "Saved · only you
see new changes", and a tap on the save status shows the detail line.

### The Share dialog

The Share dialog opens from **Menu → Share**, or from the pill beside the map's name.

| Part, top to bottom | What it shows                                                                                                                                                                                                                                                                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title               | **Share Map**, with the map's name under it, and a ✕ that closes the dialog.                                                                                                                                                                                                                                                                                     |
| **What's shared**   | A preview card: a small picture of the map, the map's name, the game ("Petit Planet map") and the size in tiles ("26 × 16 tiles").                                                                                                                                                                                                                               |
| Up to date          | On a public map with no newer changes, the preview card adds "Shared map is up to date" and when the map was shared ("2 hours ago").                                                                                                                                                                                                                             |
| Changes             | On a public map with changes, two pictures stand side by side in place of the preview card: **Shared version** with its time, and **Your version** with a yellow dot and "Not shared yet". Under the pictures: "Your changes are only visible to you until you update." and the button Update shared map.                                                        |
| **Version note**    | A text field under the pictures or the preview card, with the placeholder "What changed? (optional)", up to 200 characters. The note goes with the next version: the one made by **Update shared map**, or by picking Public the first time. Visitors read the note under "Version note" on the shared map. A note can't be changed after its version is shared. |
| **Catalog packs**   | Every pack the map uses, and how many ("3 packs"). Each pack shows its name and its count of custom items ("5 custom items"). A long list scrolls. A map that uses no pack has no Catalog packs list.                                                                                                                                                            |
| Who can see the map | Two cards, with one of them picked: Private, "Only you", and Public, "Anyone with the link".                                                                                                                                                                                                                                                                     |
| **Link**            | The share link, and the button Copy Link (on the phone: **Copy**). After a click, the button reads "Copied!". The field and the button are greyed while the map is Private.                                                                                                                                                                                      |
| Note                | One sentence about the link (the table below).                                                                                                                                                                                                                                                                                                                   |

The Share dialog has no Done button and no Cancel button. A click on the Private card or the Public
card applies at once. The ✕, or a click outside the dialog, closes the dialog.

| The map is                                 | The note at the bottom says                                                                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Public                                     | "Anyone with this link sees the shared version, along with the catalog packs it uses."                                                   |
| Private, and never shared                  | "Make the map public to get a link you can share."                                                                                       |
| Private, shared before, no newer changes   | "Making it public again brings back the same shared version, on the same link."                                                          |
| Private, shared before, with newer changes | "Making it public again brings back the version shared 2 hours ago, on the same link. Your newer changes stay private until you update." |

### Sharing for the first time

1. Open the Share dialog.
2. The dialog shows what will be shared: the preview of the map, and under Catalog packs every pack
   the map uses.
3. Click the **Public** card.
4. Glade publishes those of **your packs** that have changes, then the map.
5. The Link field now holds one link, and Copy Link copies the link:
   `https://glade.app/petit-planet/planner/m/7Hq2xV9pLk3mRt8wZ4bN1`
6. The pill in the Menu reads "Public". In the Library, the map's badge changes from Draft to
   Shared.

**Later changes** stay with you until you update. Example: Ana shares her island, then adds a
bench. The Menu shows "Changes not shared yet". Ana opens the Share dialog and clicks Update shared
map. The dialog now shows "Shared map is up to date". The Library offers the same update in the
card menu ([the card menu](#the-card-menu)).

Going Public → Private → Public **does not** update the shared map: it brings back the same shared
version on the same link.

```mermaid
sequenceDiagram
    actor A as Ana
    participant G as Glade (Ana's browser)
    participant S as Glade server
    actor B as Ben
    A->>G: Menu → Share, then Public
    G->>S: publish changed packs
    S-->>G: pack id + version
    G->>S: POST /drafts/:id/share
    S-->>G: share id, version 1
    G-->>A: link
    A->>B: sends the link (chat, email…)
    B->>S: GET /shares/:id (no account needed)
    S-->>B: snapshot v1 + its packs
    B->>S: Make a copy (first save makes Ben's anonymous account)
    S-->>B: Ben's own draft
```

### Links

Every map has two ids: a **draft id** and, once shared, a **share id**. They are different random
strings, so a share link never gives away the draft id.

| Link                               | Example                                | Shows                                                                      | Who can open it |
| ---------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- | --------------- |
| `/<game>/planner/d/<draft id>`     | `/petit-planet/planner/d/Xk82mQp4…`    | The draft, ready to edit. This is the address bar while you work.          | The owner       |
| `/<game>/planner/m/<share id>`     | `/petit-planet/planner/m/7Hq2xV9…`     | The latest snapshot. The **⋯** menu says "Version 3 · updated 2 days ago". | Anyone          |
| `/<game>/planner/m/<share id>?v=2` | `/petit-planet/planner/m/7Hq2xV9…?v=2` | Exactly version 2, forever. Good for guides and posts.                     | Anyone          |

Opening a share link shows the map read-only ([view only](../planner/screen.md#someone-elses-map-view-only)):
no paint tools, no item drawer and no editing controls. The top bar offers **Make a copy**. If you open your **own** share
link, the top bar says **Open my draft** instead. The ⋯ menu has the version note. On someone
else's map, the ⋯ menu also has **Report map** ([abuse reports](admin.md#abuse-reports)).

### Save As and Make a Copy

Both dialogs make a new draft that is yours, private and not shared. The new draft opens for
editing.

| Part       | Save As                                                                                           | Make a Copy                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Opens from | **Menu → Save As**, on your own map                                                               | Make a copy in the view bar, or the **Copy** tile in the Menu, on someone else's shared map    |
| Title      | **Save As**                                                                                       | **Make a Copy**                                                                                |
| Field      | **Map name**, filled in with the map's name and " (copy)"                                         | The same field                                                                                 |
| Note       | "Makes a separate, private copy in your Library. Changes to this map already save automatically." | "Adds your own copy to your Library as a draft. You can edit it; the original stays as it is." |
| Buttons    | **Cancel** · **Save Copy**                                                                        | Cancel · **Make Copy**                                                                         |

Example: Ana's map is "Lagoon Village". Ana opens Save As, and the field reads "Lagoon Village
(copy)". Ana types "Lagoon Village, winter" and clicks Save Copy.

- An empty field gives the name with " (copy)".
- A name that equals the map's own name gets " (copy)" added, so the two maps can be told apart.
- A ✕ at the top right closes the dialog, like Cancel.

### Draft URLs

Someone who isn't the owner opens a draft URL:

| The draft is…             | They see                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------- |
| Private, or doesn't exist | The **private map** page (below). Both cases look the same, so ids can't be probed. |
| Shared                    | A redirect to its share link, showing the latest snapshot.                          |

The redirect covers a common mistake: the owner copies the address bar instead of the link in the
Share dialog. The owner already made that snapshot public, so the redirect gives nothing away.

The private map page, headed **"This map is private"** (the owner made the link private):

| You are    | The page offers                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| Logged out | "Is this your map? Log in to open it." · **Log in** · **Go to Glade home** (and Log in in the top bar) |
| Logged in  | **Go to Glade home** · **Open my Library** · a "switch account" link                                   |

Never a silent redirect to a blank planner: that looks like the map loaded empty.

## Packs

Packs work like maps: a draft that only you change, frozen published versions, and copies.

| Rule                                                                                   | Why                                     |
| -------------------------------------------------------------------------------------- | --------------------------------------- |
| A pack has an id, a name, a game and a **version**.                                    | So maps can say exactly what they need. |
| Published versions never change. Publishing again makes a new version.                 | Old maps keep working.                  |
| A map stores which pack versions it uses.                                              | Opening a map loads exactly those.      |
| Your draft map may use your **draft** pack. Sharing the map publishes the pack first.  | A share link never points at a draft.   |
| When a newer pack version exists, the map shows "Pack update available".               | You choose when to update.              |
| A pack version that any map uses is **never deleted**, even after you make it private. | Nobody's map loses its items.           |
| Packs can be shared on their own, with the same kind of link.                          | Share an item set without a map.        |

**Making a pack private**, example:

1. Ana publishes "Garden pack v2".
2. Ben copies Ana's map, which uses Garden pack v2.
3. Ana makes the Garden pack private.
4. The pack's own link says "removed", and nobody new can add it.
5. Ben's map still loads Garden pack v2, because Ben's map uses Garden pack v2.

Only the site owner's `glade-admin hide` ([running the site](admin.md)) removes a pack version that maps use (for abuse). Those maps then show
grey stubs and "3 items are no longer available".

## No files

Glade has no file import or export. Maps and packs live on the server, found by their ids, and
links are how they move between people. The one exception is privacy: **Settings → Account →
Download my data** gives you a zip of everything Glade holds for you
([accounts](accounts.md#your-data)).

## What the server knows

| Stored                                                    | Not stored                          |
| --------------------------------------------------------- | ----------------------------------- |
| Your drafts and packs (once you save), and what you share | Anything you never saved            |
| Who owns each draft and share (an account id)             | Who opened a share link             |
| When things were created and changed                      | IP addresses (not kept in app logs) |
| Bug reports you choose to send                            | Analytics                           |

What is stored about the account itself is in [accounts](accounts.md#what-glade-stores-about-people).
