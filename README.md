# Conway’s Game of Life

Open `index.html` directly for offline play. It contains the game, styles and GIF encoder. For optional camera painting, keep the repository files together, run the first line from the repository folder and open the second in a browser.

```text
python3 -m http.server 8000
http://localhost:8000/
```

A symmetric ring of cells starts evolving immediately. Tap or drag to paint. Mint cells are alive and purple trails mark recent deaths. The world wraps around at 512 × 512 cells and starts at 8 generations per second. Pause for single-cell drawing or keep it running for a wider brush.

## Listen

Tap **Listen** to start the music. The line scans the visible board in 16 eighth notes. Higher cells play higher pitches and the sound moves from left to right. Zoom and pan to change what you hear. Pause Life to loop a drawing, or leave it running to hear new cells take priority. To paint by hand while listening, start the camera first.

| Mood | Scale or chord tones | Tempo | Instrument |
| --- | --- | ---: | --- |
| Dawn | D major pentatonic | 80 BPM | Glass bells |
| Drift | A minor pentatonic | 64 BPM | Soft strings |
| Grove | G Dorian | 108 BPM | Marimba |
| Velvet | F major sixth | 92 BPM | Electric keys |

**Fireflies** and **Moonrise** replace the board with repeating phrases. Blocks play the bass and blinkers play the melody. Use Undo to get your drawing back. Mute silences playback and switching away stops the audio. Shared boards remember the mood and open silently.

**Save 30s WAV** renders a new sweep from the left edge, using the current view, mood, volume and simulation speed. A paused board stays still. The export runs on a copy, so edits while it renders do not affect the file. Web Audio synthesizes every note locally. No samples, microphone or recording service are used.

## Compose

Tap **Compose**, tap a row, then tap any of the 16 beats. The pads show the living cells in that row across the current view. Turning a beat on places a cell in its center. Turning it off clears that strip in the selected row. Editing a beat locks the row automatically. **Lock row** also freezes an existing line of cells. Select more rows to layer rhythms, or choose **Unlock all** to let the whole board evolve.

Locked rows still count as neighbors. Their cells are protected from the simulation, and you can still edit them by hand. Drag to paint the melody. Gold bands mark locks and purple marks the selected row. A locked note gets first choice on its beat. The second voice favors the changing rows when there is room in the chord.

## Record a loop

Choose **Listen → Record a loop** and start a 4, 8, 12, 16 or 20 second take. You can paint, pan, zoom, step or change simulation speed while it plays. Stop early or let the timer finish. Keep this tab visible. Switching away cancels the recording.

The two save links give you a stereo WAV and a separate silent looping GIF. The GIF samples the visible cells and sweep at 10 frames per second. The WAV replays the actual note events scheduled during that take, including live edits. With no live notes the track is silent. The browser checks for audio rendering and download support and tries a tiny animated GIF first. Camera frames and microphone audio are never recorded.

## Daily

Everyone gets the same board for the current UTC date. Tap up to five empty cells to reach 200 live cells in one generation. Tap a choice again to remove it. **Run one step** scores your attempt. Undo returns to your choices and Reset starts the puzzle over. Share result copies a text score or opens your device’s share sheet. Return to Patterns to recover the board you were playing before the challenge.

## Explore and share

- Pinch or scroll over the board to zoom. Drag in Pan mode, Shift-drag, middle-drag or move two fingers together to pan. Tap the zoom number to see the whole world.
- Swipe the pattern strip or open **All 32 patterns**. Picking one pauses Life. Move the amber preview, rotate or flip it, then tap or drag and release to place copies. Choose Done to return to painting.
- Undo restores the board and view before a stroke, placement, single step, clear or import. The last 32 edits are kept in memory. Undo pauses playback.
- RLE copies or saves the full board as standard Life text. Paste a B3/S23 pattern up to 512 × 512 cells and choose Import to center it on a fresh board. Invalid input leaves the previous board intact. RLE stores cells only.
- Share makes a paused snapshot of live cells, view, mood, speed and locked rows. Older links open with no locks. The URL fragment contains compressed data, so there is no board upload. On supported devices tap Share again in the dialog to open the system share sheet, or copy the link. The recipient needs access to the same page. Offline, Share produces a portable code instead of exposing a local file path. Paste it in RLE and choose Import. A localhost link only works with a local copy. Dense boards can exceed messaging apps’ link limits, so RLE is also available.
- Timelapse saves about four seconds of the next 160 generations from the current view, even while paused. It runs a separate simulation and includes no video or audio from the camera. The page prefers MP4, then WebM, and saves an animated GIF if recording is unavailable. Switching away stops recording and the camera. Playback resumes when you return if the game was running.

Use Tab to focus the board. Arrow keys move the cursor, Shift + arrows pan, + and − zoom, Enter paints or stamps, and Space toggles playback. R rotates, F flips and Escape returns to Paint. Use Ctrl or Command + Z to undo. All buttons and the speed slider are keyboard accessible.

The library stores standard RLE in `patterns.mjs`. Shapes and discovery credits were checked against the [Life Lexicon in Golly](https://github.com/AlephAlpha/golly/tree/562bb91acb6cc1f80a8f7badbf42175b891f25d6/Help/Lexicon). Entries omit dates and credits where that reference did not clearly document them.

## Optional camera

On localhost or HTTPS, choose **Paint with camera**. Pinch the thumb and index finger together with another finger extended to draw. Release to stop drawing. Hold a spread palm for about two thirds of a second to pause. Press Play to resume. The preview is mirrored. Stop camera releases the stream. All controls work without permission or connectivity to the model host.

Only camera mode downloads MediaPipe Tasks Vision 0.10.35 (JavaScript and WebAssembly from jsDelivr) and Google’s Hand Landmarker float16 model v1. The browser checks the model’s SHA-256 before loading it and processes one frame at a time. When WebGL is unavailable in the worker, the page runs detection locally. Frames and landmarks stay on the device. No audio is requested.

```text
hand_landmarker.task  fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1
```

## Editing the page

Edit `page.html`, `style.css` and the source modules. With Node 22 or later run `npm ci` then `npm run build`. Commit the generated `index.html` too. The camera worker uses `tracker.js` and `detector.mjs` from the server. The embedded gifenc license is included in the generated HTML.

## Checks

Run `node --test` with Node 20 or later for rules, patterns, navigation, history, gestures, RLE, music, sharing and daily solutions. See [browser checks](tests/README.md) for the generated camera feed, screenshots and frame timing.
