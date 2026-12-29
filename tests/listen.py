"""Drive the actual audio graph, export PCM and play a daily solution."""

import array
import sys
import wave
from pathlib import Path

from engines import ENGINE, PHONE, launch
from playwright.sync_api import expect, sync_playwright

url, output = sys.argv[1:]
out = Path(output)
out.mkdir(exist_ok=True, parents=True)


def verify_clip(path):
    with wave.open(str(path), "rb") as wav:
        assert (
            wav.getnchannels(),
            wav.getsampwidth(),
            wav.getframerate(),
            wav.getnframes(),
        ) == (2, 2, 44100, 1323000)
        data = array.array("h", wav.readframes(wav.getnframes()))
    if sys.byteorder != "little":
        data.byteswap()
    peak = max(abs(n) for n in data)
    assert 1000 < peak < 32767, peak
    assert data[::2] != data[1::2]
    for second in range(0, 30, 3):
        segment = data[second * 88200 : (second + 3) * 88200 : 11]
        assert max(map(abs, segment)) > 500
    print(path.name, peak, flush=True)


with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(**PHONE)
    if url == "file":
        standalone = out / "standalone.html"
        standalone.write_bytes(Path("index.html").read_bytes())
        url = standalone.resolve().as_uri()
        page.context.route("http*://**", lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("""(()=>{
      // Observe actual Web Audio calls without replacing the audio clock or synthesis.
      window.starts=[];
      window.contexts=[];
      window.AudioContext=class extends AudioContext{
        constructor(...args){super(...args);contexts.push(this)}
      };
      const start=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(t){
        if(this.context instanceof AudioContext)starts.push(t);
        return start.call(this,t);
      };
    })()""")
    page.goto(url)
    if url.startswith("http"):
        print(
            ENGINE,
            page.evaluate("""async()=>{
          const v=await import('./tests/verify.mjs');
          return [v.timing(),v.phrasesRepeat(),v.dates()];
        }"""),
            flush=True,
        )
    assert page.evaluate("contexts.length") == 0
    page.tap("#listen")
    page.wait_for_function(
        'starts.length>14 && document.querySelector(".spark")', timeout=15000
    )
    assert page.evaluate("document.documentElement.scrollHeight<=874")
    assert page.evaluate('contexts.length===1 && contexts[0].state==="running"')
    page.screenshot(path=out / "listen.png")
    times = sorted(set(page.evaluate("starts")))
    assert len(times) >= 3
    for t in times:
        beat = (t - times[0]) / 0.375
        assert abs(beat - round(beat)) < 1e-5
    page.click("#sound")
    page.wait_for_function('contexts[0].state==="suspended"')
    page.click("#sound")
    page.wait_for_function('contexts[0].state==="running"')
    page.press("#volume", "Home")
    assert page.input_value("#volume") == "0"
    page.press("#volume", "End")
    for i, name in enumerate(("Dawn", "Drift", "Grove", "Velvet")):
        page.get_by_role("button", name=name, exact=True).click()
        page.locator("#songs button").nth(i % 2).click()
        with page.expect_download(timeout=45000) as dl:
            page.click("#wav")
        clip = out / dl.value.suggested_filename
        assert clip.name == "life-" + name.lower() + ".wav"
        dl.value.save_as(clip)
        verify_clip(clip)
    page.evaluate("""()=>{
       Object.defineProperty(document,'hidden',{value:true,configurable:true});
       document.dispatchEvent(new Event('visibilitychange'));
    }""")
    page.wait_for_function('contexts[0].state==="suspended"')
    assert page.locator("#sweep").is_hidden()
    count = page.evaluate("starts.length")
    page.wait_for_timeout(500)
    assert page.evaluate("starts.length") == count
    page.evaluate(
        """()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}"""
    )
    page.click("#share")
    expect(page.locator("dialog")).to_be_visible()
    link = page.input_value("textarea")
    page.keyboard.press("Escape")
    page.goto(link if url.startswith("http") else url + link)
    page.reload()
    expect(page.locator("#moods [aria-pressed=true]")).to_have_text("Velvet")
    assert page.evaluate("contexts.length") == 0
    page.click("#daily")
    expect(page.locator("#population")).to_have_text("185")
    page.screenshot(path=out / "daily.png")
    page.click("#check")
    expect(page.locator("#progress")).to_contain_text("Try again")
    page.click("#retry")
    if url.startswith("http"):
        points = page.evaluate("""async()=>{
          const {puzzle}=await import('./daily.mjs'),{solution}=await import('./tests/verify.mjs');
          const day=puzzle(document.querySelector('#date').textContent.slice(0,10));
          return solution(day).map(i=>[(i%512-day.v.x+.5)/42,(Math.floor(i/512)-day.v.y+.5)/42]);
        }""")
        box = page.locator("canvas").bounding_box()
        for x, y in points:
            page.touchscreen.tap(
                box["x"] + box["width"] * x, box["y"] + box["height"] * y
            )
        page.touchscreen.tap(box["x"] + 2, box["y"] + 2)
        expect(page.locator("#population")).to_have_text("190")
        page.click("#check")
        expect(page.locator("#progress")).to_contain_text("Solved")
        page.click("#result")
        assert "200/200" in page.input_value("textarea")
        page.keyboard.press("Escape")
        page.click("#undo")
        expect(page.locator("#population")).to_have_text("190")
    page.click("#library")
    expect(page.locator("#population")).to_have_text("52")
    assert not errors, errors
    print(ENGINE, "Listen and Daily checks passed", flush=True)
    browser.close()
