# Conway’s Game of Life

From the repository folder, run the first line and open the second in a browser.

```text
python3 -m http.server 8000
http://localhost:8000/
```

Tap or drag to paint. Mint cells are alive and purple trails mark recent deaths. The world wraps around at 512 × 512 cells and starts at 8 generations per second. Pause for single-cell drawing or keep it running for a wider brush.

## Explore and share

- Pinch or scroll over the board to zoom. Drag in Pan mode, Shift-drag, middle-drag or move two fingers together to pan. Tap the zoom number to see the whole world.
- Select a pattern to pause, read its story and tap to place copies. Rotate or flip before placing. Choose Done to return to painting.
- Undo restores the board and view before a stroke, placement, single step, clear or import. The last 32 edits are kept in memory. Undo pauses playback.
- RLE copies or saves the full board as standard Life text. Paste a B3/S23 pattern up to 512 × 512 cells and choose Import to center it on a fresh board.
- Share makes a paused snapshot of live cells and the view. The URL fragment contains compressed data, so there is no board upload. The recipient needs access to the same page. A localhost link only works with a local copy. Dense boards can exceed messaging apps’ link limits, so RLE is also available.
- Timelapse saves about four seconds of the next 160 generations from the current view, even while paused. It runs a separate simulation and includes no video or audio from the camera. The browser needs canvas recording and MediaRecorder with WebM or MP4 support.

Use Tab to focus the board. Arrow keys move the cursor, Shift + arrows pan, + and − zoom, Enter paints or stamps, and Space toggles playback. R rotates, F flips and Escape returns to Paint. Use Ctrl or Command + Z to undo. All buttons and the speed slider are keyboard accessible.

## Optional camera

On localhost or HTTPS, choose **Paint with camera**. Pinch the thumb and index finger together with another finger extended to draw. Release to stop drawing. Hold a spread palm for about two thirds of a second to pause. Press Play to resume. The preview is mirrored. Stop camera releases the stream. All controls work without permission or connectivity to the model host.

Only camera mode downloads MediaPipe Tasks Vision 1.5.0 (JavaScript and WebAssembly from jsDelivr) and Google’s Hand Landmarker float16 model v1. A worker checks the model’s SHA-256 before loading it and processes one frame at a time. Frames and landmarks stay on the device. No audio is requested.

```text
hand_landmarker.task  fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1
```

## Checks

Run `node --test` with Node 20 or later for rules, patterns, navigation, history, gestures, RLE and sharing. See [browser checks](tests/README.md) for the generated camera feed, screenshots and frame timing.
