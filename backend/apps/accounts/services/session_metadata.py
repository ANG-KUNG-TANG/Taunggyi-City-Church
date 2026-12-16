"""Coarse, untrusted user-agent labels; never retain raw header or IP data."""


def classify_user_agent(value):
    ua = (value or "")[:1024].lower()
    if "edg/" in ua or "edgios/" in ua or "edga/" in ua or "edge/" in ua:
        browser = "Edge"
    elif "opr/" in ua or "opera" in ua:
        browser = "Opera"
    elif "firefox/" in ua or "fxios/" in ua:
        browser = "Firefox"
    elif "chrome/" in ua or "crios/" in ua:
        browser = "Chrome"
    elif "safari/" in ua and "version/" in ua:
        browser = "Safari"
    else:
        browser = ""
    if any(label in ua for label in ("iphone", "ipad", "ipod")):
        operating_system = "iOS"
    elif "android" in ua:
        operating_system = "Android"
    elif "cros" in ua:
        operating_system = "ChromeOS"
    elif "windows" in ua:
        operating_system = "Windows"
    elif "macintosh" in ua or "mac os x" in ua:
        operating_system = "macOS"
    elif "linux" in ua:
        operating_system = "Linux"
    else:
        operating_system = ""
    return browser, operating_system
