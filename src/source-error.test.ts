import { expect, it } from "vitest";
import { sourceError } from "./source-error";

it("shows HA rejection details without exposing the request payload", () => {
  const error = { code: "not_found", message: "Dashboard missing" };
  expect(sourceError(error)).toBe("not_found: Dashboard missing");
  expect(sourceError({ error, request: "private" })).toBe("not_found: Dashboard missing");
  expect(sourceError({ code: 403 })).toBe("403");
  expect(sourceError(new Error("Missing view"))).toBe("Missing view");
  expect(sourceError("Disconnected")).toBe("Disconnected");
  expect(sourceError({})).toContain("Unknown source error");
});
