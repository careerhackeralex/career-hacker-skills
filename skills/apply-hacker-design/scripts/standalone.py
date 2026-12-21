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


def compact_font(source, characters, index):
    """Keep fixed demonstration text and font notices. Never subset editable user input."""
    from io import BytesIO
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
    except ImportError as error:
        raise SystemExit("Compact builds require fonttools[woff]") from error
    font = TTFont(BytesIO(source), recalcTimestamp=False)
    required = set(font.getBestCmap()).intersection(map(ord, characters))
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.name_legacy = True
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=required)
    subsetter.subset(font)
    # Give each modified face a distinct family and PostScript name.
    family = "WorkshopSample" + str(index)
    for record in font["name"].names:
        if record.nameID in (1,3,4,6,16,18,20,21,25):
            record.string = family.encode(record.getEncoding())
    if "fvar" in font:
        for instance in font["fvar"].instances:
            instance.postscriptNameID = 0xffff
    if not required.issubset(font.getBestCmap()):
        raise ValueError("Missing a character from the slide text")
    output = BytesIO()
    font.save(output)
    return output.getvalue()


def bundle(page, *, compact=False):
    if compact and page != "slides":
        raise ValueError("Compact mode is only for the fixed slides example")
    path = ASSETS / (page + ".html") if page in PAGES else Path(page)
    if path.suffix.lower() not in ('.html', '.htm') or not path.is_file():
        raise ValueError("Choose slides, report, design, market or an existing HTML file")
    html = embed_scene(path.read_text(encoding="utf-8"))
    css = (ASSETS / "fonts.css").read_text(encoding="utf-8")
    if compact:
        from html import unescape
        # Include embedded scripts (runtime labels), styles and printable numeric formats.
        text = re.sub(r"data:image/[^;]+;base64,[A-Za-z0-9+/=]+", "", html)
        characters = set(unescape(text) + (ASSETS / "tokens.css").read_text(encoding="utf-8")
                         + css + "".join(map(chr, range(32, 127))))
    for index, name in enumerate(FONTS):
        path = f"fonts/{name}.woff2"
        source = (ASSETS / path).read_bytes()
        if compact:
            source = compact_font(source, characters, index)
        payload = b64encode(source).decode("ascii")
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
    compact = len(sys.argv) == 4 and sys.argv[3] == "--compact"
    if len(sys.argv) != 3 and not compact:
        raise SystemExit("Usage: python3 standalone.py slides|report|design|market|draft.html new.html [--compact]")
    body = bundle(sys.argv[1], compact=compact)
    with Path(sys.argv[2]).open("xb") as output:
        output.write(body)
