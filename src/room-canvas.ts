import type { AreaFloorplanCardConfig as FloorplanCardConfig } from "./area-types";
import { furnitureFootprint } from "./room-overlap";

import { getFloors } from "./types";

/** Keep all editor layers in the same room-local coordinate system. */
export function translate<T>(element: T, dx: number, dy: number): T {
  const out = { ...element } as Record<string, unknown>;
  for (const key of ["x", "x1", "x2"]) if (typeof out[key] === "number") out[key] = out[key] + dx;
  for (const key of ["y", "y1", "y2"]) if (typeof out[key] === "number") out[key] = out[key] + dy;
  if (Array.isArray(out.points)) out.points = out.points.map(p => translate(p, dx, dy));
  return out as T;
}

/** Rebase the filtered room before projection, so the frame fits this room, not the house. */
export function roomCanvasBounds(config: FloorplanCardConfig, areaId?: string) {
  if (!areaId) return undefined;
  const floors = getFloors(config);
  const area = floors.flatMap(f => f.areas).find(a => a.id === areaId);
  if (!area?.points.length) return undefined;
  const points = [...area.points, ...floors.flatMap(f => [...f.items, ...f.furniture.flatMap(furnitureFootprint)])];
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(1, Math.max(...xs) - x), height: Math.max(1, Math.max(...ys) - y) };
}
export function roomCanvas(config: FloorplanCardConfig, areaId?: string): FloorplanCardConfig {
  const bounds = roomCanvasBounds(config, areaId);
  if (!bounds) return config;
  const { x, y, width, height } = bounds;
  const floors = getFloors(config);
  return { ...config, width, height,
    floors: floors.map(f => {
      const out = { ...f };
      for (const key of ["walls", "openings", "items", "furniture", "texts", "trackers", "areas", "roofs", "panels"] as const) {
        (out as unknown as Record<string, unknown>)[key] = (f[key] ?? []).map(e => translate(e, -x, -y));
      }
      return out;
    }),
  };
}
