"""Run with a local server and an absolute path to a Y4M hand video."""
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url, feed, output = sys.argv[1:4]
out = Path(output)
out.mkdir(exist_ok=True, parents=True)


def measure(label):
    result = page.evaluate("""async () => {
      const times = [];
      let last = performance.now(), start = last;
      while (last - start < 5000) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        times.push(now - last);
        last = now;
      }
      times.sort((a,b) => a-b);
      return {frames:times.length, mean:(last-start)/times.length,
              p95:times[Math.floor(times.length*.95)]};
    }""")
    print(label, result, flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'), args=[
        '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
        '--use-file-for-fake-video-capture=' + feed, '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':402,'height':874}, has_touch=True,
                            device_scale_factor=2)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(e))
    page.on('console', lambda m: print(m.text[:200], flush=True) if m.type=='error' else None)
    page.on('requestfailed',lambda r: print(r.failure, r.url[:120], flush=True))
    page.on('request', lambda r: requests.append((r.method, r.url)))
    page.add_init_script("""const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        window.calls = 0;
        navigator.mediaDevices.getUserMedia = options => { calls++; return gum(options); };""")
    page.goto(url)
    if 'baseline' in sys.argv:
        page.wait_for_function("typeof model !== 'undefined' && !!model && video.elt.readyState >= 2")
        page.wait_for_timeout(2500)
        measure('original camera')
        page.screenshot(path=out/'before.png')
        sys.exit()

    find = page.locator
    page.wait_for_timeout(1600)
    assert page.evaluate('document.documentElement.scrollWidth <= 402 && document.documentElement.scrollHeight <= 874')
    page.screenshot(path=out/'mobile.png')
    measure('no camera')
    assert page.evaluate('calls') == 0
    assert all(u.startswith(url) for _,u in requests)
    page.click('#toggle')
    expect(find('#state')).to_have_text('Paused')
    page.click('#clear')
    expect(find('#population')).to_have_text('0')
    box = find('canvas').bounding_box()
    x, y = box['x']+50, box['y']+50
    page.touchscreen.tap(x,y)
    assert int(find('#population').inner_text()) > 0
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+150,y+100)
    page.mouse.up()
    assert int(find('#population').inner_text()) > 20
    for pattern in find('#patterns button').all():
        pattern.click()
        assert int(find('#population').inner_text()) > 0
    page.click('#step')
    expect(find('#generation')).to_have_text('1')
    page.press('#speed','End')
    expect(find('output')).to_have_text('24 gen/s')
    page.press('#speed','Home')
    for _ in range(7):
        page.press('#speed','ArrowRight')
    page.reload()
    page.click('#clear')
    page.click('#camera')
    expect(find('i')).to_be_visible(timeout=50000)
    assert page.evaluate('calls') == 1
    page.evaluate('window.track = document.querySelector("video").srcObject.getVideoTracks()[0]')
    measure('camera')
    expect(find('i')).to_be_visible()
    assert int(find('#population').inner_text()) > 0
    page.screenshot(path=out/'camera.png')
    page.click('#camera')
    assert page.evaluate("track.readyState === 'ended'")
    assert all(method == 'GET' for method,_ in requests)
    for name, message in [('NotAllowedError','permission denied'),('NotFoundError','No camera')]:
        page.evaluate("name => navigator.mediaDevices.getUserMedia = async () => {throw new DOMException('',name)}",name)
        page.click('#camera')
        expect(find('#message')).to_contain_text(message)
        page.screenshot(path=out/(name+'.png'))
        page.click('#clear')
        page.touchscreen.tap(x,y)
        assert int(find('#population').inner_text()) > 0
    page.reload()
    page.context.route('**/hand_landmarker.task', lambda route: route.fulfill(
        body=b'corrupt', headers={'Access-Control-Allow-Origin':'*'}))
    with page.expect_console_message(lambda m: 'Invalid model checksum' in m.text):
        page.click('#camera')
    expect(find('#message')).to_contain_text('Tracking unavailable')
    assert page.evaluate("document.querySelector('video').srcObject === null")
    page.set_viewport_size({'width':1280,'height':820})
    page.reload()
    page.wait_for_timeout(1300)
    page.screenshot(path=out/'desktop.png')
    assert not errors, errors
    print('Browser checks passed')
    browser.close()
