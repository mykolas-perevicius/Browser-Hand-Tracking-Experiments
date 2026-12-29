"""Run against the local server. Save screenshots and a decoded timelapse."""

import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

url, output = sys.argv[1:]
out = Path(output)
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    phone = {"width": 402, "height": 874}
    desktop = {"width": 1280, "height": 820}
    page = browser.new_page(viewport=phone, device_scale_factor=2, has_touch=True)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(e))
    page.context.on("request", lambda r: requests.append(r.url))
    page.add_init_script(
        'navigator.mediaDevices.getUserMedia=()=>{throw Error("unexpected camera")}'
    )
    page.goto(url)
    find = page.locator

    def shots(name):
        for device, viewport in [("desktop", desktop), ("phone", phone)]:
            page.set_viewport_size(viewport)
            page.mouse.move(0, 0)
            assert page.evaluate(
                "document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight"
            )
            page.screenshot(path=out / (device + "-" + name + ".png"))

    def population(n):
        expect(find("#population")).to_have_text(str(n))

    def rle():
        page.click("#rle")
        value = page.input_value("textarea")
        page.keyboard.press("Escape")
        return value

    page.wait_for_timeout(1400)
    shots("world")
    page.click("#toggle")
    page.click("#clear")
    population(0)
    box = find("canvas").bounding_box()
    x, y = box["x"] + 140, box["y"] + 140
    page.touchscreen.tap(x, y)
    population(1)
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 130, y + 100, steps=10)
    page.mouse.up()
    page.wait_for_timeout(100)
    assert int(page.inner_text("#population")) > 20
    page.keyboard.press("Control+z")
    population(1)
    page.click("#undo")
    population(0)

    def viewport():
        page.click("#share")
        expect(find("dialog")).to_be_visible()
        value = page.input_value("textarea")
        page.keyboard.press("Escape")
        return page.evaluate(
            "async link=>(await (await import('./world.mjs')).unpack(new URL(link).hash)).v",
            value,
        )

    initial = viewport()
    page.mouse.move(x + 130, y + 100)
    # Shift drag, pan mode and two-finger zoom must never add cells.
    page.keyboard.down("Shift")
    page.mouse.down()
    page.mouse.move(x, y)
    page.mouse.up()
    page.keyboard.up("Shift")
    after_shift = viewport()
    assert initial != after_shift
    page.click("#pan")
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x - 70, y)
    page.mouse.up()
    assert after_shift != viewport()
    page.click("#paint")
    page.mouse.move(x, y)
    page.mouse.wheel(0, -180)
    expect(find("#fit")).not_to_have_text("8×")
    span = int(find("canvas").get_attribute("width"))
    client = page.context.new_cdp_session(page)
    for kind, r in [("touchStart", 40), ("touchMove", 69), ("touchEnd", 0)]:
        points = [{"x": x + i * r, "y": y, "id": i + 1} for i in (-1, 1)] if r else []
        client.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
    page.wait_for_timeout(100)
    assert int(find("canvas").get_attribute("width")) < span
    population(0)
    for kind, offset in [
        ("touchStart", 0),
        ("touchMove", 70),
        ("touchMove", 110),
        ("touchEnd", None),
    ]:
        points = [] if offset is None else [{"x": x + offset, "y": y, "id": 1}]
        client.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
    page.wait_for_timeout(100)
    assert int(page.inner_text("#population")) >= 6
    page.click("#undo")
    population(0)
    page.touchscreen.tap(x, y)
    population(1)
    page.click("#clear")
    page.focus("canvas")
    for key in ["+", "Shift+ArrowRight", "Enter", "ArrowLeft", "Enter"]:
        page.keyboard.press(key)
    population(2)
    page.click("#clear")
    page.click("#fit")
    expect(find("canvas")).to_have_attribute("width", "512")
    for _ in range(3):
        page.click("#plus")
    for button, count in zip(find("#patterns button").all(), [5, 48, 7, 9, 36]):
        button.click()
        page.click("#rotate")
        page.click("#flip")
        box = find("canvas").bounding_box()
        page.touchscreen.tap(box["x"] + 120, box["y"] + 130)
        population(count)
        page.click("#undo")
        population(0)
    page.click("#cancel")
    page.click("#rle")
    page.fill("textarea", "x=3,y=3\n4o!")
    page.click("#load")
    expect(find("#error")).not_to_be_empty()
    page.fill("textarea", "x=3,y=3\nbob$2bo$3o!")
    page.click("#load")
    population(5)
    page.click("#step")
    expect(find("#generation")).to_have_text("1")
    page.press("#speed", "End")
    expect(find("output")).to_have_text("60 gen/s")
    page.click("#rle")
    before = page.input_value("textarea")
    with page.expect_download() as dl:
        page.click("#save")
    assert dl.value.path().read_text() == before
    page.keyboard.press("Escape")
    page.click("#share")
    expect(find("dialog")).to_be_visible()
    link = page.input_value("textarea")
    assert link.startswith(url + "#life1=")
    page.keyboard.press("Escape")
    page.click("#clear")
    page.goto(link)
    population(5)
    assert rle() == before
    page.reload()
    population(5)
    expect(find("#state")).to_have_text("Paused")
    assert rle() == before
    with page.expect_download(timeout=12000) as dl:
        page.click("#film")
    clip = out / dl.value.suggested_filename
    dl.value.save_as(clip)
    frames = subprocess.check_output(
        ["ffmpeg", "-loglevel", "error", "-i", str(clip), "-f", "framemd5", "-"]
    ).splitlines()
    hashes = {line.split(b",")[-1] for line in frames if not line.startswith(b"#")}
    assert len(hashes) > 10
    assert rle() == before
    page.goto(url)
    page.reload()
    page.wait_for_timeout(1200)
    page.click("#clear")
    page.click('[data-name="Pulsar"]')
    box = find("canvas").bounding_box()
    for u, v in [(0.25, 0.25), (0.75, 0.25), (0.5, 0.5), (0.25, 0.75), (0.75, 0.75)]:
        page.touchscreen.tap(box["x"] + box["width"] * u, box["y"] + box["height"] * v)
    population(240)
    page.click("#step")
    shots("patterns")
    page.click("#cancel")
    page.click("#share")
    expect(find("dialog")).to_be_visible()
    shots("share")
    assert not errors, errors
    assert all(r.startswith(url) for r in requests), requests
    print("Browser checks passed")
    browser.close()
