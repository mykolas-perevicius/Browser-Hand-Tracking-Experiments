"""Measure a new full-world generation and draw on every animation frame."""

import shutil
import sys

from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(
        viewport={"width": 402, "height": 874}, device_scale_factor=2
    )
    page.goto(sys.argv[1])
    page.click("#toggle")
    page.click("#fit")
    client = page.context.new_cdp_session(page)
    for rate in (1, 4):
        client.send("Emulation.setCPUThrottlingRate", {"rate": rate})
        print(
            rate,
            page.evaluate("""async()=>{
          const {Life}=await import('./life.mjs'), {renderer}=await import('./renderer.mjs');
          const life=new Life(512,512), v={x:0,y:0,span:512};
          const draw=renderer(document.querySelector('canvas'));
          let seed=123;
          life.cells.forEach((_,i)=>life.cells[i]=(seed=seed*16807%2147483647)<751619276);
          const steps=[],render=[],frames=[];
          let last;
          for(let i=0;i<330;i++){
            await new Promise(requestAnimationFrame);
            const a=performance.now();
            life.step();
            const b=performance.now();
            draw(life.cells,v,true);
            const c=performance.now();
            if(i>=30){steps.push(b-a);render.push(c-b);frames.push(a-last)}
            last=a;
          }
          const stats=a=>{a.sort((x,y)=>x-y);return {median:a[150],p95:a[285]}};
          return {fps:300000/frames.reduce((a,b)=>a+b),step:stats(steps),draw:stats(render),frame:stats(frames)};
        }"""),
            flush=True,
        )
        page.press("#speed", "End")
        page.click("#toggle")
        print(
            "UI generations/s",
            page.evaluate("""async()=>{
          const label=document.querySelector('#generation');
          const initial=Number(label.textContent), start=performance.now();
          let now=start;
          while(now-start<5000){
            await new Promise(requestAnimationFrame);
            now=performance.now();
          }
          return (Number(label.textContent)-initial)*1000/(now-start);
        }"""),
            flush=True,
        )
        page.click("#toggle")
    browser.close()
