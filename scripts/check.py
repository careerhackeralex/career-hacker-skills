"""Check public exercises and build deterministic project-local skill bundles."""
from datetime import date
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
NAMES = ("create-work-slides", "write-one-page-report", "create-meeting-actions",
         "create-morning-plan", "write-quote-followup", "check-invoice-payments")
HOSTS = {"codex": ".agents", "claude-code": ".claude"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    require(not path.is_symlink() and path.is_file(), str(path))
    return path.read_text(encoding="utf-8")


def files():
    skills = ROOT / "skills"
    require(not skills.is_symlink() and {s.name for s in skills.iterdir()} == set(NAMES),
            "Check the six skill directories")
    out = {}
    for name in NAMES:
        folder = skills / name
        require(not folder.is_symlink() and {f.name for f in folder.iterdir()} == {"SKILL.md", "cases.md"}, name)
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
        require(len(z.namelist()) == 12 and z.testzip() is None, host)
        for path, body in data.items():
            require(z.read(f"{HOSTS[host]}/skills/{path}") == body, path)
    return buf.getvalue()


def examples(data):
    intro = read(ROOT / "README.md")
    for name in NAMES:
        require(f"skills/{name}/cases.md" in intro, name)
    for name in NAMES[:2]:
        prompt = data[name + "/cases.md"].decode().split("```text\n")[1].split("```")[0]
        require(prompt in intro and "48명" in prompt and "30명" in prompt and "18만 원" in prompt, name)
    case = data[NAMES[4] + "/cases.md"].decode()
    rows = re.findall(r"^([A-F]) / (\S+) / (\S+)$", case, re.M)
    result = {}
    for key, sent, state in rows:
        if state in ("수신거부", "회신완료"):
            status = "제외"
        elif sent == "미상":
            status = "확인"
        else:
            days = (date(2026, 4, 15) - date.fromisoformat(sent)).days
            status = "초안" if days > 7 else "대기"
        result[key] = status
        require(f"| {key} | {status} |" in case, key)
    require(len(rows) == 6 and result == dict(A="초안", B="대기", C="대기", D="제외", E="제외", F="확인"), "quotes")
    for path in ROOT.rglob("*.md"):
        if ".git" in path.parts:
            continue
        for link in re.findall(r"\]\(([^)]+)\)", read(path)):
            if not link.startswith(("https://", "#")):
                target = (path.parent / link.split("#")[0]).resolve()
                require(ROOT in target.parents and target.is_file(), link)


if __name__ == "__main__":
    require(len(sys.argv) <= 2, "Usage: python3 scripts/check.py [NEW_FOLDER]")
    data = files()
    examples(data)
    builds = {}
    for host in HOSTS:
        binary = bundle(host, data)
        require(bundle(host, data) == binary, host)
        builds[host + ".zip"] = binary
        print(host, sha256(binary).hexdigest())
    if len(sys.argv) == 2:
        dest = Path(sys.argv[1])
        dest.mkdir(exist_ok=False)
        for filename, body in builds.items():
            (dest / filename).write_bytes(body)
    print("OK · 6 skills, 6 exercises, 2 reproducible ZIPs")
