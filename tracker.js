const runtime = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0";
const url =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const checksum =
  "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1";

async function load() {
  const { FilesetResolver, HandLandmarker } = await import(
    runtime + "/vision_bundle.mjs"
  );
  const response = await fetch(url);
  if (!response.ok) throw Error("Model download failed");
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (
    Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("") !==
    checksum
  )
    throw Error("Invalid model checksum");

  const files = await FilesetResolver.forVisionTasks(runtime + "/wasm");
  const tracker = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: new Uint8Array(bytes) },
    runningMode: "VIDEO",
    numHands: 1,
  });
  self.onmessage = ({ data: frame }) => {
    try {
      const result = tracker.detectForVideo(frame, performance.now());
      postMessage(result.landmarks[0]?.[8] ?? null);
    } finally {
      frame.close();
    }
  };
  postMessage("ready");
}
load().catch((error) => {
  console.error(error);
  postMessage("failed");
});
