# Browser checks

Use Python with Playwright, Chromium, curl and FFmpeg. Start the local server as described in the main README. Generate a moving video from the public [MediaPipe hand test image](https://storage.googleapis.com/mediapipe-assets/right_hands.jpg) and run the checks in a second terminal.

```sh
curl -fsSL https://storage.googleapis.com/mediapipe-assets/right_hands.jpg -o /tmp/hands.jpg
ffmpeg -loop 1 -i /tmp/hands.jpg -t 4 -vf 'crop=360:382:0:0,vflip,hflip,scale=320:340,pad=640:360:160:10:white,crop=480:360:80+70*sin(t*1.57):0,format=yuv420p' /tmp/motion.y4m
python3 tests/browser.py http://localhost:8000/ /tmp/motion.y4m /tmp/screens
```

The test uses Chromium’s fake camera and real model inference. It also simulates denied permission and missing hardware. It saves screenshots outside the repository. For a baseline, serve commit `e26045f` separately and run the same script with that server’s URL and an extra final argument `baseline`.

Each sample measures the elapsed time between consecutive requestAnimationFrame callbacks over five seconds at 402 × 874 CSS pixels and 2× device scale. The mean and 95th percentile are in milliseconds. This measures browser responsiveness, independent of the simulation speed and the worker’s prediction rate. It does not predict battery use or real phone performance.
