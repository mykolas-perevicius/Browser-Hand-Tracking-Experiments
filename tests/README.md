# Browser checks

Start the server in the main README. Use Python with Playwright, Chromium, curl and FFmpeg. Run from the repository root.

```sh
python3 tests/browser.py http://localhost:8000/ /tmp/screens
sh tests/poses.sh /tmp/poses
python3 tests/camera.py http://localhost:8000/ /tmp/poses /tmp/screens
python3 tests/performance.py http://localhost:8000/
```

The first check uses headless Chromium, touch input, a mouse and keyboard. It saves desktop and phone screenshots, reloads a share link, checks RLE export and import, and decodes the downloaded video to verify that frames change.

The camera check crops examples from the [HaGRID gesture chart](https://github.com/hukenovs/hagrid/blob/1f2ff7b2a6e648ad50328e565428bb1130cced01/images/gestures.png) outside the repository. A moving canvas stream stands in for the webcam. The real MediaPipe worker processes the pixels. The test watches for false actions during a fist, grip, pointing finger, peace sign, blank frame and brief gestures. A sustained open palm must pause once, and a sustained thumb-to-index pinch must paint. The last check deliberately supplies a corrupt model, so an invalid checksum message is expected. These samples do not cover every hand, light level or camera angle.

## Measuring the 512 × 512 world

The benchmark starts at 35% live cells with a repeatable seed, advances and draws the entire board every animation frame, warms up for 30 frames and times 300 more. The median and 95th percentile are milliseconds. The separate UI run measures the generation counter for five seconds with the speed slider at 60. Run with other heavy workloads stopped.

On this Linux Chromium runner, the earlier 512 × 512 trial with the original rule loop and one rectangle per live cell took a median 2.9 ms for rules and 20.4 ms for drawing. At 4× CPU throttling it took 11.3 ms and 86.6 ms respectively. That trial used a 35% random fill over 40 frames without trails. The new renderer writes one pixel per cell including fading trails. The rules reuse typed arrays and slide a three-column window across each row.

The final isolated run used headless Chromium on Linux with a 402 × 874 viewport at 2× device scale.

| CPU | Full-board fps | Median step | Median draw | Median / p95 frame | UI generations/s |
|---|---:|---:|---:|---:|---:|
| Normal | 59.8 | 0.9 ms | 0.7 ms | 16.7 / 17.0 ms | 59.9 |
| 4× throttle | 60.0 | 3.9 ms | 3.3 ms | 16.7 / 18.4 ms | 58.4 |

CPU throttling approximates a slower processor. It cannot reproduce a particular phone’s GPU, thermal limits or browser. Results vary under load. A run overlapping other test work at 4× measured 58.8 fps and 54.4 UI generations/s. No physical phone was available.
