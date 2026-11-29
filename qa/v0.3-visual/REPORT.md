# DIFFU V0.3 시각 콘텐츠 검수

**퀵 12문항, 심층 40문항, 커뮤니티 9문항, 체크인 3단계에서 모두 실제 웹툰 장면을 표시했다.** 퀵은 친구에게 전화하는 사람과 혼자 산책하는 사람처럼, 같은 상황에서 두 선택이 어떻게 달라지는지 한 화면에서 보여준다.

|영역|그림 적용 질문|그림 적용 선택지|정상 경로에서 아이콘만 표시한 질문|브라우저 검증|
|---|---:|---:|---:|---|
|퀵|12/12|24/24|0|한국어 모바일 및 영어 데스크톱, 12문항 각각 실제 화면 저장|
|심층|40/40|80/80|0|양 언어 각각 40문항 이동 및 80개 이미지 디코딩·대체 텍스트 확인|
|커뮤니티|9/9|18/18|0|양 언어에서 오늘의 질문·지난 질문을 열어 선택지별 경로와 디코딩 확인|
|데일리 체크인|3/3|9/9|0|360×800 화면에서 기분·에너지·함께 있고 싶은 사람을 한국어와 영어로 선택|
|합계|64/64|131/131|0|로컬 WebP 자산|

선택지 ID 131개가 고유 일러스트 127장을 참조한다. 커뮤니티 두 질문은 기존 검사와 같은 행동을 묻기 때문에 4장을 재사용했다. 여기에 질문 대표 이미지 64장, 작은 감정 버튼용 썸네일 3장을 더해 물리적 WebP 파일은 194개다. 선택지 파일의 중앙값은 약 30KB, 최댓값은 약 58KB다. Codex 내장 이미지 생성기로 만들고 로컬에서 잘라 압축했다.

## 실제 화면

- [퀵 12문항 모바일 화면 모음](quick-12.webp) · [V0.2 첫 문항](../v0.2-real-user/screenshots/390/quick-s1-before.png) · [V0.3 같은 문항](screenshots/ko/s1.png)
- [커뮤니티 투표](screenshots/ko/community.png) · [360px 회원 홈](screenshots/ko/home.png) · [감정 선택](screenshots/ko/mood.png) · [에너지 선택](screenshots/ko/energy.png) · [사교 상태 선택](screenshots/ko/social.png)
- [영어 첫 문항](screenshots/en/s1.png) · [영어 커뮤니티 투표](screenshots/en/community.png) · [영어 감정 선택](screenshots/en/mood.png)

|문항|한국어|영어|문항|한국어|영어|
|---|---|---|---|---|---|
|s1|[모바일](screenshots/ko/s1.png)|[데스크톱](screenshots/en/s1.png)|s7|[모바일](screenshots/ko/s7.png)|[데스크톱](screenshots/en/s7.png)|
|s2|[모바일](screenshots/ko/s2.png)|[데스크톱](screenshots/en/s2.png)|s8|[모바일](screenshots/ko/s8.png)|[데스크톱](screenshots/en/s8.png)|
|s3|[모바일](screenshots/ko/s3.png)|[데스크톱](screenshots/en/s3.png)|s9|[모바일](screenshots/ko/s9.png)|[데스크톱](screenshots/en/s9.png)|
|s4|[모바일](screenshots/ko/s4.png)|[데스크톱](screenshots/en/s4.png)|s10|[모바일](screenshots/ko/s10.png)|[데스크톱](screenshots/en/s10.png)|
|s5|[모바일](screenshots/ko/s5.png)|[데스크톱](screenshots/en/s5.png)|s11|[모바일](screenshots/ko/s11.png)|[데스크톱](screenshots/en/s11.png)|
|s6|[모바일](screenshots/ko/s6.png)|[데스크톱](screenshots/en/s6.png)|s12|[모바일](screenshots/ko/s12.png)|[데스크톱](screenshots/en/s12.png)|

## 검증과 한계

- 검사 카드에서 두 그림이 전부 뷰포트 안에 들어오는지, 이미지 디코딩이 성공하는지, 현재 언어의 대체 텍스트와 공통 원본 경로가 일치하는지 확인했다. 기존의 다음 검사 문항 사전 로딩을 유지하고 체크인에서도 다음 단계 이미지를 미리 요청한다. 추가 검사는 같은 문항 ID로 그림을 불러온다.
- 360px 회원 홈에서 보조 질문 그림과 제목이 겹치는 초기 배치를 발견했다. 보조 카드는 그림 아래에 제목을 배치하고 수정 후 다시 촬영했다.
- 4317번 개발 서버에서 추가 촬영하던 중 페이지가 다시 로드되며 검사 모달이 닫혔고 한 차례 `Unexpected end of JSON input`이 기록됐다. 촬영 당시 개발 환경의 재시작·변경과 오류의 인과관계는 확정할 수 없다. [중단된 측정](interrupted-dev-reload.json)을 보존했다. 동일 소스의 독립 서버에서 한국어 12문항을 다시 끝까지 열어 [최종 검수](ko-quick.json)를 완료했다.
- UI 검수는 Chrome의 모바일 뷰포트와 데스크톱에서 했다. 실제 iPhone Safari, Android 실기기, 스크린리더는 미검증이다. 그림을 보고 ‘계획 세우기’와 ‘가능성 상상하기’처럼 추상적인 선택을 대사 없이 구분하는 비율은 실제 이용자 실험이 필요하다.
- 데이터베이스 마이그레이션, 사용자 프로필·점수 계산 방식의 변경은 이번 시각 작업에 포함되지 않는다. 실제 사용자 DB에 쓰기 시나리오를 실행하지 않았다. 4317번에서 한 검사는 게스트로 마지막 문항까지 열어 확인한 것이다. 체크인 저장은 QA 서버에서 실행했다.
- [이미지 명세](../../IMAGE_MANIFEST.json) · [스타일 가이드·전체 생성 프롬프트](../../IMAGE_GENERATION_PROMPTS.md) · [V0.2 독립 사용자 검수](../v0.2-real-user/REPORT.md)

## 최종 회귀 검증

|검증|결과|
|---|---|
|TypeScript · npm run typecheck|PASS, 종료 코드 0|
|Vitest · npm test|PASS, 2개 파일 25개 테스트|
|기존 Playwright · npm run e2e|PASS, 새 QA 서버에서 9개 테스트|
|프로덕션 빌드 · npm run build|PASS, 독립 소스 복사본에서 빌드 성공|
|최종 로컬 홈|4317번 HTTP 200|
