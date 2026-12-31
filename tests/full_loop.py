"""Measure the visible, evolving full-size board during a 20 s recording."""

import json
import subprocess
import sys
import wave
from pathlib import Path

from engines import PHONE, launch
from playwright.sync_api import expect, sync_playwright

url, out = sys.argv[1:]
out = Path(out)
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(**PHONE)
    page.goto(url)
    page.click("#toggle")
    link = page.evaluate("""async()=>{
       const {pack}=await import('./world.mjs');
       const cells=new Uint8Array(512*512);
       let seed=123;
       cells.forEach((_,i)=>cells[i]=(seed=seed*16807%2147483647)<751619276);
       return await pack(cells,{x:0,y:0,span:512},0,{speed:60,locked:new Set([440,461])});
    }""")
    page.goto(url + link)
    expect(page.locator("canvas")).to_have_attribute("width", "512")
    page.tap("#listen")
    page.tap("#loop")
    page.select_option("#seconds", "20")
    page.tap("#start-loop")
    page.wait_for_selector(".spark")
    client = page.context.new_cdp_session(page)
    client.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    page.click("#toggle")
    result = page.evaluate("""async()=>{
      const gen=()=>+document.querySelector('#generation').textContent;
      const start=performance.now(),g=gen(),times=[];
      let last=start;
      while(last-start<15000){
        await new Promise(requestAnimationFrame);
        const now=performance.now();times.push(now-last);last=now;
      }
      times.sort((a,b)=>a-b);
      return {fps:times.length*1000/(last-start),median:times[times.length>>1],p95:times[Math.floor(times.length*.95)],gens:(gen()-g)*1000/(last-start)};
    }""")
    print("4x CPU at Fit, recording with sound", result, flush=True)
    expect(page.locator("#files a")).to_have_count(2, timeout=60000)
    for kind in ["WAV", "GIF"]:
        with page.expect_download() as d:
            page.get_by_text("Save " + kind, exact=True).click()
        d.value.save_as(out / d.value.suggested_filename)
    with wave.open(str(out / "life-loop.wav"), "rb") as f:
        assert f.getnframes() == 20 * f.getframerate()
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
    assert int(info["nb_frames"]) == 200 and abs(float(info["duration"]) - 20) < 0.02
    browser.close()
