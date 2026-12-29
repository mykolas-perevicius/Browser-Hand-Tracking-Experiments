"""Real-time ten-minute run. Sample the browser process tree, including GPU."""

import sys
import time

import psutil
from engines import ENGINE, PHONE, launch
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(**PHONE)
    errors = []
    page.on("pageerror", lambda e: errors.append(e))
    page.goto(sys.argv[1])
    page.click("#fit")
    page.press("#speed", "End")
    start = time.monotonic()
    samples = []
    previous = 0
    for index in range(21):
        time.sleep(max(0, start + index * 30 - time.monotonic()))
        # Fill and recycle the undo history while keeping playback active.
        for i in range(4):
            page.touchscreen.tap(100 + 15 * i, 200 + index * 6)
        processes = psutil.Process().children(recursive=True)
        rss = 0
        for proc in processes:
            try:
                rss += proc.memory_info().rss
            except psutil.NoSuchProcess:
                pass
        generation = int(page.inner_text("#generation"))
        samples.append(rss // 1048576)
        print(
            ENGINE,
            round(time.monotonic() - start),
            generation,
            samples[-1],
            "MiB RSS",
            flush=True,
        )
        assert not errors, errors
        if index:
            assert generation > previous
        previous = generation
    assert samples[-1] < samples[8] + 192, samples
    browser.close()
