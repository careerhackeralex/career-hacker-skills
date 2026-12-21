"""Check public exercises and build deterministic project-local skill bundles."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import json
import sys
import runpy
from practice import practice, TOOLS, standalone_tool
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
NAMES = ("create-work-slides", "write-one-page-report", "edit-work-writing",
         "apply-hacker-design", "create-skill", "setup-chief-of-staff",
         "create-meeting-minutes", "customize-design-system")
HOSTS = {"codex": ".agents", "claude-code": ".claude"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    require(not path.is_symlink() and path.is_file(), str(path))
    return path.read_text(encoding="utf-8")


module = runpy.run_path(str(ROOT / "skills/apply-hacker-design/scripts/standalone.py"))


def files():
    skills = ROOT / "skills"
    require(not skills.is_symlink() and {s.name for s in skills.iterdir()} == set(NAMES),
            "Check the public skill directories")
    out = {}
    for name in NAMES:
        folder = skills / name
        design = name == "apply-hacker-design"
        expected = {"SKILL.md", "cases.md"}
        if name == "create-work-slides":
            expected.update(("visuals.md", "scripts"))
            scripts = folder / "scripts"
            require(not scripts.is_symlink() and {s.name for s in scripts.iterdir()} == {"check_slides.cjs"}, name)
            out[name + "/scripts/check_slides.cjs"] = read(scripts / "check_slides.cjs").encode()
            out[name + "/visuals.md"] = read(folder / "visuals.md").encode()
        if name == "write-one-page-report":
            expected.add("scripts")
            require(not (folder / "scripts").is_symlink(), name)
            out[name + "/scripts/bridge.py"] = read(folder / "scripts/bridge.py").encode()
        if name == "setup-chief-of-staff":
            expected.add("sources.md")
            out[name + "/sources.md"] = read(folder / "sources.md").encode()
        if design:
            expected.update(("assets", "scripts"))
        require(not folder.is_symlink() and {f.name for f in folder.iterdir()} == expected, name)
        if design:
            for path in ("assets/tokens.css", "assets/fonts.css", "scripts/standalone.py",
                         "assets/fonts/Geist-Variable.woff2", "assets/fonts/GeistMono-Variable.woff2",
                         "assets/fonts/PretendardVariable.woff2", "assets/fonts/OFL-Geist.txt",
                         "assets/fonts/OFL-Pretendard.txt", "assets/report.html", "assets/design.html",
                         "assets/slides.html", "assets/market.html", "assets/ambient.css",
                         "assets/orbit.webp", "assets/silk.webp", "assets/atmosphere.js", "assets/palette.js",
                         *(f"assets/{name}.webp" for name in module["MODELS"])):
                item = folder / path
                require(item.is_file() and not item.is_symlink(), path)
                require(not (folder / "assets/fonts").is_symlink() and
                        not (folder / path.split("/")[0]).is_symlink(), path)
                out[name + "/" + path] = item.read_bytes()
        skill = read(folder / "SKILL.md")
        cases = read(folder / "cases.md")
        require(skill.startswith(f"---\nname: {name}\ndescription: ") and "\n---\n" in skill, name)
        for section in ("Outcome", "Use when / Not for", "Done check", "Boundaries"):
            require(f"\n## {section}\n" in skill, name + " " + section)
        for section in ("Should trigger", "Should not trigger"):
            part = cases.split(f"## {section}\n", 1)[1].split("\n## ", 1)[0]
            require(len(set(re.findall(r"^- .+", part, re.M))) >= 3, section)
        for key in ("넣어 보세요", "예시 답안", "다시 해보기", "## A correct output contains"):
            require(key in cases, name + " " + key)
        out[name + "/SKILL.md"] = skill.encode()
        out[name + "/cases.md"] = cases.encode()
    return out


def bundle(host, data):
    buf = BytesIO()
    with ZipFile(buf, "w") as z:
        for path, body in sorted(data.items()):
            info = ZipInfo(f"{HOSTS[host]}/skills/{path}")
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, body)
    with ZipFile(buf) as z:
        require(len(z.namelist()) == len(data) and z.testzip() is None, host)
        for path, body in data.items():
            require(z.read(f"{HOSTS[host]}/skills/{path}") == body, path)
    return buf.getvalue()


def examples(data):
    intro = read(ROOT / "README.md")
    for name in NAMES:
        require(f"skills/{name}/cases.md" in intro, name)
    for title, skill in (("글 다듬기", "edit-work-writing"), ("디자인 시스템", "apply-hacker-design")):
        row = next(line for line in intro.splitlines() if line.startswith("| " + title + " |"))
        require(row.count("skills/" + skill + "/") == 2, title)
    for name in NAMES[:2]:
        prompt = data[name + "/cases.md"].decode().split("```text\n")[1].split("```")[0]
        require(prompt in intro and all(x in prompt for x in ("6,500건", "5,000건", "2,800만 원", "HTML")), name)
    for path in ROOT.rglob("*.md"):
        if ".git" in path.parts:
            continue
        for link in re.findall(r"\]\(([^)]+)\)", read(path)):
            if not link.startswith(("https://", "#")):
                target = (path.parent / link.split("#")[0]).resolve()
                require(ROOT in target.parents and target.is_file(), link)


if __name__ == "__main__":
    compact = len(sys.argv) == 3 and sys.argv[2] == "--compact"
    require((len(sys.argv) <= 2 or compact) and not any(x.startswith("-") for x in sys.argv[1:2]), "Usage: python3 scripts/check.py [NEW_FOLDER [--compact]]")
    data = files()
    examples(data)
    builds = {page + ".html": module["bundle"](page) for page in module["PAGES"]}
    shared = "\n".join(re.findall(r'<style id="(?:fonts|tokens)">(.*?)</style>', builds["design.html"].decode(), re.S))
    for key in TOOLS:
        builds[key + ".html"] = standalone_tool(key, shared)
    builds["start.html"] = practice(shared, module["embed_scene"])
    require(len(builds) == 8, "offline pages")
    workbook = builds["start.html"].decode()
    entries = json.loads(workbook.split('<script id="data" type="application/json">')[1].split('</script>')[0])
    require([item["file"] for item in entries] ==
            ["slides","report","market","writing","design","customize","builder","assistant","meeting"],
            "exercise order or contents changed")
    for item in entries:
        module["check_offline"](item["html"])
    for entry in entries[:2]:
        text = entry.get("customPrompt", "")
        require("{{DESIGN}}" in text and not any(word in text for word in ("라임색", "올리브색"))
                and "6,500건" in text and "HTML" in text, entry["file"] + " custom prompt")
    if compact:
        builds["slides-lite.html"] = module["bundle"]("slides", compact=True)
        require(len(builds["slides-lite.html"]) < len(builds["slides.html"]), "subset size")
    for link in re.findall(r"/releases/download/[^/]+/([a-z-]+[.]html)", read(ROOT / "README.md")):
        require(link in builds or (not compact and link == "slides-lite.html"), link)
    for name, content in builds.items():
        module["check_offline"](content.decode())
        require(content.count(b"data:font/woff2;base64,") == 3, name)
        require(b'<link rel="stylesheet"' not in content and b'<script src=' not in content, name)
        require(b"SIL OPEN FONT LICENSE" in content.upper(), name)
    pages = len(builds)
    for host in HOSTS:
        binary = bundle(host, data)
        require(bundle(host, data) == binary, host)
        builds[host + ".zip"] = binary
        print(host, sha256(binary).hexdigest())
    builds["SHA256SUMS"] = "".join(f"{sha256(body).hexdigest()}  {name}\n"
                                    for name, body in sorted(builds.items())).encode()
    if len(sys.argv) >= 2:
        dest = Path(sys.argv[1])
        dest.mkdir(exist_ok=False)
        for filename, body in builds.items():
            (dest / filename).write_bytes(body)
    print(f"Package OK · {len(NAMES)} skills, {len(entries)} exercises, {pages} HTML pages, {len(HOSTS)} reproducible ZIPs. Model output not evaluated.")
