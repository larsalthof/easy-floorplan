import type { AreaFloorplanCardConfig as FloorplanCardConfig } from "./area-types";
import { expect, it } from "vitest";
import { roomCanvas } from "./room-canvas";

it("fits a far-away room without changing source data or relative positions", () => {
 const source = { type: "custom:easy-floorplan-card", width: 2200, height: 1300,
 areas: [{ id: "room", points: [{x:800,y:600},{x:1100,y:600},{x:1100,y:1000},{x:800,y:1000}] }],
 items: [{id:"badge", x:900,y:700}], walls: [{id:"wall",x1:800,y1:600,x2:1100,y2:600}],
 } as FloorplanCardConfig;
 const view = roomCanvas(source, "room");
 expect([view.width,view.height]).toEqual([300,400]);
 expect(view.floors![0].items[0]).toMatchObject({x:100,y:100});
 expect(view.floors![0].walls[0]).toMatchObject({x1:0,y1:0,x2:300,y2:0});
 expect(source.items![0].x).toBe(900);
 expect(roomCanvas(source)).toBe(source);
});
