"""Generate a controllable webcam stream from HaGRID gesture examples."""

import base64
import sys
from pathlib import Path

from engines import PHONE, launch
from playwright.sync_api import expect, sync_playwright

url, directory, output = sys.argv[1:]
out = Path(output)
out.mkdir(exist_ok=True, parents=True)
images = {
    p.stem: "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode()
    for p in Path(directory).glob("*.png")
    if p.stem != "chart"
}

with sync_playwright() as pw:
    expect.set_options(timeout=12000)
    browser = launch(pw)
    page = browser.new_page(**PHONE)
    requests, errors = [], []
    page.context.on("request", lambda r: requests.append((r.method, r.url)))
    page.on("pageerror", lambda e: errors.append(e))
    page.on(
        "console",
        lambda m: print(m.text[:160], flush=True) if m.type == "error" else None,
    )
    page.goto(url)
    page.on("requestfailed", lambda r: print(r.url[:100], r.failure))
    page.evaluate(
        """async sources=>{
      const c=document.createElement('canvas');c.width=480;c.height=360;
      const ctx=c.getContext('2d'),images={};
      for(const [name,src] of Object.entries(sources)){
        const image=new Image();image.src=src;await image.decode();images[name]=image;
      }
      window.pose='fist';
      window.drawPose=()=>{
        ctx.fillStyle='gray';ctx.fillRect(0,0,480,360);
        if(images[pose])ctx.drawImage(images[pose],25*Math.sin(performance.now()/350),0);
      };
      setInterval(drawPose,33);
      window.calls=0;
      MediaDevices.prototype.getUserMedia=async()=>{
        calls++;
        const stream=c.captureStream(30);
        window.track=stream.getVideoTracks()[0];
        return stream;
      };
    }""",
        images,
    )

    def pose(name):
        print(name, flush=True)
        page.evaluate("name=>window.pose=name", name)

    status = page.locator("#message")
    page.click("#clear")
    assert page.evaluate("calls") == 0
    page.evaluate("""()=>{
        window.actions=[];
        const message=document.querySelector('#message');
        // Switch away immediately after one detection, independent of test runner latency.
        new MutationObserver(()=>{
          actions.push(message.textContent);
          if(window.flash===message.textContent){
            window.flash=null;
            window.pose="blank";
            drawPose();
          }
        })
          .observe(message,{childList:true});
    }""")
    page.click("#camera")
    expect(page.locator("#guide")).to_be_visible()
    expect(status).to_have_text("Hand in view", timeout=50000)
    assert page.evaluate("calls") == 1
    for name in ["fist", "one", "peace", "blank", "grip"]:
        pose(name)
        expect(status).to_have_text(
            "Show your hand" if name == "blank" else "Hand in view"
        )
        page.wait_for_timeout(1100)
        expect(page.locator("#population")).to_have_text("0")
        expect(page.locator("#state")).to_have_text("Running")
    for name, candidate in [("ok", "Pinch detected"), ("palm", "Palm detected")]:
        page.evaluate("candidate=>window.flash=candidate", candidate)
        pose(name)
        page.wait_for_function("window.flash===null", timeout=12000)
        expect(status).to_have_text("Show your hand")
        expect(page.locator("#population")).to_have_text("0")
    expect(page.locator("#state")).to_have_text("Running")
    assert not set(page.evaluate("actions")).intersection({"Paused", "Painting"})
    pose("palm")
    expect(page.locator("#state")).to_have_text("Paused", timeout=14000)
    page.wait_for_timeout(1000)
    expect(page.locator("#population")).to_have_text("0")
    expect(page.locator("#state")).to_have_text("Paused")
    page.click("#toggle")
    page.wait_for_timeout(900)
    expect(page.locator("#state")).to_have_text("Running")
    page.click("#toggle")
    assert page.evaluate("actions.filter(x=>x==='Paused').length") == 1
    pose("ok")
    expect(status).to_have_text("Painting", timeout=14000)
    page.wait_for_function(
        'Number(document.querySelector("#population").textContent)>=3', timeout=12000
    )
    page.wait_for_timeout(900)
    page.screenshot(path=out / "phone-camera.png")
    page.set_viewport_size({"width": 1280, "height": 820})
    page.screenshot(path=out / "desktop-camera.png")
    pose("one")
    expect(status).to_have_text("Hand in view")
    count = page.inner_text("#population")
    page.wait_for_timeout(900)
    assert page.inner_text("#population") == count
    page.evaluate("""()=>{
        Object.defineProperty(document,'hidden',{value:true,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    expect(status).to_contain_text("Camera stopped")
    page.evaluate(
        """()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}"""
    )
    assert page.evaluate("track.readyState==='ended'")
    assert all(method in ("GET", "OPTIONS") for method, _ in requests), [
        (m, u[:120]) for m, u in requests if m != "GET"
    ]
    for name, message in [
        ("NotAllowedError", "permission denied"),
        ("NotFoundError", "No camera"),
    ]:
        page.evaluate(
            "name=>MediaDevices.prototype.getUserMedia=async()=>{throw new DOMException('',name)}",
            name,
        )
        page.click("#camera")
        expect(status).to_contain_text(message)
    page.evaluate("""()=>{MediaDevices.prototype.getUserMedia=async()=>{
      const c=document.createElement('canvas'),s=c.captureStream();
      c.getContext('2d').fillRect(0,0,1,1);return s;
    }}""")
    page.context.route(
        "**/hand_landmarker.task",
        lambda route: route.fulfill(
            body=b"corrupt", headers={"Access-Control-Allow-Origin": "*"}
        ),
    )
    with page.expect_console_message(lambda m: "Invalid model checksum" in m.text):
        page.click("#camera")
    expect(status).to_contain_text("Tracking unavailable")
    assert page.evaluate("document.querySelector('video').srcObject === null")
    assert not errors, errors
    print("Camera checks passed")
    browser.close()
