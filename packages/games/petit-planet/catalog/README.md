# @glade/petit-planet-catalog

The items Glade ships for Petit Planet: its **base catalog**. The profile names the kinds and
checks each entry; this package holds the items themselves. Each one is a catalog entry with a
model of Glade's own, built from plain shapes ([item models](../../../../docs/profiles/models.md)),
and its meta for the drawer: a plain name, a category and search tags.

```ts
import { catalog, items } from "@glade/petit-planet-catalog";

const island = bind(petitPlanet.maps.planet, catalog); // rules and drawing read it
islandDrawerItems(island, items); // the drawer's cards (@glade/petit-planet-ui)
```

Types are `glade:<id>`, so they never clash with a pack's (`pack:<packId>:<slug>`). It imports
only the game's profile, `@glade/core` and `@glade/render` (ESLint keeps it so).

## The items

Footprints in tiles; the drawer shows them on hover. They follow the game's rule (the profile's
README, [Item sizes](../profile/README.md#item-sizes)): a normal item covers 1 × 1 tile and its
model fills it; half a tile is only for small things, and none of these is one. The teapot, the
candle and the potted plant are 1 × 1 on the ground; on a table they will be smaller (things on
tables come in Phase 3), and `placeable` keeps their place on a table's top for then.

![The player beside the chair and the barrel, with the bookcase, the lamp post, the potted plant, the teapot and the candle](../../../../docs/planner/img/item-sizes-figure-iso.jpg)

![The drawer with the 20 base items](../../../../docs/planner/img/base-catalog-drawer.png)

| Category          | Item          | Kind     | Footprint | Notes                                        |
| ----------------- | ------------- | -------- | --------- | -------------------------------------------- |
| Basic Furniture   | Round Table   | item     | 1 × 1     | a top with a 3 × 3 grid (`surface`)          |
|                   | Chair         | item     | 1 × 1     | its seat is two-thirds of a tile wide        |
|                   | Bench         | item     | 2 × 1     |                                              |
| Functional        | Barrel        | item     | 1 × 1     |                                              |
|                   | Wheelbarrow   | item     | 1 × 1     |                                              |
| Interior Fixtures | Bookcase      | item     | 1 × 1     | a full tile deep                             |
| Decorations       | Teapot        | item     | 1 × 1     | smaller on a table (`placeable`)             |
|                   | Candle        | item     | 1 × 1     | smaller on a table; its flame glows          |
| Greenery          | Potted Plant  | item     | 1 × 1     | smaller on a table                           |
| Outdoor           | Wooden Fence  | item     | 1 × 1     | pieces link to their neighbours (`connects`) |
|                   | Lamp Post     | item     | 1 × 1     | its lamp glows                               |
|                   | Boulder       | item     | 1 × 1     |                                              |
| Facilities        | Small House   | building | 4 × 3     | the game adds a door on its front            |
|                   | Garden Shed   | building | 2 × 2     |                                              |
| Plants            | Round Tree    | tree     | 1 × 1     |                                              |
|                   | Pine Tree     | tree     | 1 × 1     |                                              |
|                   | Bush          | shrub    | 1 × 1     |                                              |
|                   | Daffodils     | flower   | 1 × 1     |                                              |
| Other             | Wooden Bridge | bridge   | 1 × 4     | spans a gap: its ends rest on the cliffs     |
|                   | Ramp          | incline  | 1 × 3     | logs up a one-level cliff, over its top      |

The category names are the ui package's (`islandCategories`); the items name them by id.

**The ramp** is today's incline (the profile's Inclines): one tile across and three long, logs
laid crosswise in one run from the low ground up to the cliff top, where the last half tile carries
on over the grass cap and rests on it. Two posts stand on the low ground against the face and carry
the logs where they cross the edge. Its model is worked out in `src/items.ts` (`rampModel`).

![The ramp up the showcase's bank, in Iso](../../../../docs/planner/img/ramp-iso.jpg)

## Adding an item

1. Add it to `src/items.ts` with `item(id, kind, footprint, glyph, [name, category, tags], model)`,
   building the model from `src/shapes.ts`. Names are plain words; footprints are in half tiles.
2. Add it to `showcase/index.ts` where it can stand.
3. Run `pnpm test packages/games/petit-planet/catalog packages/testkit/contract`: every entry must
   pass the catalog checks on every map of the game, and the showcase must have no problems.

## The showcase

`@glade/petit-planet-catalog/showcase` is for tests, stories and pictures, never for library code.
`showcase()` is a new island with one of each item: a stream with the bridge over it, a raised bank
with the house on it and the ramp up it, and the small things beside the table, each on its own
tile. A new island is flat,
so the bridge and the ramp can't stand on it; `showcaseGround()` is the same island with nothing on
it, for placing them. Storybook's **Petit Planet → Base catalog** opens the planner on it.

![One of each on the showcase island, in Iso](../../../../docs/planner/img/base-catalog-iso.jpg)
