# DIFFU V0.2 화면 비교와 검증

비교 기준은 V0.1 검수 커밋 `1abac65`이며 로컬 태그는 `v0.2-start`다. 기존 서버와 사용자 DB를 유지했다. V0.2에서 추가한 DB 마이그레이션은 없다.

## 주요 화면 전후 비교

왼쪽은 V0.1, 오른쪽은 V0.2다. 같은 크기의 Chromium 뷰포트와 격리한 데모 계정으로 캡처했다. 회원 홈에서는 질문과 추천 게시물을 먼저 볼 수 있고, 검사 배너는 작은 버튼으로 축소됐다.

![회원 홈 전후 비교](today-mobile.png)

| 화면 | V0.1 모바일 | V0.2 모바일 | V0.1 데스크톱 | V0.2 데스크톱 |
| --- | --- | --- | --- | --- |
| 회원 홈 | [이전](../screenshots/mobile/01-today.png) | [현재](mobile/01-today.png) | [이전](../screenshots/desktop/01-today.png) | [현재](desktop/01-today.png) |
| 그림 검사 | [이전](../screenshots/mobile/02-assessment.png) | [현재](mobile/02-assessment.png) | [이전](../screenshots/desktop/02-assessment.png) | [현재](desktop/02-assessment.png) |
| 투표·비교 | [이전](../screenshots/mobile/03-vote.png) | [현재](mobile/03-vote.png) | [이전](../screenshots/desktop/03-vote.png) | [현재](desktop/03-vote.png) |
| 피드 | [이전](../screenshots/mobile/04-feed.png) | [현재](mobile/04-feed.png) | [이전](../screenshots/desktop/04-feed.png) | [현재](desktop/04-feed.png) |
| 기록 | [이전](../screenshots/mobile/05-journal.png) | [현재](mobile/05-journal.png) | [이전](../screenshots/desktop/05-journal.png) | [현재](desktop/05-journal.png) |
| AI | [이전](../screenshots/mobile/06-ai.png) | [현재](mobile/06-ai.png) | [이전](../screenshots/desktop/06-ai.png) | [현재](desktop/06-ai.png) |
| 프로필 | [이전](../screenshots/mobile/07-profile.png) | [현재](mobile/07-profile.png) | [이전](../screenshots/desktop/07-profile.png) | [현재](desktop/07-profile.png) |
| My People 등록 | [이전](../screenshots/mobile/08-people.png) | [현재](mobile/08-people.png) | [이전](../screenshots/desktop/08-people.png) | [현재](desktop/08-people.png) |

결과 카드와 개발자 미리보기에는 추가 캡처가 있다. [결과 카드 한국어](mobile/09-result.png) · [결과 카드 영어](desktop/09-result.png) · [통계 미리보기 한국어](mobile/10-preview.png) · [통계 미리보기 영어](desktop/10-preview.png)

## 구현 결정

- 검사 시나리오 52개의 ID와 점수를 매기는 축을 각 문항에 명시했다. 문항 ID와 기존 선택지의 방향을 유지한다. 각 축에서 A/B 선택 수와 건너뛴 수를 구분하며 퍼센트의 분모는 A/B 유효 응답 수다. 유효 응답이 0이면 퍼센트를 대시로 표시한다.
- 퀵은 축당 3개 중 2개, 심층은 10개 중 5개를 최소 유효 응답으로 삼았다. 동점이나 최소 미달은 X다. 동점·응답 부족 또는 양쪽 차가 1표 이하이거나 유효 응답의 20% 이하이면 추가 검사를 제안한다. 해당 축마다 첫 검사에 사용하지 않은 두 문항을 제시하고 두 라운드를 합쳐 다시 채점한다. 이는 소셜 서비스용 잠정 분류 규칙이다.
- 검사 결과와 기존 자기보고 성향을 함께 제시한다. 회원의 완전한 4축 결과만 명시적 반영 버튼으로 프로필에 저장한다. 확인을 반복해도 성향 이력이 중복되지 않는다. 과거 문항 정의는 1.0으로 유지하고 새 채점 결과를 2.0으로 기록한다.
- 유형별 캐릭터·별칭·설명 16종을 추가했다. 결과 카드 PNG에 캐릭터와 두 방향의 비율을 담았다. 파일 공유를 지원하면 기기의 공유 창을 사용하고 그 외에는 PNG 저장을 제공한다.
- 문항별 그림은 [자산 설정](../../src/config/assessment-art.ts)에서 A와 B 경로를 개별 지정한다. 이번에 퀵 1·2번에 장면 일러스트 4장을 넣었다. 나머지 문항과 이미지 로드 실패 시에는 기존 그림을 사용한다.
- 피드에 게시물·질문·통계·My People·체크인 카드를 섞었다. 네 종류의 반응은 DB의 현재 선택을 센다. 표시되는 연령대와 성향은 작성자의 공개 범위를 따른다. 추천 점수는 명시적 연령대·성향 선호가 있으면 우선 사용하고, 별도 선호가 없으면 본인의 그룹을 사용한다. 내 또래·비슷한 성향·다른 성향 탭은 각 모드의 기존 공개 조건을 유지한다.
- 통계에서는 My People의 등록 성향 비교를 먼저 표시한다. 그룹별 30명 기준과 공유 링크의 개인 응답 경계는 유지한다. 부족한 그룹은 집계 카드 하나당 안내를 한 번 표시한다. 개발 전용 `/ui-preview`는 별도 예시 데이터를 사용하며 DB를 읽거나 쓰지 않는다.
- 체크인 캐릭터·제목과 기본 성향을 구분하고, 에너지·사회적 상태·기분·서울 기준 날짜에 따라 할 일과 미룰 일을 회전시킨다. 같은 상태를 연속해서 기록해도 다음 날 다른 제안이 나온다.

## 검증

| 범위 | 결과 |
| --- | --- |
| 서비스 테스트 | 격리한 PGlite와 네이티브 PostgreSQL에서 동일한 23개 통과 |
| 브라우저 | 기존 7개와 V0.2 한국어 모바일·영어 데스크톱 흐름 2개 통과. 응답 부족, 추가 검사, 기존 유형과 비교, 명시적 반영, PNG 다운로드, 파일 공유 호출, 키보드 닫기, 배경 스크롤 잠금, 그림 실패 시 대체, 반응 수와 저장 상태를 확인 |
| 타입·번들 | strict TypeScript 검사와 별도 디렉터리의 프로덕션 빌드 통과 |
| 미리보기 격리 | 로컬 개발 모드에서만 예시 표시. 프로덕션 서버에서 홈은 HTTP 200, `/ui-preview`의 한국어·영어 요청은 모두 HTTP 404 |
| 데이터 | 사용자 DB를 대상으로 검수 픽스처를 작성하거나 대량 검사를 실행하지 않았다. 별도 PostgreSQL에서 기존 마이그레이션을 두 번 실행하고 서비스 테스트를 통과했다. |

모바일 검증은 실제 Chromium의 모바일 크기 뷰포트를 사용했다. 실물 iPhone·Android에서 OS 공유 창을 열고 수신 앱에 전송하는 동작은 미검증이다. 유료 API 호출, 실제 Supabase 연결, 광고 활성화, 공개 배포는 수행하지 않았다.
