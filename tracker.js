function fail(error) {
  if (error instanceof WebAssembly.RuntimeError) postMessage("use-page");
  else postMessage({ error: String(error) });
}

async function start() {
  // WebKit can offer OffscreenCanvas without WebGL in dedicated workers.
  const canvas =
    typeof OffscreenCanvas === "function" && new OffscreenCanvas(1, 1);
  if (!canvas || !canvas.getContext("webgl2")) return postMessage("use-page");
  const { load } = await import("./detector.mjs");
  const tracker = await load();
  self.onmessage = ({ data: frame }) => {
    try {
      const result = tracker.detectForVideo(frame, performance.now());
      postMessage(result.landmarks[0] ?? null);
    } catch (error) {
      fail(error);
    } finally {
      frame.close();
    }
  };
  postMessage("ready");
}
start().catch(fail);
