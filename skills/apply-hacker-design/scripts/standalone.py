"""Bundle one of the local HTML templates with its styles, fonts and notices."""
from base64 import b64encode
from pathlib import Path
from html.parser import HTMLParser
import re
import sys

ASSETS = Path(__file__).resolve().parents[1] / "assets"
PAGES = ("slides", "report", "design", "market")
FONTS = ("Geist-Variable", "GeistMono-Variable", "PretendardVariable")
NOTICES = ("OFL-Geist.txt", "OFL-Pretendard.txt")


class Dependencies(HTMLParser):
    """Look for common static resource loads, not navigation or script behaviour."""
    css_url = re.compile(r"""url\(\s*['"]?([^)'"]*)""", re.I)

    @staticmethod
    def local(url):
        if not url.strip().lower().startswith(('data:', '#')):
            raise ValueError("Embed the resource before building: " + url[:100])

    def css(self, value):
        if re.search(r'@import\b', value, re.I):
            raise ValueError("Inline imported CSS before building")
        for url in self.css_url.findall(value):
            self.local(url)

    def handle_starttag(self, tag, attrs):
        if tag == 'style':
            self.in_style = True
        for key, value in attrs:
            if not value:
                continue
            if key == 'style':
                self.css(value)
            if key == 'srcset' or key == 'imagesrcset':
                raise ValueError("Use an embedded src instead of srcset")
            if (key in ('src', 'poster', 'background') or
                    (key == 'data' and tag == 'object') or
                    (key in ('href', 'xlink:href') and tag not in ('a', 'area'))):
                self.local(value)

    def handle_data(self, data):
        if getattr(self, 'in_style', False):
            self.css(data)

    def handle_endtag(self, tag):
        if tag == 'style':
            self.in_style = False


def check_offline(html):
    parser = Dependencies()
    parser.feed(html)
    parser.close()


MODELS = ("coffee", "truck", "rails", "left", "right", "profit", "tilt13",
          *(f"tilt{i}" for i in range(1, 12)))


def embed_scene(html):
    tag = '<link rel="stylesheet" href="ambient.css">'
    for filename in ("atmosphere.js", "palette.js"):
        script = f'<script src="{filename}"></script>'
        if script in html:
            source = (ASSETS / filename).read_text(encoding="utf-8")
            html = html.replace(script, f"<script>{source}</script>")
    for name in MODELS:
        src = f'src="{name}.webp"'
        if src in html:
            payload = b64encode((ASSETS / (name + ".webp")).read_bytes()).decode("ascii")
            html = html.replace(src, f'src="data:image/webp;base64,{payload}"')
    if tag not in html:
        return html
    css = (ASSETS / "ambient.css").read_text(encoding="utf-8")
    for name in ("orbit.webp", "silk.webp"):
        payload = b64encode((ASSETS / name).read_bytes()).decode("ascii")
        css = css.replace(name, "data:image/webp;base64," + payload)
    return html.replace(tag, f'<style id="ambient">{css}</style>')


def bundle(page):
    path = ASSETS / (page + ".html") if page in PAGES else Path(page)
    if path.suffix.lower() not in ('.html', '.htm') or not path.is_file():
        raise ValueError("Choose slides, report, design, market or an existing HTML file")
    html = embed_scene(path.read_text(encoding="utf-8"))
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
    check_offline(html)
    return html.encode("utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: python3 standalone.py slides|report|design|market|draft.html new.html")
    body = bundle(sys.argv[1])
    with Path(sys.argv[2]).open("xb") as output:
        output.write(body)
