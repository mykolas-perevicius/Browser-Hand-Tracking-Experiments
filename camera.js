export function setupCamera(paint) {
  const button = document.querySelector("#camera");
  const video = document.querySelector("video");
  const marker = document.querySelector("i");
  const message = document.querySelector("#message");
  const initial = message.textContent;
  const failure = "Tracking unavailable. Tap or drag to paint instead.";
  let session;

  function stop(reason = initial) {
    clearTimeout(session?.timer);
    session?.worker?.terminate();
    session?.stream?.getTracks().forEach((track) => track.stop());
    session = null;
    video.srcObject = null;
    marker.hidden = video.hidden = true;
    paint(null);
    button.querySelector("span").textContent = "Paint with camera";
    message.textContent = reason;
  }

  window.addEventListener("pagehide", () => stop());
  button.onclick = async () => {
    if (session) return stop();
    if (!navigator.mediaDevices?.getUserMedia)
      return stop(
        "Camera unavailable. Use HTTPS or localhost, or drag to paint.",
      );

    const current = (session = {});
    button.querySelector("span").textContent = "Stop camera";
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
      video.hidden = false;
      message.textContent = "Loading hand tracking…";
      current.timer = setTimeout(fail, 45000);
      await video.play();
      if (current !== session) return;
      const worker = (current.worker = new Worker("./tracker.js"));
      worker.onerror = fail;

      // Schedule only after the last inference returns. Never queue video.
      async function capture() {
        try {
          const frame = await createImageBitmap(video);
          if (current !== session) return frame.close();
          worker.postMessage(frame, [frame]);
        } catch {
          fail();
        }
      }
      worker.onmessage = ({ data }) => {
        if (current !== session) return;
        if (data === "failed") return fail();
        clearTimeout(current.timer);
        const point =
          data && data !== "ready" ? { x: 1 - data.x, y: data.y } : null;
        marker.hidden = !point;
        if (point) {
          marker.style.left = point.x * 100 + "%";
          marker.style.top = point.y * 100 + "%";
        }
        paint(point);
        message.textContent = point
          ? "Tracking your index finger · Video stays on this device"
          : "Show your hand to paint with your index finger.";
        current.timer = setTimeout(capture, 50);
      };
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
}
