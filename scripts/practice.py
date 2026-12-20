"""Build a beginner's offline workbook from the same public exercises."""
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def by_example(path):
    return (ROOT / path).read_text(encoding="utf-8")


def practice(shared):
    styles = """<style>/* COMMON */</style>"""
    items = []
    design = ROOT / "skills/apply-hacker-design/assets"
    for key, title, skill in (
            ("slides", "발표 자료", "create-work-slides"),
            ("report", "한 장 보고서", "write-one-page-report"),
            ("market", "시장 조사", None),
            ("writing", "글 다듬기", "edit-work-writing"),
            ("design", "디자인 시스템", "apply-hacker-design"),
            ("meeting", "회의 후속 업무", "create-meeting-actions"),
            ("morning", "아침 업무 계획", "create-morning-plan"),
            ("quotes", "견적 후속 연락", "write-quote-followup"),
            ("payments", "입금 대조", "check-invoice-payments")):
        source = by_example(f"skills/{skill}/cases.md" if skill else "docs/market.md")
        prompt = source.split("```text\n")[1].split("\n```")[0]
        hint = "가상 예시입니다. 회사 자료 없이 아래 글만 복사해 실습할 수 있습니다."
        if key == "market":
            hint = "먼저 보고서 아래쪽에서 원자료 17행을 내려받으세요. 새 대화에 CSV를 첨부하고 아래 요청을 넣으세요."
        if (design / (key + ".html")).is_file():
            page = by_example(design / (key + ".html"))
            page = page.replace('<link rel="stylesheet" href="fonts.css">', styles)
            page = page.replace('<link rel="stylesheet" href="tokens.css">', "")
        else:
            heading = source.splitlines()[0].lstrip("# ")
            answer = source.split("</summary>")[1].split("</details>")[0].strip()
            retry = source.split("## 다시 해보기")[1].split("##")[0].strip()
            page = f"""<!doctype html><html lang="ko" data-theme="light"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{heading}</title>{styles}
<style>
body{{background:var(--bg);color:var(--fg);font:400 17px/1.65 var(--font-sans);letter-spacing:var(--ls-tight);word-break:keep-all;margin:0}}
main{{margin:auto;max-width:1050px;padding:5vw}}h1{{font-size:clamp(32px,4vw,56px);line-height:1.15;letter-spacing:-.045em;font-weight:600}}
h2{{font-size:20px;font-weight:600}}section{{display:grid;grid-template-columns:1fr 1fr;gap:4vw;border-block:1px solid var(--border-3);padding-block:20px}}
strong{{color:var(--accent-text)}}article{{min-width:0;white-space:pre-line}}table{{width:100%;border-collapse:collapse;font-size:15px}}
td,th{{border-bottom:1px solid var(--border-2);padding:6px 3px;text-align:left}}@media(max-width:800px){{section{{grid-template-columns:1fr}}}}
</style><main>커리어해커 실습실　 /　 가상 자료<h1>{heading}</h1><section>
<article><h2>요청과 자료</h2>{html.escape(prompt)}</article>
<article><h2>예시 답안</h2>{answer_html(answer)}</article>
</section><h2>다시 해보기</h2>{html.escape(retry)}</main></html>"""
        if page.count("/* COMMON */") != 1:
            raise ValueError(key)
        items.append(dict(file=key, title=title, html=page, prompt=prompt, hint=hint))
    payload = json.dumps(items, ensure_ascii=False).replace("<", "\\u003c")
    return by_example("scripts/start.html").replace("PAYLOAD", payload).replace("/* SHARED */", shared).encode()


def answer_html(answer):
    result = []
    in_table = False
    for row in html.escape(answer).splitlines():
        if row.startswith("|"):
            if re.fullmatch(r"[| :\-]+", row):
                continue
            tag = "td" if in_table else "th"
            if not in_table:
                result.append("<table>")
            in_table = True
            result.append("<tr>" + "".join(f"<{tag}>{x.strip()}</{tag}>" for x in row.strip("|").split("|")) + "</tr>")
        else:
            if in_table:
                result.append("</table>")
            in_table = False
            result.append(row + "\n")
    if in_table:
        result.append("</table>")
    return re.sub(r"\*\*(.*?)\*\*", r"<strong>\1</strong>", "".join(result))
