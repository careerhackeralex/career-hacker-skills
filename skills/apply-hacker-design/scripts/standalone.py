"""Bundle one of the local HTML templates with its styles, fonts and notices."""
from base64 import b64encode
from pathlib import Path
import sys

ASSETS = Path(__file__).resolve().parents[1] / "assets"
PAGES = ("slides", "report", "design", "market")
FONTS = ("Geist-Variable", "GeistMono-Variable", "PretendardVariable")
NOTICES = ("OFL-Geist.txt", "OFL-Pretendard.txt")


def bundle(page):
    if page not in PAGES:
        raise ValueError("Choose slides, report or design")
    html = (ASSETS / (page + ".html")).read_text(encoding="utf-8")
    css = (ASSETS / "fonts.css").read_text(encoding="utf-8")
    for name in FONTS:
        path = f"fonts/{name}.woff2"
        payload = b64encode((ASSETS / path).read_bytes()).decode("ascii")
        css = css.replace(path, "data:font/woff2;base64," + payload)
    notices = "\n\n".join((ASSETS / "fonts" / n).read_text(encoding="utf-8") for n in NOTICES)
    if "*/" in notices:
        raise ValueError("Unsupported font notice")
    css = "/* " + notices + " */\n" + css
    for name, source in (("fonts", css), ("tokens", (ASSETS / "tokens.css").read_text(encoding="utf-8"))):
        tag = f'<link rel="stylesheet" href="{name}.css">'
        if html.count(tag) != 1:
            raise ValueError(f"Missing or repeated {tag}")
        html = html.replace(tag, f'<style id="{name}">\n{source}\n</style>')
    return html.encode("utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: python3 standalone.py slides|report|design|market new.html")
    body = bundle(sys.argv[1])
    with Path(sys.argv[2]).open("xb") as output:
        output.write(body)
