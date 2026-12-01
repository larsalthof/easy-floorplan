import type { FloorplanCardConfig } from "./types";

export interface FloorplanSource {
  /** Dashboard URL path; omitted for the default dashboard. */
  dashboard?: string;
  /** View path (or numeric index for a view with no path). */
  view: string;
  /** Zero-based floorplan card index within the view, including nested cards. */
  card_index?: number;
  floor_id?: string;
  /** Floorplan area id, not the Home Assistant area id. */
  area_id?: string;
}

export interface AreaFloorplanCardConfig extends FloorplanCardConfig {
  source?: FloorplanSource;
  areaOffset?: { device?: number; furniture?: number };
}
