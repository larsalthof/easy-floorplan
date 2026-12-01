import type { AreaFloorplanCardConfig as FloorplanCardConfig } from "./area-types";
import { describe, it, expect } from "vitest";
import { sourceEditorSave, sourceEditorView, sourceEditorInsertion } from "./source-editor";
import { projectSourceForm } from "./area-editor-forms";

const base = { type: "custom:easy-floorplan-card", width: 500, height: 500, view: "3d",
  items: [{ id: "shared", entity: "light.shared", kind: "light", x: 50, y: 50 }],
  areas: [{ id: "room", points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }] }],
} as FloorplanCardConfig;
const raw = { type: "custom:easy-floorplan-card", source: { view: "hus", area_id: "room" },
 items: [{ id: "local", kind: "sensor", entity: "sensor.local", x: 40, y: 40 },
 { id: "hidden", kind: "sensor", entity: "sensor.hidden", x: 400, y: 400 }] } as FloorplanCardConfig;

describe("shared drawing in the normal editor", () => {
  it("roundtrips local data and preserves inherited settings as inherited", () => {
    const view = sourceEditorView(base, raw);
    expect(view.floors![0].items[0].locked).toBe(true);
    expect(view.floors![0].items[1].locked).not.toBe(true);
    const saved = sourceEditorSave(raw, base, view, view);
    expect(saved.items).toEqual(expect.arrayContaining(raw.items!));
    expect(saved.items).toHaveLength(2);
    expect(saved.width).toBeUndefined();
    expect(saved.view).toBeUndefined();
    expect(saved.floors).toBeUndefined();
  });
  it("saves added/moved/deleted local devices without source geometry or offscreen data loss", () => {
    const view = sourceEditorView(base, raw), edited = structuredClone(view);
    edited.floors![0].items = [{ id: "new", entity: "light.new", kind: "light", x: 10, y: 20 }];
    edited.floors![0].areas = [];
    edited.view = "2d";
    const saved = sourceEditorSave(raw, base, view, edited);
    expect(saved.items?.map((i) => i.id)).toEqual(["hidden", "new"]);
    expect(saved.view).toBe("2d");
    const restored = sourceEditorView(base, saved);
    expect(restored.floors![0].areas).toHaveLength(1);
    expect(restored.floors![0].items.map((i) => i.id)).toEqual(["shared", "new"]);
  });
  it("builds optional project source parameters and can turn the source off", () => {
    const form = projectSourceForm(raw);
    expect(form.toPatch({ ...form.data, sourceDashboard: "home", sourceCard: 1, sourceFloor: "floor_main" })).toEqual({
      source: { dashboard: "home", view: "hus", card_index: 1, floor_id: "floor_main" },
    });
    expect(form.toPatch({ ...form.data, useSource: false })).toEqual({ source: undefined });
    expect(projectSourceForm(base).fields.map((f) => f.name)).toEqual(["useSource"]);
  });
});

it("frames an offset room and saves local positions in source coordinates", () => {
  const shifted = structuredClone(base);
  shifted.areas![0].points.forEach(p => { p.x += 800; p.y += 600; });
  shifted.items = [];
  const local = { type: base.type, source: raw.source, items: [] } as unknown as FloorplanCardConfig;
  const view = sourceEditorView(shifted, local);
  expect([view.width, view.height]).toEqual([100, 100]);
  expect(view.floors![0].areas[0].points[0]).toEqual({ x: 0, y: 0 });
  const edited = structuredClone(view);
  edited.floors![0].items.push({ id: "new", kind: "light", entity: "light.new", ...sourceEditorInsertion(view) });
  const saved = sourceEditorSave(local, shifted, view, edited);
  expect(saved.items![0]).toMatchObject({ x: 850, y: 650 });
  expect(sourceEditorView(shifted, saved).floors![0].items[0]).toMatchObject({ x: 50, y: 50 });
  expect(shifted.areas![0].points[0]).toEqual({ x: 800, y: 600 });
});
it("inserts inside a concave room even when the canvas centre is outside", () => {
  const config = structuredClone(base);
  config.source = raw.source;
  config.width = config.height = 100;
  config.areas![0].points = [{x:0,y:0},{x:100,y:0},{x:100,y:20},{x:20,y:20},{x:20,y:100},{x:0,y:100}];
  const point = sourceEditorInsertion(config);
  expect(point.x <= 20 || point.y <= 20).toBe(true);
});

it("offers named floors and rooms from the source catalog", () => {
  const form = projectSourceForm(raw, base);
  const room = form.fields.find(f => f.name === "sourceArea")!;
  expect(room.selector).toMatchObject({ select: { options: [{ value: "", label: "All rooms" }, { value: "room", label: "room" }] } });
});

it("keeps a tolerated device editable across room-canvas rebasing", () => {
 const local=structuredClone(raw); local.areaOffset={device:20};
 local.items=[{id:"edge",kind:"light",entity:"light.edge",x:-10,y:50}];
 const view=sourceEditorView(base,local);
 expect(view.width).toBe(140);
 expect(view.floors![0].items.find(i=>i.id==="edge")).toMatchObject({x:10,y:70});
 const edited=structuredClone(view);
 edited.floors![0].items.find(i=>i.id==="edge")!.x=15;
 const saved=sourceEditorSave(local,base,view,edited);
 expect(saved.items![0]).toMatchObject({x:-5,y:50});
 expect(sourceEditorView(base,saved).floors![0].items.find(i=>i.id==="edge")).toBeDefined();
});

it("preserves explicit dimensions and saves edited dimensions without copying source geometry", () => {
 const local = {...raw, width:300, height:240};
 const view = sourceEditorView(base,local);
 expect([view.width,view.height]).toEqual([300,240]);
 const edited = structuredClone(view); edited.width = 400;
 const saved = sourceEditorSave(local,base,view,edited);
 expect([saved.width,saved.height]).toEqual([400,240]);
 expect(saved.areas).toBeUndefined();
 expect(saved.items).toHaveLength(local.items!.length);
 expect(saved.items).toEqual(expect.arrayContaining(local.items!));
 expect(sourceEditorView(base,saved).width).toBe(400);
});
