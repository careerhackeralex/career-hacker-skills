# 설치와 버전 관리

## 같은 일을 매주 한다면

ChatGPT에서 시작한 분은 [실습](../README.md)에서 효과가 좋았던 요청 문장을 저장하고 마지막의 메모만 바꿔 보세요. ZIP은 필요 없습니다.

Codex나 Claude Code로 프로젝트를 관리한다면 아래에서 사용하는 도구 하나만 고르세요.

| 도구 | 프로젝트에 넣을 폴더 | 발표 자료를 요청할 때 |
|---|---|---|
| [Codex용 ZIP](https://github.com/careerhackeralex/career-hacker-skills/releases/download/v0.2.0/codex.zip) | `.agents/skills/` | `$create-work-slides` 다음에 메모 입력 |
| [Claude Code용 ZIP](https://github.com/careerhackeralex/career-hacker-skills/releases/download/v0.2.0/claude-code.zip) | `.claude/skills/` | `/create-work-slides` 다음에 메모 입력 |

1. 빈 연습용 프로젝트에서 압축을 풉니다. 맥에서는 ⌘ + Shift + 마침표로 숨겨진 폴더를 볼 수 있습니다.
2. 지침을 먼저 읽고 필요한 업무 폴더만 실제 프로젝트의 같은 경로로 옮깁니다. 같은 이름이 있다면 별도로 백업하고 차이를 확인하세요. 기존 폴더 전체를 덮어쓰지 마세요.
3. 프로젝트에서 새 대화를 열고 예시로 시험합니다. 목록에 나타나지 않으면 지침을 붙여 넣어도 됩니다. 삭제하려면 추가한 업무 폴더만 빼세요.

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
```

여덟 폴더의 구성, 지침과 예제의 필수 항목, README와 실습 문장의 일치, 상대 경로, 견적 일수 계산, ZIP 안의 파일과 재현성을 확인합니다. 모델을 호출하지 않습니다. [사람이 판단할 항목](spec.md)은 별도로 점검합니다.

## 새 버전을 낼 때

1. 호환되는 설명·오류 수정은 마지막 숫자, 업무 추가는 가운데 숫자를 올립니다. 기존에 쓰던 이름이나 필수 입력을 바꾸면 이전 방법과 새 방법을 함께 안내합니다. 0.x에서는 호환성이 깨지는 변경에도 가운데 숫자를 올리고 변경 기록에 표시합니다.
2. [변경 기록](changes.md)과 다운로드 링크를 고칩니다. 새 업무를 넣을 때는 검사 목록과 파일 수, 표지 설명도 바꿉니다.
3. `python3 scripts/check.py dist`로 새 폴더에 HTML 5개와 ZIP 두 개, SHA256SUMS를 만듭니다. 기존 폴더는 덮어쓰지 않습니다.
4. HTML의 주석, 숨겨진 표, 발표자 노트와 인쇄 결과를 확인합니다. 배포 폴더에서 SHA256SUMS를 대조합니다.
5. 검토한 커밋에 버전 태그를 붙이고 릴리스를 만듭니다. 로그아웃 상태에서 다시 내려받아 파일과 체크섬을 대조합니다. 이미 공개한 파일을 교체할 때는 새 버전을 냅니다.

이전 버전으로 돌아가려면 [릴리스 목록](https://github.com/careerhackeralex/career-hacker-skills/releases)에서 쓰던 버전의 파일을 골라 바꾼 폴더만 복원합니다.
