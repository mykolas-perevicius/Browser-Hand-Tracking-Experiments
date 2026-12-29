"""Run against the local server. Save screenshots and a decoded timelapse."""

import base64
import subprocess
import sys
import zlib
from pathlib import Path

from engines import ENGINE, PHONE, launch
from playwright.sync_api import expect, sync_playwright

url, output = sys.argv[1:]
out = Path(output)
out.mkdir(parents=True, exist_ok=True)
offline = url == "file"
if offline:
    standalone = out / "standalone.html"
    standalone.write_bytes(Path("index.html").read_bytes())
    url = standalone.resolve().as_uri()

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(**PHONE)
    phone = PHONE["viewport"]
    desktop = {"width": 1280, "height": 820}
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(e))
    page.context.on("request", lambda r: requests.append(r.url))
    page.add_init_script(
        'navigator.mediaDevices.getUserMedia=()=>{throw Error("unexpected camera")}'
    )
    if offline:
        page.context.route("http*://**", lambda route: route.abort())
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

    if offline:
        expect(find("#camera")).to_be_hidden()
    page.wait_for_timeout(1400)
    assert int(page.inner_text("#generation")) > 0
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
        data = value.split("#life1=")[1]
        return zlib.decompress(base64.urlsafe_b64decode(data + "=" * (-len(data) % 4)))[
            :6
        ]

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
    page.wait_for_function("document.querySelector('canvas').width < 64")
    span = int(find("canvas").get_attribute("width"))
    client = page.context.new_cdp_session(page) if ENGINE == "chromium" else None

    def touch(kind, points):
        if client:
            client.send(
                "Input.dispatchTouchEvent", {"type": kind, "touchPoints": points}
            )
            return
        # Playwright exposes native tap but no portable multi-touch transport.
        page.evaluate(
            """([kind,points])=>{
          const canvas=document.querySelector('canvas');
          const active=window.activeTouches??=new Map();
          const type={touchStart:'pointerdown',touchMove:'pointermove',touchEnd:'pointerup'}[kind];
          if(!points.length)points=Array.from(active.values());
          for(const p of points){
            canvas.dispatchEvent(new PointerEvent(type,{pointerId:p.id+10,pointerType:'touch',
              clientX:p.x,clientY:p.y,bubbles:true,cancelable:true}));
            if(type==='pointerup')active.delete(p.id);else active.set(p.id,p);
          }
        }""",
            [kind, points],
        )

    for kind, r in [("touchStart", 40), ("touchMove", 69), ("touchEnd", 0)]:
        points = [{"x": x + i * r, "y": y, "id": i + 1} for i in (-1, 1)] if r else []
        touch(kind, points)
    page.wait_for_function(
        "span=>document.querySelector('canvas').width<span", arg=span
    )
    assert page.evaluate("visualViewport.scale===1 && window.scrollY===0")
    assert int(find("canvas").get_attribute("width")) < span
    population(0)
    for kind, offset in [
        ("touchStart", 0),
        ("touchMove", 70),
        ("touchMove", 110),
        ("touchEnd", None),
    ]:
        points = [] if offset is None else [{"x": x + offset, "y": y, "id": 1}]
        touch(kind, points)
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
    assert link.startswith(("" if offline else url) + "#life1=")
    page.keyboard.press("Escape")
    page.click("#clear")
    if offline:
        page.click("#rle")
        page.fill("textarea", link)
        page.click("#load")
        population(5)
        page.click("#clear")
        link = url + link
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
    assert all(r.startswith((url, "blob:")) for r in requests), requests
    print("Browser checks passed")
    browser.close()
