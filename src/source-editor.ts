/** Editor-only materialization. Source geometry never travels back into saved YAML. */
import type { Floor, FloorplanCardConfig, FloorItem } from "./types";
import { getFloors } from "./types";
import { composeFloorplanSource, inRoom, clipRoomWall } from "./floorplan-source";

const drawingKeys = ["walls", "openings", "items", "texts", "furniture", "trackers", "areas", "roofs", "panels"] as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function roomBounds(base: FloorplanCardConfig, local: FloorplanCardConfig) {
  const area = getFloors(base).filter(f => !local.source?.floor_id || f.id === local.source.floor_id)
    .flatMap(f => f.areas).find(a => a.id === local.source?.area_id);
  if (!area?.points.length) return undefined;
  const xs = area.points.map(p => p.x), ys = area.points.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(1, Math.max(...xs) - x), height: Math.max(1, Math.max(...ys) - y) };
}

/** Keep all editor layers in the same room-local coordinate system. */
function translate<T>(element: T, dx: number, dy: number): T {
  const out = { ...element } as Record<string, unknown>;
  for (const key of ["x", "x1", "x2"]) if (typeof out[key] === "number") out[key] = out[key] + dx;
  for (const key of ["y", "y1", "y2"]) if (typeof out[key] === "number") out[key] = out[key] + dy;
  if (Array.isArray(out.points)) out.points = out.points.map(p => translate(p, dx, dy));
  return out as T;
}

/** A concave room's bounding-box centre can lie outside the room. */
export function sourceEditorInsertion(config: FloorplanCardConfig): { x: number; y: number } {
  const center = { x: config.width / 2, y: config.height / 2 };
  const area = getFloors(config).flatMap(f => f.areas).find(a => a.id === config.source?.area_id);
  if (!area || inRoom(center, area.points)) return center;
  const ys = [...new Set(area.points.map(p => p.y))].sort((a, b) => a - b);
  const spans = ys.slice(1).flatMap((y, i) => clipRoomWall({ id: "insertion", x1: 0,
    x2: config.width, y1: (y + ys[i]) / 2, y2: (y + ys[i]) / 2 }, area.points));
  spans.sort((a, b) => (b.x2 - b.x1) - (a.x2 - a.x1));
  return spans.length ? { x: (spans[0].x1 + spans[0].x2) / 2, y: spans[0].y1 } : area.points[0];
}

export function sourceEditorView(base: FloorplanCardConfig, local: FloorplanCardConfig): FloorplanCardConfig {
  const view = composeFloorplanSource(base, local);
  const inherited = getFloors(base);
  const bounds = roomBounds(base, local);
  return { ...view, ...(bounds ? { width: bounds.width, height: bounds.height } : {}), source: local.source, floors: getFloors(view).map((floor) => {
    const source = inherited.find((f) => f.id === floor.id);
    const result = { ...floor };
    for (const key of drawingKeys) {
      // Room clipping may split wall IDs a second time. All geometry is shared;
      // only local device items are editable in a receiving card.
      const sourceIds = new Set(source?.items.map((i) => i.id));
      (result as unknown as Record<string, unknown>)[key] = (floor[key] ?? []).map((element) =>
        translate(key !== "items" || sourceIds.has(element.id) ? { ...element, locked: true } : element,
          -(bounds?.x ?? 0), -(bounds?.y ?? 0)));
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
  const bounds = roomBounds(base, raw);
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
    const items: FloorItem[] = [...hidden, ...(views.find((v) => v.id === f.id)?.items ?? []).filter((it) => !sourceIds.has(it.id)).map(it => translate(it, bounds?.x ?? 0, bounds?.y ?? 0))];
    if (sourceFloors.length === 1) {
      out.items = items;
      if (localFloor) localFloor.items = [];
    } else if (localFloor) localFloor.items = items;
    else if (items.length) localFloors.push({ id: f.id, items } as Floor);
  }
  if (localFloors.length) out.floors = localFloors;
  return out;
}
