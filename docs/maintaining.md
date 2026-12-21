# 설치와 버전 관리

## 같은 일을 매주 한다면

ChatGPT에서 시작한 분은 [실습](../README.md)에서 효과가 좋았던 요청 문장을 저장하고 마지막의 메모만 바꿔 보세요. ZIP은 필요 없습니다.

Codex나 Claude Code로 프로젝트를 관리한다면 아래에서 사용하는 도구 하나만 고르세요.

| 도구 | 프로젝트에 넣을 폴더 | 발표 자료를 요청할 때 |
|---|---|---|
| [Codex용 ZIP](https://github.com/careerhackeralex/career-hacker-skills/releases/download/v0.6.0/codex.zip) | `.agents/skills/` | `$create-work-slides` 다음에 메모 입력 |
| [Claude Code용 ZIP](https://github.com/careerhackeralex/career-hacker-skills/releases/download/v0.6.0/claude-code.zip) | `.claude/skills/` | `/create-work-slides` 다음에 메모 입력 |

1. 빈 연습용 프로젝트에서 압축을 풉니다. 맥에서는 ⌘ + Shift + 마침표로 숨겨진 폴더를 볼 수 있습니다.
2. 지침을 먼저 읽고 필요한 업무 폴더만 실제 프로젝트의 같은 경로로 옮깁니다. 같은 이름이 있다면 별도로 백업하고 차이를 확인하세요. 기존 폴더 전체를 덮어쓰지 마세요.
3. 프로젝트에서 새 대화를 열고 예시로 시험합니다. 목록에 나타나지 않으면 지침을 붙여 넣어도 됩니다. 삭제하려면 추가한 업무 폴더만 빼세요.

## 0.4.1에서 업그레이드할 때

`create-work-slides`와 `apply-hacker-design`을 함께 교체하세요. 발표 예제의 `data-object`는 각 장에서 보여 줄 모형을 고릅니다. 새로운 주제로 발표를 만든다면 모형과 역할을 그 주제에 맞게 다시 설계하세요.

## 0.4.0에서 업그레이드할 때

발표용 폴더와 디자인용 폴더를 함께 교체하세요. 새 배경에는 `ambient.css`, `orbit.webp`, `silk.webp`가 필요합니다. 기존 폴더에 저장한 개인 수정본은 별도로 보관하세요. 완성본 HTML 하나를 받았다면 이 파일들을 따로 옮길 필요가 없습니다.

## 0.3에서 업그레이드할 때

새 ZIP에서 같은 이름의 폴더를 한 세트로 교체하세요. 발표에는 `create-work-slides/visuals.md`와 `apply-hacker-design/assets/slides.html`이 함께 필요합니다. 개인 수정본은 먼저 다른 곳에 보관하세요. 이전에 만든 HTML은 그때 모습으로 유지됩니다.

## 0.2에서 업그레이드할 때

기존 설치본은 자동으로 바뀌지 않습니다. 직접 수정한 폴더를 먼저 백업하세요. 회의 후속 업무는 회의록 정리로, 아침 계획은 AI 비서 설정으로 옮겼습니다. 새 실습을 확인한 뒤 [변경 기록](changes.md)에 나온 이전 네 폴더만 프로젝트 밖으로 옮기면 됩니다. 개인 설정과 업무 자료를 공개 저장소에 올리지 마세요.

## 발표와 보고서를 만드는 네 가지 스킬

두 도구 모두 발표나 보고서를 만들 때 글쓰기와 디자인을 함께 쓰려면 아래 네 폴더를 한 세트로 유지하세요. 사용하는 도구에 따라 보조 지침을 자동으로 읽지 않을 수 있으니 처음에는 아래 문장으로 요청해 보세요.

```text
create-work-slides로 다음 메모를 발표 자료로 만들어 줘.
edit-work-writing으로 제목과 발표자 노트를 다듬고,
apply-hacker-design의 글꼴과 테마를 적용해 인터넷 없이 열리는 HTML 한 파일로 줘.
[발표할 대상과 메모]
```

보고서를 작성할 때는 첫 줄의 이름을 `write-one-page-report`로 바꾸고 원하는 길이와 판단할 일을 적습니다. 예시 HTML은 [디자인 폴더](../skills/apply-hacker-design/SKILL.md)의 assets에 있습니다. 소스는 옆에 있는 CSS와 글꼴을 읽습니다. 파일 하나만 보낼 때는 반드시 릴리스의 독립 HTML을 사용하세요.

## 무엇을 검사하나요?

Python 3.10 이상에서 외부 패키지 없이 저장소 최상위에서 실행합니다.

```sh
python3 scripts/check.py
python3 scripts/test_release.py
```

여덟 폴더의 구성, 지침과 예제의 필수 항목, README와 실습 문장의 일치, 상대 경로, 오프라인 HTML 묶기, 수입액 변화 계산, ZIP 안의 파일과 재현성을 확인합니다. 모델을 호출하지 않습니다. [사람이 판단할 항목](spec.md)은 별도로 점검합니다.

### 브라우저에서 확인하기

관리자용 추가 검사입니다. Node.js에서 `playwright-core`를 불러올 수 있고 Chromium을 설치한 환경에서 실행합니다. 브라우저가 표준 경로에 없으면 `CHROMIUM_PATH`에 실행 파일 경로를 지정합니다.

```sh
python3 scripts/check.py dist
node scripts/test_browser.cjs dist
node scripts/test_playback.cjs dist
```

새 폴더에 만든 파일을 오프라인에서 열고 발표의 앞뒤 전환과 중간 프레임, 동작 줄이기, 노트, 손익 기준 양쪽, 인쇄 장수와 작은 화면을 검사합니다. 인쇄할 때는 페이지 수와 함께 각 페이지의 배치도 직접 확인합니다. 발표 원본의 네 모델은 글자와 색을 가려 캡처한 뒤 위치와 크기를 맞춰 윤곽을 비교합니다. 윤곽 차이가 커도 모델이 내용과 맞는지는 사람이 확인합니다. 휴대폰용 스타일은 `@media screen`으로 한정합니다. [새 주제에 대한 결과](evaluation.md)는 별도로 확인했습니다.

## 새 버전을 낼 때

1. 호환되는 설명·오류 수정은 마지막 숫자, 업무 추가는 가운데 숫자를 올립니다. 기존에 쓰던 이름이나 필수 입력을 바꾸면 이전 방법과 새 방법을 함께 안내합니다. 0.x에서는 호환성이 깨지는 변경에도 가운데 숫자를 올리고 변경 기록에 표시합니다.
2. [변경 기록](changes.md)과 다운로드 링크를 고칩니다. 새 업무를 넣을 때는 검사 목록과 파일 수, 표지 설명도 바꿉니다.
3. `python3 scripts/check.py dist`로 새 폴더에 HTML 8개와 ZIP 두 개, SHA256SUMS를 만듭니다. 기존 폴더는 덮어쓰지 않습니다. 경량본을 함께 배포할 때는 대신 `fonttools[woff]==4.69.1`과 `brotli==1.2.1`을 설치한 환경에서 `python3 scripts/check.py dist --compact`를 실행합니다. 아홉 번째 HTML도 체크섬에 포함됩니다. `node scripts/test_playback.cjs dist slides-lite.html`로 같은 검사를 한 번 더 실행합니다.
4. HTML의 주석, 숨겨진 표, 발표자 노트와 인쇄 결과를 확인합니다. 배포 폴더에서 SHA256SUMS를 대조합니다.
5. 검토한 커밋에 버전 태그를 붙이고 릴리스를 만듭니다. 로그아웃 상태에서 다시 내려받아 파일과 체크섬을 대조합니다. 이미 공개한 파일을 교체할 때는 새 버전을 냅니다.

이전 버전으로 돌아가려면 [릴리스 목록](https://github.com/careerhackeralex/career-hacker-skills/releases)에서 쓰던 버전의 파일을 골라 바꾼 폴더만 복원합니다.
