# Browser checks

Start the server in the main README. Use Python 3.12, curl and FFmpeg. Repeat with ENGINE set to webkit, firefox and chromium. On Linux Firefox uses Mesa software WebGL under Xvfb for camera inference. Run from the repository root.

```sh
export ENGINE=webkit
python3 -m pip install playwright==1.62.0 psutil==7.2.2
python3 -m playwright install --with-deps "$ENGINE"
python3 tests/browser.py http://localhost:8000/ /tmp/screens
python3 tests/browser.py file /tmp/screens/file
python3 tests/mobile.py http://localhost:8000/ /tmp/screens
python3 tests/listen.py http://localhost:8000/ /tmp/screens/listen
python3 tests/listen.py file /tmp/screens/file/listen
python3 tests/round5.py http://localhost:8000/ /tmp/screens/loops
python3 tests/round5.py file /tmp/screens/offline-loops
# Chromium only, with 4× CPU throttling
ENGINE=chromium python3 tests/full_loop.py http://localhost:8000/ /tmp/screens/full-loop
sh tests/poses.sh /tmp/poses
xvfb-run -a python3 tests/camera.py http://localhost:8000/ /tmp/poses /tmp/screens
python3 tests/performance.py http://localhost:8000/
python3 tests/soak.py http://localhost:8000/
```

All three engines use a 402 × 874 touch viewport at 2× scale and a desktop screenshot pass. The play suite runs over HTTP and on a standalone file with HTTP requests blocked. All three use Playwright taps, mouse and keyboard. Chromium additionally uses CDP touch sequences. WebKit and Firefox use dispatched touch pointer events for multi-touch and drag, which cannot verify OS-level gesture arbitration.

The mobile check simulates safe-area insets, visual viewport changes, visibility and the Web Share API. It verifies the handoff under user activation without sharing anything. The browser check exercises editing and exports. It saves desktop and phone screenshots, reloads a share link, checks RLE export and import, and decodes the downloaded video to verify that frames change.

The camera check crops examples from the [HaGRID gesture chart](https://github.com/hukenovs/hagrid/blob/1f2ff7b2a6e648ad50328e565428bb1130cced01/images/gestures.png) outside the repository. A moving canvas stream stands in for the webcam. The real MediaPipe model processes the pixels in a worker or the local page fallback. The test watches for false actions during a fist, grip, pointing finger, peace sign, blank frame and brief gestures. A sustained open palm must pause once, and a sustained thumb-to-index pinch must paint. The last check deliberately supplies a corrupt model, so an invalid checksum message is expected. These samples do not cover every hand, light level or camera angle.

## Listen and Daily

On a headless Linux desktop start PulseAudio with `pulseaudio --start --exit-idle-time=-1` if there is no running audio server. Firefox needs an output device for its Web Audio clock to advance. A virtual sink works.

The timing check simulates ten minutes of irregular scheduler calls per mood and a long stall. It checks absolute attack times, scale membership and stereo direction. With a full board each step can trigger two new voices lasting 2.85 steps each. At most six notes sound together. Each voice mixes several sine waves.

The browser test also records real oscillator start times, checks that opening a link stays silent, mutes the graph, hides the tab and plays both sequences. It decodes all four 30-second downloads and checks sample count, sample rate, stereo separation, peak level and non-silent intervals. These measurements cannot judge musical taste or speaker quality.

For each UTC date from today through 60 days ahead, a solver independently finds five moves in the initial cells and verifies the score with the Life engine. The board contains 38 blocks and 11 blinkers. Extending a blinker to a line of four produces six cells after one generation. The 6-cell spacing prevents adjacent groups from interfering. Five isolated extensions give 185 + 5 × 3 = 200. The browser test also enters today's solution by touch and verifies the shareable text and Undo.

## Interactive recordings

The loop test observes actual Web Audio oscillator start calls. It compares their frequencies and times relative to the first live downbeat with the offline render, allowing one 44.1 kHz sample of timing error. The take includes a drawing edit. It checks the PCM samples and decoded GIF duration and frame count, hidden-tab cancellation, unavailable audio rendering, placement, bad RLE, locked beats, both previous share formats and touch input.

The full-loop test records 20 seconds with a 512 × 512 world at Fit and two locks, a repeatable initial 35% fill, a 60 generations/s setting and sound on. It samples 15 seconds of animation callbacks in throttled Chromium, then checks 200 GIF frames and the matching WAV length. This measures the recorder in use, separate from the simulation-only benchmark below.

## Measuring the 512 × 512 world

The benchmark starts at 35% live cells with a repeatable seed, advances and draws the entire board every animation frame, warms up for 30 frames and times 300 more. The median and 95th percentile are milliseconds. The separate UI run measures the generation counter for five seconds with the speed slider at 60. Run with other heavy workloads stopped.

On this Linux Chromium runner, the earlier 512 × 512 trial with the original rule loop and one rectangle per live cell took a median 2.9 ms for rules and 20.4 ms for drawing. At 4× CPU throttling it took 11.3 ms and 86.6 ms respectively. That trial used a 35% random fill over 40 frames without trails. The new renderer writes one pixel per cell including fading trails. The rules reuse typed arrays and slide a three-column window across each row.

The round 2 isolated run used headless Chromium on Linux with a 402 × 874 viewport at 2× device scale.

| CPU | Full-board fps | Median step | Median draw | Median / p95 frame | UI generations/s |
|---|---:|---:|---:|---:|---:|
| Normal | 59.8 | 0.9 ms | 0.7 ms | 16.7 / 17.0 ms | 59.9 |
| 4× throttle | 60.0 | 3.9 ms | 3.3 ms | 16.7 / 18.4 ms | 58.4 |

CPU throttling approximates a slower processor. It cannot reproduce a particular phone’s GPU, thermal limits or browser. Results vary under load. A run overlapping other test work at 4× measured 58.8 fps and 54.4 UI generations/s. No physical phone was available.

## Mobile browser checks

The Actions matrix checks the generated page, unit tests, HTTP and file play, mobile controls, generated camera feed and performance on each push. Manual workflow runs also include the full ten-minute memory test.

The memory check uses the full board at the maximum speed with four touch edits every 30 seconds. After four minutes the 32-entry undo history is full. The test reports the sum of resident memory for the Playwright process tree, which includes shared pages and browser overhead. It flags a stall, a page exception or growth over 192 MiB after warm-up. This is a coarse regression check. The Linux run below used concurrent browsers without camera capture.

| Engine | Start | 4 min | 10 min |
|---|---:|---:|---:|
| WebKit | 539 MiB | 592 MiB | 606 MiB |
| Firefox | 747 MiB | 740 MiB | 754 MiB |
| Chromium | 690 MiB | 712 MiB | 715 MiB |

Switching to a simulated hidden tab stopped canvas draws and released the camera track. An actual iPhone is still needed to assess memory pressure, battery use, thermal throttling, Safari toolbar changes, gestures near the screen edges, the keyboard and native sharing.
