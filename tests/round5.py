"""Touch placement, composition, backwards compatibility and live recording."""

import array
import base64
import json
import re
import subprocess
import sys
import wave
import zlib
from pathlib import Path

from engines import PHONE, launch
from playwright.sync_api import expect, sync_playwright

url, dest = sys.argv[1:]
out = Path(dest)
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(**PHONE)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # Observe both real graphs. The first partial of a note shares its
    # start time with the rest of the instrument's oscillators.
    page.add_init_script("""(()=>{
      window.live=[]; window.rendered=[];
      const start=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(time){
        const dest=this.context instanceof OfflineAudioContext?rendered:live;
        dest.push([time,this.frequency.value]);
        return start.call(this,time);
      };
    })()""")
    if url == "file":
        path = out / "offline.html"
        path.write_bytes(Path("index.html").read_bytes())
        url = path.resolve().as_uri()
        page.context.route("http*://**", lambda route: route.abort())
    page.goto(url)
    find = page.locator

    def fits():
        assert page.evaluate(
            "document.documentElement.scrollWidth<=402 && document.documentElement.scrollHeight<=874"
        )

    def population(count):
        expect(find("#population")).to_have_text(str(count))

    page.tap("#toggle")
    page.tap("#clear")
    assert find("#patterns button").count() == 32
    page.select_option("#catalog", label="Copperhead")
    expect(find("#ghost rect")).to_have_count(30)
    expect(find("#hint")).to_contain_text("2016")
    fits()
    page.mouse.move(90, 180)
    ghost = find("#ghost rect").first
    first = ghost.get_attribute("x")
    page.mouse.move(190, 180)
    assert ghost.get_attribute("x") != first
    page.tap("#rotate")
    page.tap("#flip")
    page.screenshot(path=out / "preview.png")
    population(0)
    box = find("canvas").bounding_box()
    page.touchscreen.tap(box["x"] + 139, box["y"] + 129)
    population(30)
    page.tap("#cancel")
    page.tap("#rle")
    expect(find("textarea")).to_have_value(re.compile("^x = 512"))
    for bad in [
        "x=0,y=1\n!",
        "x=2,y=1\n3o!",
        "x=2,y=1\n2o!zz",
        "x=2,y=1\n2o",
        "x=2,y=1,rule=B36/S23\n2o!",
    ]:
        page.fill("textarea", bad)
        page.tap("#load")
        expect(find("#error")).not_to_be_empty()
        population(30)
    page.fill("textarea", "x = 3, y = 3\n3o!")
    page.tap("#load")
    population(3)
    # Initial movement of a finger before the second lands must not paint.
    page.evaluate("""()=>{
      const c=document.querySelector('canvas');
      const send=(type,pointerId,clientX)=>c.dispatchEvent(new PointerEvent(type,{pointerId,clientX,clientY:200,pointerType:'touch'}));
      send('pointerdown',5,120);send('pointermove',5,141);
      send('pointerdown',6,220);send('pointermove',6,210);
      send('pointerup',6,210);send('pointerup',5,141);
    }""")
    population(3)
    page.tap("#compose")
    page.wait_for_function("live.length>0")
    fits()
    page.tap("#clear")
    for k in [0, 4, 8, 12]:
        page.locator("#pads button").nth(k).tap()
    population(4)
    page.tap("#step")
    population(4)
    box = find("canvas").bounding_box()
    page.touchscreen.tap(box["x"] + 100, box["y"] + 54)
    page.locator("#pads button").nth(2).tap()
    expect(find("#row-label")).to_contain_text("2 locked")
    page.screenshot(path=out / "compose.png")
    page.press("#speed", "End")
    page.tap("#share")
    expect(find("dialog")).to_be_visible()
    link = page.input_value("textarea")
    page.keyboard.press("Escape")
    page.tap("#release")
    page.tap("#step")
    population(0)
    page.goto(url + link if link.startswith("#") else link)
    page.reload()
    population(5)
    assert page.input_value("#speed") == "60"
    expect(find("#bands .locked")).to_have_count(2)
    page.tap("#step")
    population(5)
    page.tap("#listen")
    page.tap("#sound")
    page.tap("#loop")
    expect(find("#dialog-title")).to_have_text("Record a loop")
    expect(find("#challenge h3")).to_contain_text("200")
    page.select_option("#seconds", "4")
    page.evaluate("live.length=0")
    page.tap("#start-loop")
    page.wait_for_timeout(500)
    box = find("canvas").bounding_box()
    page.touchscreen.tap(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.5)
    expect(find("#files a")).to_have_count(2, timeout=30000)
    expect(find("#dialog-title")).to_contain_text("4 s")
    live, rendered = page.evaluate("[live,rendered]")
    assert len(live) == len(rendered) and len(live) >= 9, (live, rendered)
    for (t, f), (s, g) in zip(live, rendered):
        assert abs(t - live[0][0] - s) < 1 / 44100 and f == g, (t, s, f, g)
    print(len(live), "oscillator starts matched offline", flush=True)
    for ext in ["WAV", "GIF"]:
        with page.expect_download() as dl:
            page.get_by_text("Save " + ext, exact=True).click()
        dl.value.save_as(out / dl.value.suggested_filename)
    with wave.open(str(out / "life-loop.wav"), "rb") as w:
        assert (w.getnframes(), w.getnchannels(), w.getframerate()) == (
            176400,
            2,
            44100,
        )
        pcm = array.array("h", w.readframes(w.getnframes()))
        assert max(pcm) > 1000 and max(map(abs, pcm)) < 32767
    info = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_streams",
                "-of",
                "json",
                out / "life-loop.gif",
            ]
        )
    )["streams"][0]
    assert int(info["nb_frames"]) == 40 and abs(float(info["duration"]) - 4) < 0.02, (
        info
    )
    page.keyboard.press("Escape")
    # Hiding interrupts the take and must release all controls.
    page.tap("#loop")
    page.tap("#start-loop")
    page.wait_for_timeout(300)
    page.evaluate("""()=>{
      Object.defineProperty(document,"hidden",{value:true,configurable:true});
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    }""")
    expect(find("#loop")).to_have_text("Record a loop")
    expect(find("#compose")).to_be_enabled()
    page.evaluate(
        'Object.defineProperty(window,"OfflineAudioContext",{value:undefined})'
    )
    page.tap("#loop")
    expect(find("#notice")).to_contain_text("cannot")
    for mood in (b"", b"\x02"):
        data = b"\x00\xe0\x00\xe0\x00\x40" + b"\x01" + bytes(32767) + mood
        page.goto(
            url
            + "#life1="
            + base64.urlsafe_b64encode(zlib.compress(data)).decode().rstrip("=")
        )
        population(1)
        expect(find("#bands .locked")).to_have_count(0)
    assert not errors, errors
    print("Pattern, Compose and loop checks passed")
    browser.close()
