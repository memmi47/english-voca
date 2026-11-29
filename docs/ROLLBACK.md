# 되돌리기: C-024(학습 화면 게임성) 시작 전 버전으로

기준점: 커밋 `5789608` (2026-11-29, 브랜치 `claude/modest-mccarthy-3gadjk`). C-024 게임 코드를 고치기 바로 전 버전이다. 아이 기록은 게임 폴더 밖(`~/Workspace/english-voca/data`)에 있어 코드를 되돌려도 그대로 남는다.

## 1. Claude나 Codex에게 붙여 넣을 프롬프트

```text
저장소 memmi47/english-voca, 브랜치 claude/modest-mccarthy-3gadjk 의 게임 코드를 커밋 5789608 상태로 되돌려 줘.
git revert 로 그 뒤의 커밋을 되돌리는 새 커밋을 만들고(기록 다시 쓰기·force push 금지), 이 브랜치에만 push 한다.
docs/ 아래 기록 문서(WORKLOG, tasks)는 되돌리지 말고 되돌린 이유를 WORKLOG 8절에 한 줄 적는다.
아이 기록 파일과 Mac의 data 폴더는 건드리지 않는다. 그 사이 저장 형식에 새 필드가 생겼다면 옛 버전이 그 필드를 무시하는지 확인해서 알려 준다.
끝나면 단위·브라우저 검사 결과와 Mac에서 실행할 업데이트 명령을 알려 줘.
```

그다음 Mac의 `~/Workspace/english-voca/game` 에서:

```bash
bash tools/update_mac.sh
```

## 2. 급할 때 Mac에서만 잠깐 (저장소는 그대로)

게임 폴더를 기준점으로 잠시 돌린다. 서버는 파일을 바로 내보내므로 iPad에서 새로 고침하면 옛 화면이 된다.

```bash
git -C ~/Workspace/english-voca/game checkout 5789608
```

다시 최신으로 돌아올 때(이 상태에서는 `update_mac.sh`가 실패하므로 먼저 이것부터):

```bash
git -C ~/Workspace/english-voca/game checkout claude/modest-mccarthy-3gadjk
```
