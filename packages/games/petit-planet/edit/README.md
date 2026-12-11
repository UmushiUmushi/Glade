# @glade/petit-planet-edit

The edits only Petit Planet has. The shared ops (placing, moving, turning and removing things;
painting and erasing paths) come from `@glade/edit`; this package adds the island's **terrain**,
because the island's terrain is a heightmap of its own ([Terrain belongs to its
game](../../../../docs/edit/README.md#terrain-belongs-to-its-game)).

```ts
import { ownOps } from "@glade/petit-planet-edit";

ownOps.planet; // { brushLayer }: the island's own ops, joined to the shared ones in the worker
```

The worker's registry (`apps/web/src/app/game-edits.ts`) joins them to the shared ops of each map.
Homes have none of their own yet.

## Terrain ops

| Op           | Input                   | Does                                                                                                          |
| ------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| `brushLayer` | `cells`, `level`, `dir` | Raises (`dir` 1) or lowers (`dir` −1) by one level each dry block of `cells` at `level`; the rest are borders |

What it does and why: [terrain ops](../../../../docs/edit/README.md#terrain-ops). Tests: the refused
input here (`tests/`), the rules at work on the real-size island in
`packages/testkit/edit/terrain.test.ts`.
