import type { AreaFloorplanCardConfig as FloorplanCardConfig } from "./area-types";
import { getFloors } from "./types";
import type { FormSpec } from "./editor-forms";

/** Project source controls live beside the normal canvas and view controls. */
export function projectSourceForm(c: FloorplanCardConfig, catalog?: FloorplanCardConfig, required = false): FormSpec {
  const source = c.source;
  const floors = catalog ? getFloors(catalog) : [];
  const rooms = floors.filter(f => !source?.floor_id || f.id === source.floor_id)
    .flatMap(f => f.areas.map(a => ({ value: a.id, label: a.name || a.id })));
  const choice = (options: { value: string; label: string }[], all: string) => ({ select: {
    options: [{ value: "", label: all }, ...options], mode: "dropdown", custom_value: false,
  } });
  return {
    fields: [
      ...(!required ? [{ name: "useSource", label: "Use another floorplan card", selector: { boolean: {} } }] : []),
      ...(source ? [
        { name: "sourceDashboard", label: "Source dashboard path", helper: "Leave empty for the default dashboard.", selector: { text: {} } },
        { name: "sourceView", label: "Source view path", required: true, selector: { text: {} } },
        { name: "sourceCard", label: "Source card index", helper: "Only needed when the view has several floorplan cards. Starts at 0.", selector: { number: { min: 0, mode: "box" as const } } },
        { name: "sourceFloor", label: "Source floor", helper: "Choose a floor from the source plan.", selector: choice(floors.map(f => ({ value: f.id, label: f.name || f.id })), "All floors") },
        { name: "deviceOffset", label: "Device distance tolerance", helper: "Extra distance outside the room, in plan units (normally cm).", selector: { number: { min: 0, mode: "box" as const } } },
        { name: "furnitureOffset", label: "Furniture distance tolerance", helper: "Measured from the furniture footprint to the room.", selector: { number: { min: 0, mode: "box" as const } } },
        { name: "sourceArea", label: "Source room", helper: "Choose a room from the source plan.", selector: choice(rooms, "All rooms") },
      ] : []),
    ],
    data: { deviceOffset: c.areaOffset?.device ?? 0, furnitureOffset: c.areaOffset?.furniture ?? 0, useSource: !!source, sourceDashboard: source?.dashboard ?? "", sourceView: source?.view ?? "",
      sourceCard: source?.card_index, sourceFloor: source?.floor_id ?? "", sourceArea: source?.area_id ?? "" },
    toPatch: (data) => ({ ...((data.deviceOffset !== (c.areaOffset?.device ?? 0) || data.furnitureOffset !== (c.areaOffset?.furniture ?? 0)) ? { areaOffset: { device: Number(data.deviceOffset) || 0, furniture: Number(data.furnitureOffset) || 0 } } : {}), source: data.useSource ? {
      view: String(data.sourceView ?? ""),
      ...(data.sourceDashboard ? { dashboard: String(data.sourceDashboard) } : {}),
      ...(data.sourceCard != null && data.sourceCard !== "" ? { card_index: Number(data.sourceCard) } : {}),
      ...(data.sourceFloor ? { floor_id: String(data.sourceFloor) } : {}),
      ...(data.sourceArea && data.sourceFloor === (source?.floor_id ?? "") ? { area_id: String(data.sourceArea) } : {}),
    } : undefined }),
  };
}

