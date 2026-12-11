/** Three.js requires WebGL 2. A WebGL 1 context would pass the old
 * probe, then fail asynchronously while mounting the canvas. Some privacy
 * settings throw during the probe itself. Both cases get the usable plan. */
export function canCreateWebGLContext(): boolean {
  try {
    if (typeof document === "undefined") return false;
    const context = document.createElement("canvas").getContext("webgl2");
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
