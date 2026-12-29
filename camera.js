import { gestureGate, pose } from "./gestures.mjs";
export function setupCamera(paint, pause) {
  const button = document.querySelector("#camera");
  const video = document.querySelector("video");
  const marker = document.querySelector("i");
  const message = document.querySelector("#message");
  const initial = message.textContent;
  const guide = document.querySelector("#guide");
  const failure = "Tracking unavailable. Tap or drag to paint instead.";
  let session;

  function stop(reason = initial) {
    clearTimeout(session?.timer);
    session?.worker?.terminate();
    session?.detector?.close();
    session?.stream?.getTracks().forEach((track) => track.stop());
    session = null;
    video.srcObject = null;
    guide.hidden = marker.hidden = video.hidden = true;
    paint(null);
    button.querySelector("span").textContent = "Paint with camera";
    button.setAttribute("aria-pressed", "false");
    message.textContent = reason;
  }

  window.addEventListener("pagehide", () => stop());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && session)
      stop("Camera stopped while away. Tap to start again.");
  });
  if (location.protocol === "file:") {
    button.hidden = true;
    message.textContent = "Camera requires HTTPS or localhost.";
    return;
  }
  button.onclick = async () => {
    if (session) return stop();
    if (!navigator.mediaDevices?.getUserMedia)
      return stop(
        "Camera unavailable. Use HTTPS or localhost, or drag to paint.",
      );

    const current = (session = {});
    button.querySelector("span").textContent = "Stop camera";
    button.setAttribute("aria-pressed", "true");
    message.textContent = "Waiting for camera permission…";
    const fail = () => {
      if (current === session) stop(failure);
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 480, height: 360 },
        audio: false,
      });
      if (current !== session)
        return stream.getTracks().forEach((track) => track.stop());
      current.stream = stream;
      stream.getVideoTracks()[0].onended = () => {
        if (current === session)
          stop("Camera disconnected. Drag to keep painting.");
      };
      video.srcObject = stream;
      guide.hidden = video.hidden = false;
      const gate = gestureGate();
      message.textContent = "Loading hand tracking…";
      current.timer = setTimeout(fail, 45000);
      await video.play();
      if (current !== session) return;
      const worker = (current.worker = new Worker("./tracker.js"));
      worker.onerror = (e) => {
        console.error(e.message);
        fail();
      };

      // Schedule only after the last inference returns. Never queue video.
      let lastFrame = -1,
        captured = 0;
      async function capture() {
        // A stalled video must not turn a single pose into a held gesture.
        if (video.currentTime === lastFrame) {
          current.timer = setTimeout(capture, 50);
          return;
        }
        lastFrame = video.currentTime;
        captured = performance.now();
        try {
          if (current.detector) {
            const result = current.detector.detectForVideo(
              video,
              performance.now(),
            );
            update(result.landmarks[0] ?? null);
            return;
          }
          const frame = await createImageBitmap(video);
          if (current !== session) return frame.close();
          worker.postMessage(frame, [frame]);
        } catch {
          fail();
        }
      }
      worker.onmessage = async ({ data }) => {
        if (current !== session) return;
        if (data !== "use-page") return update(data);
        worker.terminate();
        try {
          const { load } = await import("./detector.mjs");
          const detector = await load(document.createElement("canvas"));
          if (current !== session) return detector.close();
          current.detector = detector;
          update("ready");
        } catch (error) {
          console.error(error);
          fail();
        }
      };
      function update(data) {
        if (current !== session) return;
        if (data?.error) {
          console.error(data.error);
          return fail();
        }

        clearTimeout(current.timer);
        const points = data === "ready" ? null : data;
        const name = pose(points, video.videoWidth / video.videoHeight);
        const action = gate(name, performance.now(), captured);
        marker.hidden = !points;
        let point = null;
        if (points) {
          const tip = points[8];
          point = { x: 1 - tip.x, y: tip.y };
          marker.style.left = point.x * 100 + "%";
          marker.style.top = point.y * 100 + "%";
        }
        marker.classList.toggle("painting", action === "paint");
        paint(action === "paint" ? point : null);
        if (action === "pause") pause();
        const status =
          action === "paint"
            ? "Painting"
            : action === "pause"
              ? "Paused"
              : name === "palm"
                ? "Palm detected"
                : name === "pinch"
                  ? "Pinch detected"
                  : points
                    ? "Hand in view"
                    : "Show your hand";
        if (message.textContent !== status) message.textContent = status;
        current.timer = setTimeout(capture, current.detector ? 85 : 50);
      }
    } catch (error) {
      if (current !== session) return;
      if (current.stream) return fail();
      const reasons = {
        NotAllowedError: "Camera permission denied.",
        NotFoundError: "No camera found.",
        NotReadableError: "Camera busy or unavailable.",
      };
      stop(
        (reasons[error.name] || "Camera unavailable.") +
          " Tap or drag to paint.",
      );
    }
  };
  return () => {
    if (session) stop();
  };
}
