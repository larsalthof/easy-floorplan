/** HA WebSocket rejections can be plain objects or wrapped error responses. */
export function sourceError(reason: unknown): string {
  if (typeof reason === "string" && reason.trim()) return reason;
  if (reason && typeof reason === "object") {
    const outer = reason as Record<string, unknown>;
    const inner = outer.error && typeof outer.error === "object"
      ? outer.error as Record<string, unknown> : outer;
    const code = inner.code ?? outer.code;
    const message = inner.message ?? outer.message ?? outer.error;
    const details = [code, message].filter(value =>
      typeof value === "number" || (typeof value === "string" && value.trim())
    );
    if (details.length) return details.join(": ");
  }
  return "Unknown source error. Check the Home Assistant connection and retry.";
}
