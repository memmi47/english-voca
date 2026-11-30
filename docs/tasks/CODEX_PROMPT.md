# Codex에 넘기는 프롬프트

아래 상자의 내용을 Codex(Astra)에 그대로 붙여 넣는다. Astra가 카드별로 Sol·Terra에 나눠 맡긴다. 카드 하나만 시키려면 맨 아래의 짧은 프롬프트를 쓴다.

## 전체 (Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.

먼저 읽을 것 (이 순서로):
1. docs/ORCHESTRATION.md   역할, 점검 지점, 층을 올리는 기준
2. docs/tasks/BOARD.md     작업판. "Codex 쪽" 표의 카드 다섯 장이 이번 일이다
3. docs/DATA_SAFETY.md 4절  기록 보호 규칙 (어느 작업자든 지킨다)
4. docs/LEARNING_VALUE_SPEC.md   카드들의 배경

할 일: docs/tasks/C-001.md ~ C-005.md 를 수행한다.
- 카드에 적힌 담당 층대로 맡긴다. C-001·C-003·C-004는 Terra, C-002는 Astra가 선별 규칙과 검증 방법을 먼저 정한 뒤 Sol이 구현, C-005는 Astra가 최고 노력 모드로 직접 한다.
- 다섯 장은 서로 다른 파일을 고치므로 동시에 진행해도 된다. 카드 하나가 브랜치 하나, PR 하나다. 브랜치 이름은 카드에 있다. PR의 대상(base)은 claude/modest-mccarthy-3gadjk, Draft로 연다.
- 카드의 "고칠 수 있는 파일" 밖은 고치지 않는다. cards/js/*, cards/css/*, tests/* 는 Claude 담당이다. 고쳐야 할 것이 보이면 카드의 "결과"에 적는다.
- 카드에 없는 결정이 필요하면 추측하지 말고 멈춘 뒤, 카드의 "막히면" 아래에 질문을 적고 그 카드를 "보류"로 둔다. 나머지 카드는 계속한다.
- 완료 기준의 명령을 실제로 실행하고, 통과 수를 카드의 "결과"에 적는다. 실행하지 못한 것은 "확인하지 못함"으로 적는다. 테스트를 건너뛰거나 끄지 않는다.
- 끝나면 카드의 상태와 docs/tasks/BOARD.md 의 표를 고친다. docs/WORKLOG.md 8절에는 PR마다 한 줄만 덧붙인다(다른 줄은 고치지 않는다. 충돌을 줄이기 위해서다).
- 유료 크레딧 도구는 쓰지 않는다. reference/ 원본은 읽기만 한다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.

우선순위: C-005(교차 검토)와 C-001을 먼저 끝낸다. C-002는 양이 많으니 Astra의 선별 규칙을 먼저 PR 설명에 올리고 구현에 들어간다.

끝난 뒤 보고: 카드별로 한 줄씩 (PR 번호, 통과한 검사, 확인하지 못한 것, 사용자나 Claude에게 넘기는 질문).
```

## 카드 하나만 (예: C-001)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk.
docs/ORCHESTRATION.md 와 docs/DATA_SAFETY.md 4절을 읽은 뒤 docs/tasks/C-001.md 를 수행한다.
카드의 "고칠 수 있는 파일" 밖은 고치지 않는다. 카드에 없는 결정이 필요하면 멈추고 카드에 질문을 적는다.
완료 기준의 명령을 실행해 통과 수를 카드의 "결과"에 적고, 카드에 적힌 브랜치로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다.
```

## C-006 (2026-11-17, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk.
docs/ORCHESTRATION.md 와 docs/tasks/T-006.md(앞선 작업과 그 검토)를 읽은 뒤 docs/tasks/C-006.md 를 수행한다.
- 이 카드에 한해 cards/js/deck.js 와 tests/cards.test.mjs 를 고친다. 카드의 "고칠 수 있는 파일" 밖은 고치지 않는다.
- 규칙은 카드의 "규칙" 1~6 그대로다. 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 완료 기준의 세 명령을 실제로 실행하고 통과 수를 카드의 "결과"에 적는다. node tools/check_sim_baseline.mjs 가 실패하면 --update 로 기준 파일을 고치지 말고 달라진 줄을 적고 멈춘다.
- 새 검사 O5~O8 을 추가하고, O8 에서 센 두 수치를 결과에 적는다. 기존 검사는 지우거나 약하게 하지 않는다.
- 브랜치 codex/pos-option 으로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드의 상태와 docs/tasks/BOARD.md 의 표를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다.
- 유료 크레딧 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 세 명령의 통과 수, O8 의 두 수치, 바꾼 기존 검사와 이유, 확인하지 못한 것.
```

## C-007 ~ C-009 (2026-11-17, Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.

먼저 읽을 것: docs/ORCHESTRATION.md, docs/tasks/BOARD.md, docs/DATA_SAFETY.md 4절.

할 일: docs/tasks/C-007.md, C-008.md, C-009.md 를 수행한다.
- C-007(교차 검토)은 Astra가 최고 노력 모드로 직접 한다. 코드와 검사는 고치지 않고 docs/reviews/C-007.md 보고서만 낸다. 가장 중요하다.
- C-008(회오리 빈도 측정)은 Terra. 규칙 코드를 불러 재기만 하고 cards/js/* 는 고치지 않는다.
- C-009(가끔 실패하는 브라우저 검사)는 Terra. 원인이 검사 쪽일 때만 tests/cards_e2e.cjs 를 고치고, 게임 코드 쪽이면 고치지 말고 결과에 적는다. 20번 돌려 한 번도 실패하지 않으면 그대로 적고 끝낸다.
- 세 카드는 서로 다른 파일을 고치므로 동시에 진행해도 된다. 카드 하나가 브랜치 하나, PR 하나다. 브랜치 이름은 카드에 있다. PR의 대상(base)은 claude/modest-mccarthy-3gadjk, Draft로 연다.
- 카드의 "고칠 수 있는 파일" 밖은 고치지 않는다. 카드에 없는 결정이 필요하면 추측하지 말고 멈춘 뒤 카드의 "막히면"에 질문을 적고 그 카드를 "보류"로 둔다. 나머지 카드는 계속한다.
- 완료 기준의 명령을 실제로 실행하고 통과 수를 카드의 "결과"에 적는다. 실행하지 못한 것은 "확인하지 못함"으로 적는다. 검사를 건너뛰거나 끄지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 끝나면 카드의 상태와 docs/tasks/BOARD.md 의 표를 고치고, docs/WORKLOG.md 8절에 PR마다 한 줄만 덧붙인다.
- 유료 크레딧 도구는 쓰지 않는다. reference/ 원본은 읽기만 한다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.

끝난 뒤 보고: 카드별 한 줄(PR 번호, 통과한 검사, 확인하지 못한 것). C-007은 심각도별 문제 수와 가장 심각한 것 하나를 덧붙인다.
```

## C-010 (2026-11-17, Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md 를 읽은 뒤 docs/tasks/C-010.md 를 수행한다.
- Astra가 먼저 곡 구성과 악기 배정, 세계별 변화 규칙, 사운드폰트 선택과 그 라이선스 근거를 docs/research/music_gm.md 에 정하고 PR 설명에 올린다. 그다음 Sol이 생성기, 녹음 스크립트, 재생 코드를 구현한다.
- 모든 곡은 새로 쓴다. 실제 게임·방송·광고 음악을 흉내 내지 않는다.
- 이 카드에 한해 cards/js/sound.js 와 cards/js/main.js(음악 고르는 줄만), tests/cards_e2e.cjs(검사 추가만)를 고친다. 카드의 "고칠 수 있는 파일" 밖은 고치지 않는다. 규칙 코드와 저장 형식은 건드리지 않는다.
- 사운드폰트는 녹음 결과의 배포가 허용된 무료 것만 쓰고, 파일 자체는 저장소에 넣지 않는다. 유료 도구·음원은 쓰지 않는다.
- 녹음 파일이 없거나 못 읽으면 지금 칩튠으로 돌아가야 한다. 칩튠 자료와 chip.js 는 지우지 않는다.
- 이 환경에서 사운드폰트나 FluidSynth를 받을 수 없으면 카드의 "막히면" 첫 항목대로 녹음 전까지만 하고 그 사실을 적는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적는다. 새 브라우저 검사 네 개를 넣는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 브랜치 codex/gm-music 으로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다.
- 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 쓴 사운드폰트와 라이선스, 곡 목록(세계 판 포함 개수), 음악 폴더 크기, 각 명령의 통과 수, 확인하지 못한 것.
```

## C-011 (2026-11-17, Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md 와 docs/DATA_SAFETY.md 4절을 읽은 뒤 docs/tasks/C-011.md 를 수행한다.
- Astra가 먼저 화면 흐름(몬스터, 성 통과 연출, 세계 지도의 문, 선물 단계와 그 근거)을 정해 PR 설명에 올리고, 그다음 Sol이 구현한다.
- 이 카드에 한해 cards/js/main.js, cards/css/app.css, cards/js/sound.js(음악 기본값과 빵빠레 재생만), 그림·음악 생성기와 그 출력, tests/cards_e2e.cjs 를 고친다. 규칙 코드(deck.js, map.js, world.js, store.js, sync.js, storm.js)와 저장 형식, 아이 기록의 저장 키는 바꾸지 않는다. 저장 형식을 바꾸지 않고는 할 수 없는 것이 나오면 멈추고 카드에 질문을 적는다.
- 보상(별·열쇠·선물·꾸미기)이 복습 일정이나 카드 등급을 바꾸게 하지 않는다. 형제를 비교하는 화면은 만들지 않는다.
- 새 그림과 곡은 모두 새로 만든다. 실제 게임의 캐릭터·그림·음악을 흉내 내지 않는다. 이모지를 그림으로 쓰지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 새 브라우저 검사 다섯 개와 화면 캡처 네 장의 경로를 적는다. 기존 검사는 지우거나 약하게 하지 않는다(음악 기본값 검사 한 개만 이유를 적고 기대값을 바꾼다). node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 브랜치 codex/play-feedback-1 로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다.
- 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 선물 단계와 그 근거, 각 명령의 통과 수, 화면 캡처 경로, 확인하지 못한 것.
```

## C-012 (2026-11-17, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md 와 docs/DATA_SAFETY.md 를 읽은 뒤 docs/tasks/C-012.md 를 수행한다.
- 카드의 "고칠 수 있는 파일" 밖은 고치지 않는다. tools/serve_cards.py, tools/backup_state.sh, cards/* 는 고치지 않는다.
- 어떤 경우에도 기록 폴더, state-cards/, 백업 저장소의 파일을 지우거나 덮어쓰지 않는다. 옮기지 않고 복사한다. sudo 와 시스템 설정 변경은 쓰지 않는다.
- 이 환경에서 실제 LaunchAgent 를 등록하지 않는다. 검사는 임시 HOME 과 가짜 launchctl·scutil 로 스크립트를 실제 실행해서 한다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고 새 검사 여섯 개를 넣는다. 기존 검사는 지우거나 약하게 하지 않는다.
- 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 브랜치 codex/mac-setup 으로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다.
- 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 각 명령의 통과 수, 확인하지 못한 것(실제 macOS 실행 포함).
```

## C-013 (2026-11-17, Astra에게. C-011 병합 뒤)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다. C-011 PR이 병합된 뒤 시작한다.
docs/ORCHESTRATION.md, docs/DATA_SAFETY.md 4절, docs/WORLD_SCHEMA.md 를 읽은 뒤 docs/tasks/C-013.md 를 수행한다.
- Astra가 먼저 K(세계 성 최소 마을 수)와 R(대륙 성 마을 비율)의 값, 세계마다 우표 두 장의 배치 규칙을 정해 PR 설명에 올리고, 그다음 Sol이 생성기·규칙(cards/js/world.js)·화면을 구현한다.
- 이 카드에 한해 cards/js/world.js 를 고친다. 다른 규칙 파일(deck.js, map.js, store.js, sync.js, storm.js)과 저장 형식, 카드·세계·칸 id, 카드 배정은 바꾸지 않는다. 우표는 저장하지 않고 칸이 깨졌는지로 계산한다.
- 지도는 갈래가 있는 세계 지도로 둔다. 다른 게임의 이름·캐릭터·그림·음악·지도 모양을 흉내 내지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 새 단위 검사 여섯 개와 브라우저 검사를 넣는다. 기존 검사는 지우거나 약하게 하지 않는다(대륙 성의 왕관 조건 검사만 이유를 적고 새 규칙에 맞게 바꾼다). node tools/check_sim_baseline.mjs 가 바뀌면 --update 하지 말고 멈춘다.
- 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 브랜치 codex/world-gates 로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다.
- 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, K·R 값과 근거, 대륙별 최소로 만나는 단어 수와 비율, 각 명령의 통과 수, 확인하지 못한 것.
```

## C-014 (2026-11-17, Astra에게. C-011 위에 쌓거나 병합 뒤)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md 를 읽은 뒤 docs/tasks/C-014.md 를 수행한다. C-011이 아직 병합 전이면 codex/play-feedback-1 브랜치에서 갈라 codex/motion-and-home 을 만들고, PR 설명 첫 줄에 "C-011(PR #번호) 위에 쌓은 브랜치"라고 적는다. C-013 브랜치와 같은 파일을 고치므로 C-013보다 먼저 끝났다면 C-013 쪽에서 merge 로 반영한다(rebase·force push 금지).
- Astra가 먼저 움직임 목록(새로 그릴 그림과 CSS로만 움직일 것의 구분)과 첫 화면 성과 배치, 협동 목표 값을 정해 PR 설명에 올리고, 그다음 Sol이 구현한다.
- 이 카드에 한해 cards/js/main.js, cards/css/app.css, 그림 생성기와 그 출력, tests/cards_e2e.cjs 를 고친다. 규칙 코드, 저장 형식, 아이 기록의 저장 키는 바꾸지 않는다. 첫 화면 성과는 기록에서 계산만 하고 쓰지 않는다.
- 어떤 움직임도 입력이나 다음 카드를 막지 않는다. 순위 표시("1등", 왕관)는 넣지 않는다.
- 새 그림은 모두 새로 그린다. 다른 게임의 캐릭터·그림·동작을 흉내 내지 않는다. 이모지를 그림으로 쓰지 않는다. mushroom·fire-flower 그림은 id를 두고 그림만 바꾼다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 새 브라우저 검사 다섯 개와 화면 캡처 경로, 카드 한 장 평균 시간(도입 전후)을 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 브랜치 codex/motion-and-home 으로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다.
- 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 새 그림 목록, 각 명령의 통과 수, 카드 한 장 평균 시간 전후, 화면 캡처 경로, 확인하지 못한 것.
```

## C-014 → C-015 (2026-11-18, Astra에게. 한 채팅에서 순서대로)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다. C-011과 C-013은 이미 병합됐다.
docs/ORCHESTRATION.md 를 읽은 뒤 순서대로 한다.
1. docs/tasks/C-014.md 를 수행한다. 지시는 docs/tasks/CODEX_PROMPT.md 의 "C-014" 절 그대로이되, 기준은 이제 claude/modest-mccarthy-3gadjk 이다(C-011 위에 쌓을 필요 없음). 브랜치 codex/motion-and-home.
2. C-014 PR을 연 뒤 병합을 기다리지 말고 codex/motion-and-home 에서 갈라 codex/visual-pass-1 을 만들어 docs/tasks/C-015.md 를 수행한다. PR 설명 첫 줄에 "C-014(PR #번호) 위에 쌓은 브랜치. C-014를 먼저 병합해야 함"이라고 적는다. C-014에 고칠 점이 생기면 codex/motion-and-home 에 고치고 codex/visual-pass-1 에는 merge 로 반영한다(rebase·force push 금지).
- 두 카드 모두 화면 파일(cards/js/main.js, cards/css/app.css), 그림 생성기와 그 출력, tests/cards_e2e.cjs 만 고친다. 규칙 코드, 저장 형식, 저장 키, id 는 바꾸지 않는다.
- 새 그림은 모두 새로 그린다. 다른 게임의 지도·캐릭터·그림·동작을 흉내 내지 않는다. 이모지를 그림으로 쓰지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 카드마다 새 브라우저 검사와 화면 캡처 경로를 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 카드에 없는 결정이 필요하면 그 카드만 멈추고 카드의 "막히면"에 질문을 적는다.
- 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 PR마다 한 줄만 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: 카드별 PR 번호, 각 명령의 통과 수, 화면 캡처 경로, 확인하지 못한 것.
```

## C-016 (2026-11-18, Astra에게. C-015 위에 쌓거나 병합 뒤)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md, docs/WORLD_SCHEMA.md 를 읽은 뒤 docs/tasks/C-016.md 를 수행한다. C-015가 아직 병합 전이면 codex/visual-pass-1 에서 갈라 codex/explore-rewards 를 만들고 PR 설명 첫 줄에 "C-015(PR #번호) 위에 쌓은 브랜치"라고 적는다. 앞 브랜치의 수정은 merge 로 반영한다(rebase·force push 금지).
- Astra가 먼저 아이템 목록(칸·이름·그림 설명·여는 조건)과 별 색 단계, 우표 배치 계산을 정해 PR 설명에 올리고, 그다음 Sol이 구현한다.
- 화면 파일, 그림 생성기와 그 출력, 세계 생성기와 그 출력(우표 위치만), 카드에 적힌 검사·문서만 고친다. 규칙 코드, 저장 형식, 아이 기록의 저장 키, 카드·세계·칸 id, 카드 배정은 바꾸지 않는다. 이미 연 선물을 다시 잠그지 않는다.
- 배달부 그림은 층(몸→옷→가방→머리→모자)으로 나눠, 나중에 아들·딸의 머리 모양을 다르게 해도 아이템이 덮지 않게 한다.
- 새 그림은 모두 새로 그린다. 다른 게임의 캐릭터·탈것·동물·지도를 흉내 내지 않는다. 이모지를 그림으로 쓰지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 아이템 전체 목록, 우표 깊이 분포(전후), 화면 캡처 경로를 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 브랜치 codex/explore-rewards 로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 아이템 수(칸별), 우표 깊이 전후, 각 명령의 통과 수, 화면 캡처 경로, 확인하지 못한 것.
```

## C-017 (2026-11-18, Sol에게. C-016 위에 쌓거나 병합 뒤)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md 를 읽은 뒤 docs/tasks/C-017.md 를 수행한다. C-016이 아직 병합 전이면 codex/explore-rewards 에서 갈라 codex/kid-looks 를 만들고 PR 설명 첫 줄에 "C-016(PR #번호) 위에 쌓은 브랜치"라고 적는다. 앞 브랜치의 수정은 merge 로 반영한다(rebase·force push 금지).
- 카드의 "정한 모습" 표를 그대로 따른다. 픽셀은 다듬어도 되지만 윤곽·위치·색과 움직임 크기(두 아이 모두 2~3px, 차이 1px 이하)는 지킨다.
- 그림 생성기와 그 출력, 화면 파일(아이별 움직임 적용만), 검사만 고친다. 규칙 코드, 저장 형식, 저장 키는 바꾸지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 새 브라우저 검사 네 개와 화면 캡처 경로를 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 브랜치 codex/kid-looks 로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 각 명령의 통과 수, 화면 캡처 경로, 확인하지 못한 것.
```

## C-018 (2026-11-18, Terra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다. C-014~C-017은 병합됐다.
docs/ORCHESTRATION.md 를 읽은 뒤 docs/tasks/C-018.md 를 수행한다.
- 첫 화면의 "익힌 단어"와 "이번 주 +N", 반려동물 해금은 cards/js/deck.js 의 firmCount 로 센다(Claude가 고쳐 둠). 이 기준을 바꾸지 않는다.
- 카드의 "고칠 수 있는 파일" 밖은 고치지 않는다. 규칙 코드, 저장 형식, 아이 기록의 저장 키, 아이템 id 는 바꾸지 않는다. 이미 열린 아이템을 다시 잠그지 않는다.
- 새 그림은 모두 새로 그린다. 다른 게임을 흉내 내지 않는다. 이모지를 그림으로 쓰지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 새 브라우저 검사 네 개와 화면 캡처 경로를 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 브랜치 codex/visual-pass-2 로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 각 명령의 통과 수, 화면 캡처 경로, 확인하지 못한 것.
```

## C-018 → C-019 (2026-11-18, Astra에게. 한 채팅에서 순서대로)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다. C-014~C-017은 병합됐다.
docs/ORCHESTRATION.md 를 읽은 뒤 순서대로 한다.
1. docs/tasks/C-018.md 를 수행한다. 지시는 docs/tasks/CODEX_PROMPT.md 의 "C-018" 절 그대로다. 브랜치 codex/visual-pass-2.
2. C-018 PR을 연 뒤 codex/visual-pass-2 에서 갈라 codex/item-tiers 를 만들어 docs/tasks/C-019.md 를 수행한다. PR 설명 첫 줄에 "C-018(PR #번호) 위에 쌓은 브랜치. C-018을 먼저 병합해야 함"이라고 적는다. 앞 브랜치의 수정은 merge 로 반영한다(rebase·force push 금지).
   - C-019는 카드의 "3. 확인 단계"대로 한다: Astra가 아이템 표와 시안 한 장을 만들어 PR 설명과 카드 결과에 올리고 "사용자 확인 대기"로 멈춘 뒤, 이 채팅에서 사용자에게 시안 경로를 알리고 확인을 받는다. 확인을 받은 뒤에만 나머지를 구현한다.
- 첫 화면의 "익힌 단어"·"이번 주 +N"·반려동물 해금은 cards/js/deck.js 의 firmCount 로 센다. 이 기준을 바꾸지 않는다.
- 카드의 "고칠 수 있는 파일" 밖은 고치지 않는다. 규칙 코드, 저장 형식, 아이 기록의 저장 키, 세계·칸 id 는 바꾸지 않는다. 이미 열린 아이템을 다시 잠그지 않는다.
- 같은 칸의 아이템은 윤곽과 주색이 달라야 한다(색만 다른 아이템 금지). 옷은 대륙 2부터, 반짝임은 대륙 3 아이템만. 세계 성마다 주지 않고 카드의 지급 표대로 정해진 세계에서만 준다(첫 세계는 없음).
- 새 그림은 모두 새로 그린다. 다른 게임의 아이템·캐릭터를 흉내 내지 않는다. 이모지를 그림으로 쓰지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 카드마다 새 검사와 화면 캡처 경로를 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 카드에 없는 결정이 필요하면 그 카드만 멈추고 "막히면"에 질문을 적는다.
- 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 PR마다 한 줄만 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고(카드별): PR 번호, 각 명령의 통과 수, 화면 캡처 경로, 확인하지 못한 것. C-019는 아이템 표, 가장 비슷한 아이템 쌍의 차이 수치, 예전 아이템 → 새 아이템 대응표.
```

## C-020 (2026-11-18, Terra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md, docs/reviews/ASTRA-6.2.md, docs/DATA_SAFETY.md 2절의 "나중에 다시 배울 단어의 정보"를 읽은 뒤 docs/tasks/C-020.md 를 수행한다.
- 화면 파일(cards/js/main.js, cards/css/app.css)과 tests/cards_e2e.cjs 만 고친다. 규칙 코드, 저장 형식, 아이 기록의 저장 키, id 는 바꾸지 않는다. 아이가 몰랐던 단어의 정보(miss, misses, lapses, 배우는 중인 단어)를 지우거나 줄이지 않는다.
- 첫 화면 지표는 카드 6절 표대로 한다. 익힌 단어와 반려동물 해금은 firmCount 그대로다. 협동 목표 값 T는 근거와 함께 정한다. 순위 표시는 넣지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적고, 새 브라우저 검사 다섯 개와 화면 캡처 경로를 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 카드에 없는 결정이 필요하면 멈추고 카드의 "막히면"에 질문을 적는다.
- 브랜치 codex/first-play-fixes 로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 각 명령의 통과 수, 협동 목표 값과 근거, 화면 캡처 경로, 확인하지 못한 것.
```

## C-021 (2026-11-18, Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk 에서 작업한다.
docs/ORCHESTRATION.md 를 읽은 뒤 docs/tasks/C-021.md 를 수행한다.
- Astra가 먼저 모자·가방·옷의 모양 안과 시안 한 장(칸별 아이템을 아들·딸에게 입힌 카드 크기·지도 크기 그림, 모자 실루엣 한 줄)을 만들어 PR 설명과 카드 결과에 올리고 "사용자 확인 대기"로 멈춘 뒤, 이 채팅에서 사용자에게 시안 경로를 알리고 확인을 받는다. 확인을 받은 뒤에만 구현한다.
- 그림 생성기와 그 출력, 그림 검사 도구, tests/cards_e2e.cjs 만 고친다. 규칙 코드, 화면 동작, 저장 형식, 저장 키, 아이템 id·이름·여는 조건은 바꾸지 않는다.
- 같은 칸의 모자는 서로 다른 모양 종류에 하나씩만 속한다. 새 그림은 모두 새로 그리고 다른 게임을 흉내 내지 않는다. 이모지를 그림으로 쓰지 않는다.
- 완료 기준의 명령을 실제로 실행해 결과에 적는다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 브랜치 codex/item-shapes 로 Draft PR(base: claude/modest-mccarthy-3gadjk)을 연다. 반드시 push 하고 PR을 연다. 카드 상태와 docs/tasks/BOARD.md 를 고치고 docs/WORKLOG.md 8절에 한 줄만 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: PR 번호, 모자별 모양 종류·높이·폭 표, 가장 비슷한 쌍의 수치(전후), 각 명령의 통과 수, 시안·캡처 경로, 확인하지 못한 것.
```


## C-022 · C-023 (2026-11-20, Astra에게)

```
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk.
docs/tasks/C-022.md(영어 학습 문제 형식, 설계 논의부터)와 C-023.md(우스꽝스러운 꾸미기 아이템)를 읽고 진행해 주세요.
C-022는 구현보다 설계 논의가 중요합니다. 카드의 초안을 출발점으로 저와 형식·배치·일정 규칙을 먼저 정하고, 제가 확인하면 Sol이 구현합니다.
다만 "긴 단어 한 줄 표시"는 바로 고쳐도 됩니다.
C-023은 아이템 목록과 시안 한 장을 만들고 제 확인을 기다려 주세요. 개발자 놀이터(부모 기록 → 개발자 놀이터)에서 모든 아이템을 입어 볼 수 있습니다.
각 카드의 "바꾸면 안 되는 것"과 완료 기준을 지키고, 결과를 카드에 적고, BOARD.md를 고쳐 주세요. 막히면 추측하지 말고 카드에 질문을 적고 멈춰 주세요.
```

## C-022 수정 (2026-11-20, Sol에게)

```text
저장소 memmi47/english-voca. PR #27(브랜치 codex/learning-forms, base claude/modest-mccarthy-3gadjk)에 이어서 커밋한다.
먼저 base 브랜치의 최신 커밋을 이 브랜치로 merge 한다(rebase·force push 금지).
docs/reviews/C-022.md 의 R1~R4 를 고친다.
- R1: 뜻이 겹치는 비교 짝(hear/listen)을 빼고, 한쪽 뜻이 다른 쪽을 포함하는 짝은 쓰지 않는 검사를 넣는다.
- R2: 새 형식으로 물은 답 기록에만 fmt 필드를 덧붙인다. 이를 위해 cards/js/deck.js 의 답 기록 한 줄만 고쳐도 된다(채점·일정·등급은 그대로). DATA_SAFETY.md 2절 표에 한 줄.
- R3: 새 형식 카드의 소리 표시를 'none' 대신 다른 값('after')으로.
- R4: docs/WORKLOG.md 3절 첫 줄에 C-022 승인 예외를 한 문장 덧붙인다.
- C-023(꾸미기)은 Claude가 이미 구현했다. 손대지 않는다.
- 각 항목에 검사를 하나씩 더한다. 기존 검사는 지우거나 약하게 하지 않는다. node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
- 완료 기준(node --test tests/*.test.mjs, node tests/cards_e2e.cjs, node tools/check_sim_baseline.mjs)을 실제로 돌려 docs/tasks/C-022.md 결과에 적고, docs/WORKLOG.md 8절에 한 줄 덧붙인다. 유료 도구는 쓰지 않는다. 파일을 지우거나 git 기록을 다시 쓰지 않는다.
끝난 뒤 보고: 추가 커밋, 각 명령의 통과 수, R1~R4 각각의 검사 이름, 확인하지 못한 것.
```

## C-024 (2026-11-29, Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk. 작업 브랜치 codex/run-gamefeel 을 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/tasks/BOARD.md, docs/tasks/C-024.md 를 읽는다.
아이 둘이 iPad로 쓰는 영어 단어 게임 "단어 배달부"다. 학습 화면(마을·몬스터·박쥐 판의 카드 풀이)은 많은 단어를 빨리 넘기기엔 좋지만 게임성이 떨어진다는 것이 사용자 관찰이다.
C-024 의 1단계(설계)만 한다: 개발자 놀이터(부모 기록 → 개발자 놀이터)에서 판들을 직접 풀어 보고, 게임성 개선안 4~6개를 카드에 적힌 항목(아이가 보는 것, 분당 카드 영향, 복습 카드에 주는 효과, 구현 크기, 확인 방법)대로 표로 정리하고 시안 그림을 만든 뒤 한 묶음을 추천한다. 카드의 Claude 후보는 출발점일 뿐이다.
설계가 끝나면 카드의 "설계" 절과 BOARD.md 를 고치고 사용자 확인을 기다리며 멈춘다. 확인 전에는 게임 코드를 고치지 않는다.
지킬 것: 이 저장소는 공개다. 아이 기록 파일과 아이 이름을 올리지 않는다. 채점·복습 일정·카드 등급·박쥐·몬스터 규칙은 바꾸지 않는다. 새 단어에는 시간 제한을 두지 않는다. 다른 게임을 흉내 내지 않는다.
기존 검사를 지우거나 약하게 하지 않고, node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 추측하지 말고 카드에 질문을 적고 멈춘다.
끝난 뒤 보고: 직접 풀어 본 판과 카드당 시간, 개선안 표, 추천 묶음과 이유, 확인하지 못한 것.
```

## C-024 2단계 (2026-11-29, Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다). 작업 브랜치 codex/run-gamefeel-assets 를 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/tasks/BOARD.md, docs/tasks/C-024.md 를 읽는다. C-024 는 네 설계(A~E)에 Claude 후보를 합친 "통합안"과, 사용자 지적으로 레트로 장르의 깜짝 스테이지 4종(박쥐 추격, 우체통 두더지, 지붕 점프, 피버 사격)을 넣은 "통합안 개정"이 붙어 있다.
시안 docs/reviews/c024-prototype/sheet.png 와 stages-sheet.png 를 본다. 기존 그림을 덧그린 임시 화면이라 그림이 부족하다.
C-024 맨 아래 "2단계 요청"을 한다: (1) 카드에 적힌 에셋 목록을 48칸 픽셀 레시피로 만들고(cards/assets/postal/c024/), (2) 게임성을 더 높일 방법을 속도 영향(분당 카드 기준 90% 이상)과 구현 크기와 함께 제안하고, (3) 그림 모아 보기 docs/reviews/c024-assets.png 와 카드의 "2단계 설계" 절을 쓴다.
게임 코드(cards/js, cards/css)와 기존 그림 파일은 고치지 않는다. 사용자 확인 뒤 구현한다.
지킬 것: 이 저장소는 공개다. 아이 기록 파일과 아이 이름을 올리지 않는다. 채점·복습 일정·카드 등급·박쥐·몬스터 규칙은 바꾸지 않는다. 새 단어에는 시간 제한을 두지 않는다. 다른 게임의 이름·캐릭터·그림·음악을 흉내 내지 않고 장르 규칙만 배달부 이야기로 바꾼다.
기존 검사를 지우거나 약하게 하지 않고, node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 추측하지 말고 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/run-gamefeel-assets 를 push 한다. 보고: 만든 그림 수와 목록, 구별 검사 결과, 게임성 제안 표, 추천, 확인하지 못한 것.
```

## C-024 3단계: 구현 1 (2026-11-29, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다). 작업 브랜치 codex/run-road 를 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/ROLLBACK.md, docs/tasks/C-024.md 를 읽는다. C-024 맨 아래 "3단계: 구현 1 — 배달 길과 연속 배지"를 구현한다.
핵심: 판 위쪽에 배달 길 띠를 넣고, 답할 때마다 배달부가 목적지로 다가간다. 그림은 새로 그리지 않고 그 세계의 그림(지도 땅 타일, 지금의 courier() 렌더러, 지도 마을 돌, 그 세계 몬스터, bat-a/b와 문, 깃발)을 쓴다. 연속 배지는 지금의 "연속 N"을 3·5·10에서 배지로 바꾸고, c024 배지 그림은 카드의 "그림 원칙" 2번대로 기존 색으로 맞춘 뒤 쓴다. check_c024_assets.py 에 "모든 색이 기존 색 목록 안" 검사를 더한다.
그림 원칙 4번에 따라 새 박쥐 2종과 편대 3종은 쓰지 않는다(지우지도 않는다).
바꾸지 않는 것: 채점·복습 일정·등급·별·박쥐·몬스터 규칙(cards/js/deck.js, map.js), 저장 형식. 새 단어 시간 제한 없음. 추가로 누를 것 0회.
1024×768 가로와 768×1024 세로에서 카드와 답 버튼이 줄거나 가려지지 않게 하고, 움직임 줄이기 설정을 지킨다.
카드의 완료 기준 명령을 모두 실제로 돌리고, 같은 조건으로 분당 카드를 다시 재서 결과를 카드에 적는다. 기존 검사를 지우거나 약하게 하지 않고 node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
공개 저장소다: 아이 기록·이름 금지. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/run-road 를 push 한다. 보고: 고친 파일, 새 검사 이름, 각 명령 통과 수, 분당 카드 전후, 화면 두 방향 스크린샷 경로, 확인하지 못한 것.
```

## C-024 4단계: 구현 2 (2026-11-29, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다. 구현 1 배달 길이 병합돼 있다). 작업 브랜치 codex/run-thief 를 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/ROLLBACK.md, docs/tasks/C-024.md 를 읽는다. C-024 의 "그림 원칙"과 "구현 1 검토"를 확인한 뒤, 맨 아래 "4단계: 구현 2 — 박쥐 추격과 판 끝 답장"을 구현한다.
핵심: 확인 카드에서 틀린 단어가 같은 판에서 다시 나올 때만 박쥐가 편지를 물고 배달 길로 달아난다. 그 단어가 다시 나오면 카드와 답 버튼 대신, 그 카드의 보기 세 개를 같은 순서로 든 박쥐 셋이 나오고, 박쥐를 누르는 것이 보기를 고르는 것이다(run.pick 과 같은 경로·채점·기록). 맞히면 편지를 되찾는다. 판을 정상으로 끝내면 c024 답장 그림 하나와, 추격이 있었으면 "되찾은 편지 a/b" 한 줄을 보인다.
박쥐는 지금 세계의 박쥐(bat-a/b)를 쓴다. 귤볼·솔잎귀 박쥐는 쓰지 않는다. 답장 그림 중 세계에 없던 생물이 기존 그림과 같은 생물로 읽히는지는 시안으로 보여 준다.
바꾸지 않는 것: 채점·복습 일정·등급·별·박쥐·몬스터 규칙(cards/js/deck.js, map.js), 저장 형식. 새 단어 시간 제한 없음. 추가로 누를 것 0회. C-022 새 형식 카드는 보통 카드로 묻는다.
1024×768 가로와 768×1024 세로에서 스테이지가 카드 자리 안에 들어가고, 움직임 줄이기 설정을 지킨다.
카드의 완료 기준 명령을 모두 실제로 돌리고, 구현 1과 같은 조건으로 분당 카드를 다시 재서 결과와 스크린샷 경로를 카드에 적는다. 기존 검사를 지우거나 약하게 하지 않고 node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
공개 저장소다: 아이 기록·이름 금지. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/run-thief 를 push 한다. 보고: 고친 파일, 새 검사 이름, 각 명령 통과 수, 분당 카드 전후, 스크린샷 경로, 확인하지 못한 것.
```

## C-024 5단계: 구현 3 (2026-11-29, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다. 구현 1 배달 길, 구현 2 박쥐 추격이 병합돼 있다). 작업 브랜치 codex/run-fever 를 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/ROLLBACK.md, docs/tasks/C-024.md 를 읽는다. "그림 원칙", "구현 1 검토", "구현 2 검토"를 확인한 뒤, 맨 아래 "5단계: 구현 3 — 피버 사격과 보물 상자"를 구현한다.
핵심: 마을·몬스터·복습 판에서 5연속 정답이면 다음 뜻 고르기 3장이 피버가 된다. 그 세계 몬스터 편대 셋이 그 카드의 보기를 같은 순서로 들고, 몬스터를 누르는 것이 보기를 고르는 것이다(run.pick 같은 경로). 맞힌 카드의 별은 ×2, 틀리면 피버 끝. 보물 상자는 뜻 고르기 카드 가끔(앞 사건 뒤 6~12장, 판당 최대 2번)이고 맞히면 열려 별 3개나 가끔 기존 아이템(방패·불꽃)을 준다. 박쥐 시험 판에는 둘 다 없다. 박쥐 추격 카드가 피버보다 먼저다.
상자의 무작위는 덱의 run.rng 를 쓰지 않는다(판 태그·날짜로 씨앗을 정한 별도 난수). 덱이 고르는 카드·보기 순서가 구현 전과 같아야 한다.
보상은 map.js 의 settleRun 한 곳에서 더한다. deck.js 의 채점·별·일정·등급과 settleRun 의 나머지 계산은 바꾸지 않는다. 판 기록에 새 필드를 남기면 DATA_SAFETY.md 2절에 적고 옛 기록·동기화 검사를 더한다(남기지 않아도 되면 남기지 않는다).
그림은 c024(기존 팔레트로 맞춘 것)와 세계의 몬스터를 쓴다. 편대 3종(실감개·가오리·종지기)과 귤볼·솔잎귀 박쥐는 쓰지 않는다. 피버 배경은 카드 안 글자 읽기를 방해하지 않게 카드 바깥에만.
사용자는 iPad로 확인하지 않는다. 화면 확인은 Chromium 1024×768 가로·768×1024 세로 스크린샷으로 한다. 움직임 줄이기 설정을 지킨다. 새 단어 시간 제한 없음, 추가로 누를 것 0회.
카드의 완료 기준 명령을 모두 실제로 돌리고, 구현 2와 같은 조건으로 분당 카드와 피버·상자가 실제로 나온 횟수를 재서 카드에 적는다. 기존 검사를 지우거나 약하게 하지 않고 node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
공개 저장소다: 아이 기록·이름 금지. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/run-fever 를 push 한다. 보고: 고친 파일, 새 검사 이름, 각 명령 통과 수, 분당 카드 전후와 사건 횟수, 스크린샷 경로, 확인하지 못한 것.
```

## C-025 (2026-11-29, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다). 작업 브랜치 codex/examples 를 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/ROLLBACK.md, docs/tasks/C-025.md 를 읽고 C-025 를 한다.
핵심: 카드를 풀 때 "예문 보기" 버튼을 누르면 그 카드의 뜻에 맞는 짧고 쉬운 영어 예문 하나를 보인다(앞면·뒷면 모두 영어만, 한국어 번역은 보이지 않는다).
가장 중요한 것: 예문은 지금 맞춰야 하는 그 뜻에 맞고, 그 문장만 읽어도 뜻이 바로 떠오를 만큼 직관적이고 쉬워야 한다(예: present 선물 → "I got a present on my birthday."). "This is a bat." 같은 중립 문장은 쓰지 않는다. 고르는 순서는 뜻 맞음 → 직관·쉬움 → 짧음 → 출처이고, 공개 자료 문장이 앞의 둘을 못 채우면 버리고 새로 쓴다(새로 쓰는 비율이 높아도 괜찮다).
후보는 공개 자료에서 먼저 모은다: Tatoeba(CC BY 2.0 FR, 일부 CC0), Wiktionary 예문(쉬운 영어판 우선, CC BY-SA 4.0), WordNet(Princeton 라이선스), 그리고 원본 엑셀 45개와 C-022 SENTENCES. 카드 기준(그 뜻으로만 읽힘, 4~10단어 한 문장, 목표 단어나 변화형 정확히 한 번, 쉬운 단어, 아이에게 맞는 내용)을 통과한 후보 중 위 순서로 하나를 고른다. Tatoeba의 한국어 번역은 뜻을 고르는 데만 쓴다. 상업 사전 예문은 쓰지 않고 사이트를 긁어 오지 않는다. 내려받은 원자료는 저장소에 넣지 않는다.
cards/data/examples.json 에 문장마다 src·ref 를 남기고, cards/data/EXAMPLES_LICENSE.md 에 출처·라이선스·저작자 표시를 적는다. P1 부터 하고, 다 못 하면 P1 을 끝낸 데서 멈추고 남은 양을 적는다.
tools/check_examples.py 로 기준을 자동 검사하고, 기계로 판단 못 하는 뜻 맞음·직관성은 표본 200개를 카드 뜻과 나란히 docs/reviews/c025-sample.md 에 뽑는다.
바꾸지 않는 것: 채점·복습 일정·등급·별·박쥐·몬스터 규칙(deck.js, map.js), 저장 형식(예문을 봤는지 기록하지 않는다), 카드 id. 답 버튼 자리·크기 그대로. 새 단어 시간 제한 없음.
화면 확인은 Chromium 1024×768 가로·768×1024 세로 스크린샷으로 한다. 카드의 완료 기준 명령을 모두 실제로 돌린다. 기존 검사를 지우거나 약하게 하지 않고 node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
공개 저장소다: 아이 기록·이름 금지(예문에도 아이·가족 이름을 쓰지 않는다). 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 공개 자료를 내려받지 못하면(네트워크 막힘 등) 그 사실을 카드에 적고, 같은 기준으로 새로 써서 진행한다(출처를 지어내지 않는다).
끝나면 커밋하고 codex/examples 를 push 한다. 보고: 예문 수(P1/P2/P3, 출처별), 새로 쓴 수, 검사 실패 수, 표본 파일, 라이선스 파일, 새 검사 이름, 각 명령 통과 수, 스크린샷 경로, 확인하지 못한 것.
```

## C-024 6단계: 구현 4 (2026-11-29, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다. 구현 1~3과 C-025 예문이 병합돼 있다). 작업 브랜치 codex/run-stages 를 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/ROLLBACK.md, docs/tasks/C-024.md 를 읽는다. "그림 원칙"과 구현 1~3 검토를 확인한 뒤, 맨 아래 "6단계: 구현 4 — 우체통 두더지와 지붕 점프"를 구현한다.
핵심: 마을·몬스터·복습 판의 보통 뜻 고르기 카드 가끔(보물 상자와 같은 무작위 사건 자리, 앞 사건 뒤 6~12장, 두더지·지붕 각각 판당 최대 1번, 무작위 사건 합계 최대 3번, 같은 사건 연달아 없음)이 짧은 장면이 된다. 우체통 두더지는 우체통 셋에서 박쥐가 보기를 하나씩 들고 튀어나오고, 지붕 점프는 굴뚝 셋에 보기가 하나씩 있고 배달부가 누른 굴뚝으로 뛰어 편지를 넣는다. 대상을 누르는 것이 그 보기를 고르는 것이다(run.pick 같은 경로·채점·기록, 보기 내용·순서는 그 카드와 같음). 순서는 박쥐 추격 > 피버 > 무작위 사건.
시간 제한은 없다. 나타나는 움직임이 끝나면 대상 셋은 계속 보이고 아이가 고를 때까지 기다린다. 두더지·지붕은 별·아이템을 더 주지 않는다. 박쥐 시험 판, C-022 새 형식 카드, 새 단어 첫 만남에는 나오지 않는다.
사건 고르기는 events.js 의 별도 난수로 한다(덱의 run.rng 를 쓰지 않는다. 덱이 고르는 카드·보기 순서가 구현 전과 같아야 한다).
그림: 우체통은 지금 게임의 mailbox(필요하면 c024 box-closed/box-open 을 기존 팔레트로 맞춰 같은 물건으로 읽히게), 튀어나오는 생물은 세계의 박쥐 bat-a/b. c024 peek-* 의 주황 생물(귤볼)은 쓰지 않는다. 지붕·굴뚝·점프 효과는 c024 그림, 배달부는 지금의 courier() 렌더러(아이가 입힌 옷·왕짐 그대로)에 c024 동작 효과를 겹친다.
바꾸지 않는 것: 채점·복습 일정·등급·별·박쥐·몬스터 규칙(cards/js/deck.js, map.js), 저장 형식. 새 단어 시간 제한 없음. 추가로 누를 것 0회.
화면 확인은 Chromium 1024×768 가로·768×1024 세로 스크린샷으로 한다. 움직임 줄이기 설정을 지킨다.
카드의 완료 기준 명령을 모두 실제로 돌리고, 구현 3과 같은 조건으로 분당 카드와 두더지·지붕·상자가 실제로 나온 횟수를 재서 카드에 적는다. 기존 검사를 지우거나 약하게 하지 않고 node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
공개 저장소다: 아이 기록·이름 금지. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/run-stages 를 push 한다. 보고: 고친 파일, 새 검사 이름, 각 명령 통과 수, 분당 카드 전후와 사건 횟수, 스크린샷 경로, 확인하지 못한 것.
```

## C-026 (2026-11-29, Sol에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다). 작업 브랜치 codex/playhouse-missions 를 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/ROLLBACK.md, docs/MINIGAMES.md, docs/tasks/C-024.md(그림 원칙, 2단계 설계와 검토), docs/tasks/C-026.md 를 읽고 C-026 을 구현한다.
핵심: 놀이집 일부를 영어 단어의 뜻을 알아야 풀리는 미션으로 바꾼다. 출발점은 네가 만든 docs/reviews/c024-mission.html 의 케이크 짐 싣기(위치 낱말: 메모 문장대로 짐을 실어야 케이크가 무사)와 물길 배달(장소 낱말: 의뢰 순서대로 길을 그어야 배달 성공)이다. 전보국은 이번에 하지 않는다.
영어 낱말은 그 아이가 이미 만난 카드에서만 고르고, 그 단계에 모자라면 그 놀이집은 보통 미니게임으로 연다. 처음에는 영어만 보이고, 같은 판을 두 번 실패하면 핵심 낱말 위에 뜻이 작게 열린다(문장 전체 번역은 없음). 틀린 조건은 그 장면만 실패로 보여 주고, 실은 그대로·그은 길 그대로 고쳐 다시 할 수 있다. 시간 제한 없음, 실패 기록 없음.
미션은 채점·복습 일정·등급·별에 영향을 주지 않는다. 이기면 다른 놀이집처럼 우표 도장, 다시 하면 한 단계 높은 도전판(단계 1~5).
games.js 의 GAME_NAMES·gamePlan 에 두 미션을 더해 대륙 1 뒤쪽 세계부터 놀이집 자리의 대략 1/4~1/3 이 미션이 되게 하고, 기존 미니게임 8종은 그대로 나오게 한다. 배치 표를 카드에 적는다.
그림은 C-024 그림 원칙대로: 있는 그림 먼저(배달부는 courier() 렌더러로 아이의 꾸미기 그대로), 새 그림은 기존 팔레트 색만, 48칸 격자, 세계에 없던 생물 없음. 새 그림은 tools/ 레시피로 만들고 색·구별 검사를 한다.
바꾸지 않는 것: deck.js·map.js 의 채점·일정·등급·별·박쥐·몬스터 규칙, 저장 형식(필요하면 DATA_SAFETY.md 4절을 따르고 카드에 적는다), 기존 미니게임 규칙. 다른 게임을 흉내 내지 않는다.
화면 확인은 Chromium 1024×768 가로·768×1024 세로 스크린샷으로 한다. 움직임 줄이기 설정을 지킨다. 카드의 완료 기준 명령을 모두 실제로 돌린다. 기존 검사를 지우거나 약하게 하지 않고 node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
공개 저장소다: 아이 기록·이름 금지. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/playhouse-missions 를 push 한다. 보고: 고친 파일, 배치 표, 새 검사 이름, 각 명령 통과 수, 단계 1을 처음 푸는 시간·시도 수와 잰 방법, 스크린샷 경로, 확인하지 못한 것.
```

## C-027 1단계 (2026-11-29, Astra에게)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다). 작업 브랜치 codex/lightning-design 을 여기서 만든다.
먼저 docs/WORKLOG.md, docs/tasks/BOARD.md, docs/tasks/C-010.md, docs/tasks/C-024.md(그림 원칙), docs/tasks/C-027.md 를 읽는다.
아이 둘이 쓰는 영어 단어 게임 "단어 배달부"의 번개 집(60초 맞아요/아니에요 판)이 일반 마을 판과 너무 똑같다는 것이 사용자 관찰이다. 음악도 놀이집과 같은 곡이고 그림도 마을 판과 같아서 번개 집만의 특징이 없다.
C-027 의 1단계(설계)만 한다: 개발자 놀이터에서 지금 번개 집을 직접 해 보고, 번개 집의 정체성 안 3~4개(무대·음악·손맛·기록·문제 변주, 카드의 Claude 후보는 출발점일 뿐)를 아이가 보는 것·소리·조작·구현 크기·iPad 부담·광과민 안전과 함께 표로 정리한다. 한 묶음을 추천하고 지금 게임 화면 위에 덧그린 정지 시안(1024×768, 768×1024)과 음악 안(템포·악기·길이·마지막 10초 변화, 가능하면 짧은 미리 듣기 파일, C-010 방식)을 만든다.
설계가 끝나면 카드의 "1단계 설계" 절과 BOARD.md 를 고치고 사용자 확인을 기다리며 멈춘다. 게임 코드(cards/js, cards/css)는 고치지 않는다.
지킬 것: 번개 집은 만난 단어만 쓰고 복습 일정·등급에 영향을 주지 않는다. 열리는 조건과 지금 보상은 그대로(보상 변경 안은 따로 적는다). 그림은 C-024 그림 원칙, 음악은 C-010 방식. 1초에 3번 넘게 번쩍이지 않는다. 다른 게임을 흉내 내지 않는다. 공개 저장소다: 아이 기록·이름 금지.
기존 검사를 지우거나 약하게 하지 않고, node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 추측하지 말고 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/lightning-design 을 push 한다. 보고: 직접 해 본 관찰, 안 표, 추천 묶음과 이유, 시안·음악 파일 경로, 확인하지 못한 것.
```

## C-027 2단계 (2026-11-30, Sol에게. 사용자 확인 뒤)

```text
저장소 memmi47/english-voca, 기준 브랜치 claude/modest-mccarthy-3gadjk(최신을 받는다). 작업 브랜치 codex/lightning 을 여기서 만든다.
먼저 docs/WORKLOG.md, docs/DATA_SAFETY.md, docs/ROLLBACK.md, docs/tasks/C-010.md, docs/tasks/C-024.md(그림 원칙), docs/tasks/C-027.md 를 읽는다. C-027 의 "1단계 설계"(Astra 안 A)와 "1단계 검토와 통합안", "2단계 구현 명세"대로 번개 집을 구현한다.
핵심: A안의 번개 우편 중계소(밤 중계소 테두리, 카드 아래 전송선과 정거장을 지나는 편지, 숫자 남은 시간·맞힌 수·내 최고, 마지막 10초 표식, 144→168 BPM 전용 곡)에 번개 세 가지를 더한다: 정답마다 전송선 띠 안의 작은 번개 줄기, 5연속 정답의 번개 배달(편지가 끝 우체통까지 단번에, 배달 완료 N통), 카드 바깥 밤하늘의 먼 번개(8~12초마다, 마지막 10초는 4~6초). 오답 뜻 후보도 만난 단어에서 고른다.
점수·시간·보상은 바꾸지 않는다(배달 완료는 장면 반응만). 60초, 열리는 조건, 하루 첫 판 아이템, 최고 기록, 복습 일정·등급, 저장 형식, deck.js 는 그대로.
광과민 안전: 번개는 작은 영역에서만, 1초에 3번 넘게 번쩍이지 않고, 화면 전체 밝기를 바꾸지 않는다. 움직임 줄이기 설정에서는 세 번개를 모두 끄고 위치·문구로만 알린다.
그림은 C-024 그림 원칙(배달부는 courier() 렌더러, 기존 심벌 먼저, 새 소품은 기존 팔레트·48칸·#233F3A 외곽선). 곡은 C-010 방식으로 만들고, 늦게 준비되거나 재생할 수 없으면 기존 곡을 쓴다.
화면 확인은 Chromium 1024×768 가로·768×1024 세로 스크린샷으로 한다. 카드의 완료 기준 명령(단위, 브라우저, 시뮬레이션 기준선, check_postal_music)을 모두 실제로 돌리고, 같은 입력 간격으로 60초 응답 수를 지금과 비교해 카드에 적는다. 기존 검사를 지우거나 약하게 하지 않고 node tools/check_sim_baseline.mjs 의 --update 는 쓰지 않는다.
공개 저장소다: 아이 기록·이름 금지. 파일 삭제·git 기록 다시 쓰기·유료 도구 금지. 막히면 카드에 질문을 적고 멈춘다.
끝나면 커밋하고 codex/lightning 을 push 한다. 보고: 고친 파일, 새 검사 이름, 각 명령 통과 수, 60초 응답 수 전후, 번쩍임 간격 측정, 스크린샷·곡 경로, 확인하지 못한 것.
```

