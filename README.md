# Conway’s Game of Life

From the repository folder, run the first line and open the second in a browser.

```text
python3 -m http.server 8000
http://localhost:8000/
```

Tap or drag to paint. Mint squares are alive. Purple trails show where cells recently died. The 60 × 60 board wraps at every edge and starts with scattered colonies at eight generations per second. Pause to draw, Step to advance once, or choose a pattern to replace the board. Clear and the patterns preserve the current play state.

## Optional camera

On localhost or HTTPS, choose **Paint with camera** and move your index fingertip. The preview is mirrored. Stop camera releases the stream. Mouse and touch work even if permission is refused or tracking cannot load.

Only camera mode downloads MediaPipe Tasks Vision 1.5.0 (JavaScript and WebAssembly from jsDelivr) and Google’s Hand Landmarker float16 model v1. A worker checks the model’s SHA-256 before loading it and processes one frame at a time. Frames and landmarks stay on the device. No audio is requested.

```text
hand_landmarker.task  fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1
```

## Checks

Run `node --test` with Node 20 or later for the Life rules. See [browser checks](tests/README.md) for the generated camera feed, screenshots and frame timing.
