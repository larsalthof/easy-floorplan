import { afterEach, expect, it, vi } from "vitest";
import { retrySourceRead } from "./source-retry";

afterEach(() => { vi.useRealTimers(); });

it("ignores late responses after the five-second deadline", async () => {
  vi.useFakeTimers();
  let resolveFirst!: (result: string) => void;
  const first = new Promise<string>(resolve => { resolveFirst = resolve; });
  const read = vi.fn().mockReturnValueOnce(first).mockResolvedValue("fresh");
  const result = retrySourceRead(read);
  await vi.advanceTimersByTimeAsync(5100);
  resolveFirst("stale");
  expect(read).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(400);
  expect(await result).toBe("fresh");
  expect(read).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

it("stops after three timed-out attempts", async () => {
  vi.useFakeTimers();
  const read = vi.fn(() => new Promise<never>(() => {}));
  const result = expect(retrySourceRead(read)).rejects.toThrow("timed out after 5 seconds");
  await vi.advanceTimersByTimeAsync(16500);
  await result;
  expect(read).toHaveBeenCalledTimes(3);
  expect(vi.getTimerCount()).toBe(0);
});
