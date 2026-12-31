"""Exercise mobile handoffs without sending anything to a share target."""

import sys
from pathlib import Path

from engines import PHONE, launch
from playwright.sync_api import expect, sync_playwright

url, out = sys.argv[1:]
out = Path(out)
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(**PHONE)
    errors = []
    page.on("pageerror", lambda e: errors.append(e))
    page.add_init_script("""(()=>{
      window.shared=[];
      Object.defineProperties(navigator,{
        canShare:{value:()=>true},
        share:{value:async data=>{
          shared.push([data,navigator.userActivation?.isActive]);
          if(shared.length===1)throw new DOMException('Cancelled','AbortError');
        }}
      });
      let hidden=false;
      Object.defineProperty(document,'hidden',{get:()=>hidden});
      window.visibility=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))};
      window.framesDrawn=0;
      const draw=CanvasRenderingContext2D.prototype.putImageData;
      CanvasRenderingContext2D.prototype.putImageData=function(...args){
        framesDrawn++;return draw.apply(this,args);
      };
    })()""")
    page.goto(url)
    page.wait_for_function(
        'Number(document.querySelector("#generation").textContent)>2'
    )
    page.evaluate("visibility(true)")
    count = page.evaluate("framesDrawn")
    page.wait_for_timeout(850)
    assert page.evaluate("framesDrawn") == count
    page.evaluate("visibility(false)")
    page.wait_for_function("n=>framesDrawn>n", arg=count)
    page.click("#toggle")
    page.evaluate("visibility(true); visibility(false)")
    expect(page.locator("#state")).to_have_text("Paused")

    page.click("#share")
    page.tap("#native")
    link = page.input_value("textarea")
    assert page.evaluate("shared[0][0].url") == link
    assert page.evaluate("shared[0][1]") is not False
    expect(page.locator("#error")).to_be_empty()
    page.tap("#native")
    assert page.evaluate("shared.length") == 2
    page.keyboard.press("Escape")

    # Emulate a keyboard reducing only the visual viewport, with the page panned.
    page.click("#rle")
    page.focus("textarea")
    page.evaluate("""()=>{
        Object.defineProperties(visualViewport,{height:{value:325},offsetTop:{value:155}});
        visualViewport.dispatchEvent(new Event('resize'));
    }""")
    page.fill("textarea", "x=3,y=1\n3o!")
    for sel in ["textarea", "#load", "#save"]:
        box = page.locator(sel).bounding_box()
        assert box["y"] >= 155 and box["y"] + box["height"] <= 480, box
    page.screenshot(path=out / "keyboard.png")
    page.tap("#load")
    expect(page.locator("#population")).to_have_text("3")
    assert page.evaluate("""()=>getComputedStyle(document.documentElement).overscrollBehaviorY==='none'
        &&getComputedStyle(document.querySelector('canvas')).touchAction==='none'""")
    # Simulated cutouts on the same 402 × 874 viewport.
    page.add_style_tag(content=""":root{--safe-top:59px;--safe-bottom:34px}""")
    assert page.locator("header").bounding_box()["y"] >= 59
    box = page.locator("#message").bounding_box()
    assert box["y"] + box["height"] <= 840, box
    page.screenshot(path=out / "safe-area.png")
    assert not errors, errors
    browser.close()
    print("Mobile checks passed")
