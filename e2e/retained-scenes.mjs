// Diagnostic companion to retention.sh for its local Chromium session only.
// Inspect attachments after sampling. Querying live objects forces GC.
import { execFileSync } from "node:child_process";
import { once } from "node:events";

function browser(...args) {
  return execFileSync("agent-browser", args, { encoding: "utf8" }).trim();
}
const url = new URL(browser("get", "cdp-url"));
if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost")
  throw Error("Local Chromium required");
const { tabs } = JSON.parse(browser("tab", "list", "--json")).data;
const { targetId } = tabs.find((tab) => tab.active);
const socket = new WebSocket(url);
let id = 0,
  sessionId;
async function call(method, params = {}) {
  socket.send(JSON.stringify({ id: ++id, sessionId, method, params }));
  for (;;) {
    const [message] = await once(socket, "message", {
      signal: AbortSignal.timeout(15000),
    });
    const reply = JSON.parse(message.data);
    if (reply.id !== id) continue;
    if (reply.error) throw Error(reply.error.message);
    return reply.result;
  }
}

// Query only this page's current JS realm. Other unconnected canvases
// include material sources and must not be counted as live Cesium scenes.
async function inspect(expression, functionDeclaration) {
  const objectGroup = "atlas-retention";
  try {
    const { result } = await call("Runtime.evaluate", {
      expression,
      objectGroup,
    });
    if (!result.objectId) throw Error("Missing prototype");
    const { objects } = await call("Runtime.queryObjects", {
      prototypeObjectId: result.objectId,
      objectGroup,
    });
    const value = await call("Runtime.callFunctionOn", {
      objectId: objects.objectId,
      functionDeclaration,
      returnByValue: true,
      objectGroup,
    });
    if (value.exceptionDetails) throw Error(value.exceptionDetails.text);
    return value.result.value;
  } finally {
    await call("Runtime.releaseObjectGroup", { objectGroup });
  }
}

try {
  await once(socket, "open", { signal: AbortSignal.timeout(5000) });
  ({ sessionId } = await call("Target.attachToTarget", {
    targetId,
    flatten: true,
  }));
  await call("HeapProfiler.collectGarbage");
  const counters = await call("Memory.getDOMCounters");
  const usage = await call("Runtime.getHeapUsage");
  const scene = await inspect(
    "Cesium.Scene.prototype",
    "function(){return this.map(o=>({destroyed:o.isDestroyed(),attached:o.canvas?.isConnected}))}",
  );
  const canvases = await inspect(
    "HTMLCanvasElement.prototype",
    "function(){return this.map(o=>({width:o.width,height:o.height,kind:o.parentElement?.className,attached:o.isConnected}))}",
  );
  process.stdout.write(
    JSON.stringify({ counters, usage, scene, canvases }, null, 2) + "\n",
  );
  if (scene.length !== 1 || scene[0].destroyed || !scene[0].attached)
    process.exitCode = 1;
} finally {
  socket.close();
}
