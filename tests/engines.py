"""Shared Playwright launch settings. Use bundled browsers unless overridden."""

import os

ENGINE = os.getenv("ENGINE", "chromium")
PHONE = {
    "viewport": {"width": 402, "height": 874},
    "device_scale_factor": 2,
    "has_touch": True,
}


def launch(p):
    options = {}
    if ENGINE == "chromium":
        options["args"] = ["--enable-unsafe-swiftshader"]
        if os.getenv("CHROMIUM_PATH"):
            options["executable_path"] = os.environ["CHROMIUM_PATH"]
    if ENGINE == "firefox":
        options["firefox_user_prefs"] = {
            "webgl.out-of-process": False,
            "webgl.force-enabled": True,
            "gfx.webrender.software": True,
        }
    return getattr(p, ENGINE).launch(**options)
