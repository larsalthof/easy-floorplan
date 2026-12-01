# Shared floorplans

One installation provides two cards: **Easy Floorplan** (`custom:easy-floorplan-card`) owns a drawing; **Easy Floorplan Area** (`custom:easy-floorplan-area-card`) reads that drawing and optionally filters it to one room. The source remains the only place to edit the shared architecture and furniture; other cards can choose their own view and add devices without duplicating the drawing. No backend integration is required.

```yaml
type: custom:easy-floorplan-area-card
source:
  dashboard: lovelace-home
  view: house
  floor_id: floor_main
view: 3d
```

`dashboard` is the dashboard's URL path. Omit it for the default dashboard. `view` is the view's path, or its numeric index written as a string when the view has no path. Nested stacks, conditional cards and section cards are searched. If the view contains several Easy Floorplan cards, specify `card_index` (zero-based, in traversal order).

The logged-in user must be allowed to read the source dashboard. A missing or inaccessible source produces an error and a Retry button. Circular references are rejected. Source cards need not be mounted or visible. A saved dashboard triggers a reload through Home Assistant's `lovelace_updated` event; reopening the card also reloads its source. Device state updates do not refetch dashboards.

## Independent views and extra entities

Settings written on the receiving card override the source settings, including `view`, rotation and appearance. Omitted settings inherit the source value. Source geometry is read-only here. In the Area card’s visual editor, use **Source floorplan** above the canvas to configure the source and choose the floor and room from dropdowns populated by that source. The shared drawing appears on the normal canvas as read-only geometry. Add, place and edit local device badges with the usual tools. All normal project view settings remain available. Canvas dimensions come from the source for whole-plan views, or from the fitted room bounds when a room is selected. Local width and height overrides take precedence. Saving stores only the reference, local overrides and local items, never a copy of the shared drawing.

Local `items` are appended, rather than replacing source items:

```yaml
type: custom:easy-floorplan-area-card
source:
  dashboard: lovelace-home
  view: house
  floor_id: floor_main
view: 2d
items:
  - id: local_temperature
    kind: sensor
    entity: sensor.bedroom_temperature
    x: 720
    "y": 360
```

Saved coordinates are the original source-plan coordinates. In room-only mode, the editor fits its canvas to the selected room and displays room-local coordinates. Adding a device places it inside that room; saving converts its position back to source-plan coordinates. Use unique item IDs. A top-level `items` list requires a single selected floor. To add items to several source floors, use local `floors` entries with matching `id` values and `items` lists. Local symbols are merged by symbol ID. The receiving card never writes to the source.

## Render one room

Add the floorplan area's ID (not its linked Home Assistant area ID):

```yaml
source:
  dashboard: lovelace-home
  view: house
  floor_id: floor_main
  area_id: bedroom
```

This filters the data before entity collection and rendering, in both 2D and 3D. Only the selected floor and area remain. Walls are split and clipped against the room polygon, including concave rooms. Windows, text and panels are included when their anchor lies inside or on the room boundary; trackers use their rectangle's center. Furniture is included when its rotated rectangular footprint overlaps or touches the room, even if its centre is outside. Badges use their anchor position. Local entities are subject to the same filter. Objects anchored in the room retain their complete symbol, even if part of it crosses the boundary.

The card uses the selected room’s bounds as its canvas before 2D/3D projection, rather than zooming within the full house canvas. Whole-floor background images, roofs and floor summaries are omitted in room-only mode, so they do not introduce information from other rooms. This is not a privacy boundary: Home Assistant still returns the source dashboard's complete configuration before the client filters it. The other rooms are not rendered or watched for normal device-state updates by this card.

## Distance tolerance

Under **Source floorplan**, set separate device and furniture distance tolerances. Both default to zero and use plan units (normally centimetres):

```yaml
areaOffset:
  device: 10
  furniture: 20
```

Device distance is measured from the badge anchor to the room polygon. Furniture distance is measured from its rotated footprint to the room polygon. These are geometric distances, not screen pixels; badge icon size does not affect selection. The canvas expands to include retained furniture footprints and badge anchors. Walls remain clipped to the original room polygon, so tolerance does not bring in neighbouring walls. These settings only apply when a source room is selected.

## Migrating earlier previews

On receiving cards with `source:`, change only `type` from `custom:easy-floorplan-card` to `custom:easy-floorplan-area-card`. Keep the source card itself as `custom:easy-floorplan-card`. Existing source references, room choices, tolerances, local items and appearance settings remain valid. Both cards are registered in Home Assistant’s Add card picker by the same JavaScript resource; no second installation is needed.

The Area card owns loading, dashboard subscriptions, filtering and room framing. It passes a resolved ordinary configuration to the full renderer. The Area card embeds the unchanged original renderer, and its own editor embeds the unchanged original canvas editor. Source selection, loading, coordinate conversion and local-only serialization belong exclusively to the Area components. The full card does not fetch another dashboard.

### Room framing and local canvas size

For a selected room, the Area card fits the room polygon and retained furniture
footprints. It also reserves a margin around the room equal to the larger of
`areaOffset.device` and `areaOffset.furniture`, in plan units. These options still
control inclusion independently; the margin does not include additional walls.

Local `width` and `height` override the automatically calculated canvas dimensions,
independently. The room is centred in that canvas without rescaling its geometry.
Omitted dimensions remain automatic; dimensions inherited from the source do not
prevent room fitting. These are **plan units**, not the card's pixel dimensions.
Smaller values intentionally crop the available canvas; larger values add space.
The Home Assistant view/grid still determines the card's screen size.

The Area card separately measures rendered badges and labels, including their gap,
and reserves screen-space padding around the plan. This works with both fixed and
plan-scaled overlays and refreshes when labels or the available card size change.
Manual zoom and pan do not trigger automatic refitting. The original full-plan
card is unaffected.
