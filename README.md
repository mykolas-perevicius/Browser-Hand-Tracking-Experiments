# Conway’s Game of Life

Open `index.html` directly for offline play. It contains the game, styles and GIF encoder. For optional camera painting, keep the repository files together, run the first line from the repository folder and open the second in a browser.

```text
python3 -m http.server 8000
http://localhost:8000/
```

A symmetric ring of cells starts evolving immediately. Tap or drag to paint. Mint cells are alive and purple trails mark recent deaths. The world wraps around at 512 × 512 cells and starts at 8 generations per second. Pause for single-cell drawing or keep it running for a wider brush.

## Explore and share

- Pinch or scroll over the board to zoom. Drag in Pan mode, Shift-drag, middle-drag or move two fingers together to pan. Tap the zoom number to see the whole world.
- Select a pattern to pause, read its story and tap to place copies. Rotate or flip before placing. Choose Done to return to painting.
- Undo restores the board and view before a stroke, placement, single step, clear or import. The last 32 edits are kept in memory. Undo pauses playback.
- RLE copies or saves the full board as standard Life text. Paste a B3/S23 pattern up to 512 × 512 cells and choose Import to center it on a fresh board.
- Share makes a paused snapshot of live cells and the view. The URL fragment contains compressed data, so there is no board upload. On supported devices tap Share again in the dialog to open the system share sheet, or copy the link. The recipient needs access to the same page. Offline, Share produces a portable code instead of exposing a local file path. Paste it in RLE and choose Import. A localhost link only works with a local copy. Dense boards can exceed messaging apps’ link limits, so RLE is also available.
- Timelapse saves about four seconds of the next 160 generations from the current view, even while paused. It runs a separate simulation and includes no video or audio from the camera. The page prefers MP4, then WebM, and saves an animated GIF if recording is unavailable. Switching away stops recording and the camera. Playback resumes when you return if the game was running.

Use Tab to focus the board. Arrow keys move the cursor, Shift + arrows pan, + and − zoom, Enter paints or stamps, and Space toggles playback. R rotates, F flips and Escape returns to Paint. Use Ctrl or Command + Z to undo. All buttons and the speed slider are keyboard accessible.

## Optional camera

On localhost or HTTPS, choose **Paint with camera**. Pinch the thumb and index finger together with another finger extended to draw. Release to stop drawing. Hold a spread palm for about two thirds of a second to pause. Press Play to resume. The preview is mirrored. Stop camera releases the stream. All controls work without permission or connectivity to the model host.

Only camera mode downloads MediaPipe Tasks Vision 0.10.35 (JavaScript and WebAssembly from jsDelivr) and Google’s Hand Landmarker float16 model v1. The browser checks the model’s SHA-256 before loading it and processes one frame at a time. When WebGL is unavailable in the worker, the page runs detection locally. Frames and landmarks stay on the device. No audio is requested.

```text
hand_landmarker.task  fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1
```

## Editing the page

Edit `page.html`, `style.css` and the source modules. With Node 22 or later run `npm ci` then `npm run build`. Commit the generated `index.html` too. The camera worker uses `tracker.js` and `detector.mjs` from the server. The embedded gifenc license is included in the generated HTML.

## Checks

Run `node --test` with Node 20 or later for rules, patterns, navigation, history, gestures, RLE and sharing. See [browser checks](tests/README.md) for the generated camera feed, screenshots and frame timing.
