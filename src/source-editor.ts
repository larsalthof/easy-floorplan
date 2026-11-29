/** Editor-only materialization. Source geometry never travels back into saved YAML. */
import type { Floor, FloorplanCardConfig, FloorItem } from "./types";
import { getFloors } from "./types";
import { composeFloorplanSource } from "./floorplan-source";

const drawingKeys = ["walls", "openings", "items", "texts", "furniture", "trackers", "areas", "roofs", "panels"] as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function sourceEditorView(base: FloorplanCardConfig, local: FloorplanCardConfig): FloorplanCardConfig {
  const view = composeFloorplanSource(base, local);
  const inherited = getFloors(base);
  return { ...view, source: local.source, floors: getFloors(view).map((floor) => {
    const source = inherited.find((f) => f.id === floor.id);
    const result = { ...floor };
    for (const key of drawingKeys) {
      // Room clipping may split wall IDs a second time. All geometry is shared;
      // only local device items are editable in a receiving card.
      const sourceIds = new Set(source?.items.map((i) => i.id));
      (result as unknown as Record<string, unknown>)[key] = (floor[key] ?? []).map((element) =>
        key !== "items" || sourceIds.has(element.id) ? { ...element, locked: true } : element);
    }
    return result;
  }) };
}

export function sourceEditorSave(
  raw: FloorplanCardConfig, base: FloorplanCardConfig,
  previous: FloorplanCardConfig, edited: FloorplanCardConfig,
): FloorplanCardConfig {
  const out = structuredClone(raw);
  const excluded = new Set<string>([...drawingKeys, "floors", "source", "width", "height", "symbols"]);
  for (const key of new Set([...Object.keys(previous), ...Object.keys(edited)])) {
    if (!excluded.has(key) && !same(previous[key], edited[key])) {
      if (edited[key] === undefined) delete out[key];
      else out[key] = structuredClone(edited[key]);
    }
  }
  const sourceFloors = getFloors(base);
  const localFloors = structuredClone(raw.floors ?? []);
  const oldViews = getFloors(previous);
  const views = getFloors(edited);
  for (const f of sourceFloors) {
    const sourceIds = new Set(f.items.map((it) => it.id));
    const oldVisibleIds = new Set(oldViews.find((v) => v.id === f.id)?.items.filter((it) => !sourceIds.has(it.id)).map((it) => it.id));
    const localFloor = localFloors.find((v) => v.id === f.id);
    const original = [...(localFloor?.items ?? []), ...(sourceFloors.length === 1 ? raw.items ?? [] : [])];
    // Items outside the room filter remain in YAML even though they cannot be
    // edited in this view. Deleting a visible local item does remove it.
    const hidden = original.filter((it) => !oldVisibleIds.has(it.id));
    const items: FloorItem[] = [...hidden, ...(views.find((v) => v.id === f.id)?.items ?? []).filter((it) => !sourceIds.has(it.id))];
    if (sourceFloors.length === 1) {
      out.items = items;
      if (localFloor) localFloor.items = [];
    } else if (localFloor) localFloor.items = items;
    else if (items.length) localFloors.push({ id: f.id, items } as Floor);
  }
  if (localFloors.length) out.floors = localFloors;
  return out;
}
