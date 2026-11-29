# DIFFU 프로젝트 명세와 설계 기록

2026-11-29 기준. 제품 요구사항 원문은 아래에 수신한 순서 그대로 보관했다. 원문은 17절의 `guest_vote_res`에서 끝난다. 이후 항목이나 별도 M0/M1 문서의 내용을 추정하지 않았다. 구현 판정과 검수 증거는 [PROJECT_STATUS.md](PROJECT_STATUS.md)에 기록한다.

## 적용 범위

- 저장소는 `sns_diffu/diffu-web`이다. 원문이 이전 DIFFU 요청과 충돌할 때는 마스터 명세 V1.0을 우선한다.
- 함께 수신한 브랜드 설정 범위에는 앱 이름, 워드마크, 슬로건, 설명, 로고·아이콘, 색상, SEO·Open Graph, PWA, 공유 카드, 이메일·알림의 발신 브랜드가 포함된다. 가입 회원의 언어는 프로필에, 게스트 언어는 기기에 저장한다.
- 정책 기본값은 AI 성공 질문 10회, 수동 성향 변경 무료, 통계 최소 30명, 캐시 60초, 성인 가입, 로컬 개발 전용 데모다. 광고·결제는 꺼져 있으며 결제는 V1 범위 밖이다.
- V0.1 Alpha에서는 현행 코드와 로컬 서버를 유지하고 신규 기능을 보류한다. 로컬 기준 커밋, 상태표, 원문 보존, 추천·언어·브랜드·통계·권한·동시성 검수와 모바일·데스크톱 화면 기록을 요청받았다. 실제 Supabase 접속, 유료 모델 호출, 광고 활성화, 공개 배포는 보류한다.

## 채택한 설계 결정

| 영역 | 결정과 근거 |
| --- | --- |
| 실행 환경 | Next.js 단일 앱과 서버 JSON API를 사용한다. 개인 개발 환경에서는 디스크에 저장하는 PGlite로 동작하며 운영용 어댑터는 PostgreSQL과 Supabase Auth를 사용한다. |
| 사용자 경계 | 비공개 스키마에 RLS를 켜고 클라이언트의 직접 접근을 제한한다. 테이블 소유 권한으로 접속하는 서버가 세션에서 사용자 ID를 결정하고 소유자 조건을 적용한다. |
| 일자·언어 | 서비스 날짜는 서울 기준이다. ko/en 문항은 같은 ID와 선택지를 공유한다. 사용자 글과 별칭은 원문으로 보관한다. 언어 메뉴를 쉽게 찾도록 My profile, Profile settings, Language, Appearance와 해당 선택지는 영어로 표시한다. |
| 성향 | 52개 시나리오를 퀵 12개와 심층 40개로 나눈다. 점수는 결정적 규칙을 적용하고 균형인 축은 X로 표시한다. 일일 기분과 장기 성향은 독립적으로 기록한다. |
| 집계 | 투표 당시 연령대와 성향을 저장한다. 첫 선택을 유지한다. 국내 성향 분포를 질문에 대응시킨 시작값과 실제 투표를 결합하며 명확한 대응 지표가 없으면 50/50을 사용한다. 30표 미만이면 새 투표 때마다 시작 가중치가 하나씩 줄어든다. 30표부터 전체 실제 분포를 60초간 캐시한다. 유형·연령별 실제 인원과 비율은 그룹당 30표부터 표시한다. 시작값은 참여 인원에 포함하지 않는다. |
| 집계 데이터 분리 | 데모는 로컬 저장소, 일반 회원은 별도 DB를 사용한다. 알파 검수에서 집계 대상과 캐시에도 출처를 적용했다. 초대 응답은 별도 테이블에 저장한다. |
| 공유와 기록 | 초대 링크는 7일, 링크당 응답은 최대 20개다. 동의한 답변은 링크 소유자가 확인한다. 일기 공개는 확인을 받은 뒤 별개의 게시물을 생성한다. |
| 추천 | 최대 300개 후보를 정렬하고 20개씩 반환한다. 작성자 다양성과 30분 순서 스냅샷을 적용하고 다음 페이지에서도 부정 피드백을 확인한다. 구체적인 신호와 한계는 상태표에 기재했다. |
| AI | MVP 입력 문맥은 사용자가 제출한 한 문장이다. 계정별 성공 횟수와 일일 비용 예약을 분리하고, 유료 요청 자동 재시도는 0회다. 로컬에서는 모의 제공자를 사용한다. |
| 자산·브랜드 | 자체 제작 SVG와 PWA PNG를 로컬에 둔다. 브랜드 식별자는 설정으로 관리하고 통계 테이블·API에는 중립적인 이름을 쓴다. |
| 복구 | 검수 전 Git 태그 `v0.1-alpha-baseline`이 소스 기준점이다. 개인 로컬 DB와 비밀 설정은 Git에 담지 않는다. |

## 수신한 마스터 명세 원문

# DIFFU — Master Project Specification V1.0

This is the complete, self-contained project specification.

It supersedes all previous instructions and brand configurations. No external specification, previous conversation, M0/M1 document or additional link is required.

Continue from the current workspace. Preserve any compatible work already completed.

# 1. ROLE AND OBJECTIVE

Act as a senior full-stack developer, software architect, database engineer, security engineer and consumer product UX designer.

Build a real, working web application. Do not stop at planning, documentation or static mockups.

Make reasonable implementation decisions independently and document them.

The product owner is an experienced IT professional developing this application as an independent business.

# 2. BRAND IDENTITY

- Project name: DIFFU
- Korean name: 디퓨
- English name: DIFFU
- Wordmark: diffu.
- Meaning: Different + You
- Repository name: diffu-web
- Korean slogan: 다른 건 이상한 게 아니야.
- English slogan: Different doesn't mean wrong.

DIFFU is a personality-based anonymous social network that helps people understand themselves and others.

Its most important value is helping users realize that different people can react differently to the same situation, and that being different does not necessarily mean being wrong.

NBTI is the internal personality and daily-state assessment engine, not the public brand.

Create centralized configurations:

- src/config/brand.ts
- src/config/app.ts
- src/config/features.ts

Centralize brand names, slogans, descriptions, colors, logos, favicon, SEO metadata, PWA metadata and sharing-card branding.

Changing the public brand must not require database migrations or modifications to core business logic.

# 3. PLATFORM AND TECHNOLOGY

Initial release:

- Responsive mobile-first web application.
- Initial market: South Korea.
- Support mobile, tablet and desktop browsers.
- Prepare PWA installation.
- No native mobile app development at this stage.

Technology stack:

- Next.js App Router.
- React.
- TypeScript strict mode.
- Tailwind CSS.
- Supabase PostgreSQL.
- Supabase Auth.
- Row Level Security.
- Server-side API architecture.
- Zod or equivalent input validation.
- Vitest and Playwright.
- Version-controlled database migrations.

Use current stable compatible dependencies.

Use a modular monolith architecture.

Do not introduce unnecessary microservices, Kubernetes, Kafka, Redis or complex machine-learning infrastructure.

Keep backend APIs reusable for future native mobile applications.

# 4. LANGUAGE SUPPORT

Support exactly two interface languages:

- Korean: ko, default.
- English: en.

Language selection must be available in user profile settings.

Persist the authenticated user's language preference in the database and guest preferences locally.

Apply language changes immediately.

All UI, menus, assessment questions, answer options, reports, notifications, validation messages, daily guidance and AI responses must follow the selected language.

Centralize translations. Do not hardcode user-facing text throughout React components.

Equivalent Korean and English questions must share the same canonical question ID and option IDs.

Aggregate votes across languages.

Preserve user-generated posts in their original language.

Do not implement automatic post translation or additional languages.

# 5. BUSINESS MODEL

The initial service is completely free.

All manual personality assessments, manual NBTI updates, social features, voting, statistics and personal records are free.

AI-assisted automatic personality updates are available through a free trial of 10 successful user-initiated AI questions per registered account.

The AI quota must be configurable.

After the quota is exhausted, users can continue using manual functionality for free.

Do not implement payment pages, subscriptions, checkout or microtransactions.

Prepare Google AdSense integration behind a disabled-by-default feature flag.

Do not enable real advertisements without approval.

The initial business objective is organic growth, retention and community participation.

# 6. CORE PRODUCT MODULES

DIFFU consists of six connected modules:

1. Discover Me — Visual personality assessment.
2. People Insight — Real personality-group voting statistics.
3. My People — Understand people in my personal life.
4. Social Feed — Personalized anonymous social network.
5. Daily Me — Daily state, journal, horoscope and guidance.
6. My AI — AI conversation and assisted personality updates.

The application must remain useful without any LLM calls and before a large community exists.

# 7. UI AND UX

Create a polished, modern consumer social application.

Do not create a generic enterprise dashboard.

Design direction:

- Warm, clean, intuitive.
- Friendly but not childish.
- Minimal reading.
- Large touch targets.
- Visual storytelling.
- Purple and mint accents.
- Light and dark themes.
- Responsive layout.
- Accessible typography and image alternatives.

Five main navigation tabs:

- 오늘 / Today
- 피드 / Feed
- 기록 / Journal
- AI / AI
- 나 / Me

Make community questions and personality comparisons prominent.

The primary experience should feel like a fun visual social game, not a psychological examination.

# 8. ONBOARDING

Allow users to try the personality test before registration.

Registration fields:

- Anonymous nickname.
- Avatar.
- Adult eligibility.
- Age group.
- Optional existing personality type.
- Optional interests.

Age groups:

- 18–19.
- 20s.
- 30s.
- 40s.
- 50s.
- 60+.

Initially restrict registration to adults.

Support Google OAuth and email authentication when configured.

Date of birth is optional and used only for entertainment features.

Never publicly expose email addresses, exact birth dates, authentication identifiers or real names.

Users control whether their age group and personality type are publicly visible.

# 9. VISUAL PERSONALITY ASSESSMENT

This is a critical product differentiator.

Traditional personality assessments often use abstract or difficult language. DIFFU must instead use simple everyday situations.

Examples:

Question:
갑자기 내일 하루 휴가가 생겼다면?

A. 집에서 혼자 편하게 쉰다.
B. 친구를 만나러 나간다.

Question:
여행 일정이 갑자기 바뀌었다면?

A. 새로운 일정을 먼저 정리한다.
B. 상황에 맞춰 자유롭게 즐긴다.

Requirements:

- One question per screen.
- Two or four illustrated answer cards.
- Tap an answer to advance immediately.
- Visible progress indicator.
- Previous-question navigation.
- Optional skip or situational answer.
- Simple Korean and English wording.
- Balanced illustrations that do not bias answers.
- Original or properly licensed visual assets.
- Optimized local SVG or WebP images.
- Preload the next question's images.
- No per-user AI image generation.

Assessment modes:

- Quick NBTI: 12 questions.
- Deep NBTI: approximately 40 questions.
- Daily Check-in: approximately 3 questions.

Quick assessment results must be labeled preliminary.

Use deterministic, versioned scoring rules.

Do not copy proprietary assessment questions or claim official MBTI certification or scientifically validated diagnostic accuracy.

Allow users to manually correct or select their personality type.

Prepare an original bilingual question bank of at least 50 scenarios.

Keep assessment questions and community voting questions logically distinct.

# 10. NBTI PERSONAL DATA ENGINE

Separate the following layers:

A. Base Personality: relatively stable personality tendencies.

B. Daily State: mood, energy, social preference, motivation and behavioral state.

C. NOW Identity: a daily character label based on A and B.

D. Interests: explicit interests and observed content preferences.

E. Entertainment: horoscope and optional biorhythm.

Never use astrology or biorhythm to modify personality scores.

Do not treat temporary emotions as permanent personality changes.

Store personality history, assessment source, version and observation timestamps.

Manual state and personality updates must be free and must not require LLM calls.

Community poll answers may provide optional self-reflection evidence but must not silently change personality profiles.

# 11. PEOPLE INSIGHT — PRIMARY PRODUCT FEATURE

Create visual community questions based on everyday situations.

Example:

연인이 힘든 일이 있었다고 이야기한다면?

A. 해결책을 함께 찾는다.
B. 우선 공감해 준다.

After the user votes, display:

- Total eligible participant count.
- Absolute vote counts per option.
- Percentages per option.
- The user's own selected answer.
- Distribution across the 16 familiar personality types.
- Age-group breakdown when sufficient data exists.
- Comparisons with My People personality types.
- Latest statistics timestamp.

Use attractive horizontal stacked bar charts.

Users must answer before seeing community results to reduce conformity bias.

Always display actual participant counts alongside percentages.

Clearly distinguish:

- Individual actual answers.
- Personality-group statistics.
- AI-generated explanations.

Never suggest that a personality-group statistic determines a specific individual's behavior.

The purpose is understanding diversity, not reinforcing stereotypes.

Use only real eligible user votes for production statistics.

Synthetic data may exist in local demo mode only and must be clearly labeled.

Support persistent historical questions so answers can accumulate over time.

Prepare three featured questions per day.

# 12. MY PEOPLE

Allow users to privately register people they want to understand.

Example:

- 여자친구 — ENTJ.
- 직장 상사 — ESTJ.
- 친한 친구 — INFP.

Fields:

- User-defined alias.
- Relationship category.
- Optional personality type.
- Avatar icon.

Do not require real names, telephone numbers, email addresses or contact-list uploads.

After answering a community question, automatically display relevant personality-group statistics for the user's registered My People types.

Example:

- My answer: Option B.
- My girlfriend's registered type: ENTJ.
- ENTJ respondents choosing A: actual count and percentage.
- ENTJ respondents choosing B: actual count and percentage.

Explicitly clarify that these are group statistics, not the girlfriend's actual answer.

Allow add, edit and delete.

All My People records are private.

Support sharing individual questions through links so friends and family can answer the same scenario.

Use consent-based actual answer comparisons.

Share links must be expiring, unguessable and revocable.

Guest responses must be protected against abuse and excluded from public personality statistics unless eligible and appropriately verified.

# 13. SOCIAL FEED

Create an anonymous text-first social network.

Users can:

- Write short personal experiences.
- Select topics.
- Optionally attach a personality or daily-state badge.
- Publish under a nickname.
- React.
- Comment.
- Follow.
- Save.
- Report.
- Block or mute.

Reaction types:

- 공감해요 / I relate.
- 나도 그랬어요 / Same here.
- 응원해요 / Cheering for you.
- 토닥토닥 / Sending comfort.

The feed must support multiple card types:

- User post.
- Illustrated community question.
- Question statistics.
- My People insight.
- Daily check-in.
- Future approved advertisement.

Do not create fake community users or fake production activity.

Do not implement private messaging, dating, public popularity rankings or video uploads in V1.

# 14. PERSONALIZED FEED ALGORITHM

Implement a PostgreSQL-based recommendation engine.

First retrieve eligible candidates by:

- Publication status.
- Moderation status.
- User exclusions.
- Block and mute settings.
- Age eligibility.
- Topic preferences.
- Recency.

Then calculate normalized weighted ranking:

- Topic relevance: 25%.
- Explicit and behavioral preferences: 20%.
- Age-group relevance: 15%.
- Current state relevance: 15%.
- Base personality similarity: 10%.
- Recency: 10%.
- Smoothed community reaction quality: 5%.

Use onboarding preferences for new users.

Initially score a bounded candidate set of approximately 200–500 items.

Return approximately 20 items per page.

Use stable cursor pagination and diversity controls.

Prioritize user-selected preferences and negative feedback over engagement maximization.

Feed modes:

- 추천 / For You.
- 내 또래 / My Generation.
- 비슷한 성향 / Similar Personality.
- 다른 성향 / Different Personality.
- 나의 사람들 / My People.
- 최신순 / Latest.

Users can configure preferred age groups, personality types and topics.

Do not introduce vector search initially unless clearly justified.

Prepare an extension point for pgvector.

# 15. TODAY AND JOURNAL

Today screen:

- Current date.
- Current daily NBTI state.
- Daily character title.
- Today To-Do.
- Today Not-To-Do.
- Optional horoscope or biorhythm.
- Manual daily check-in.
- Featured community questions.
- Recommended social posts.

Use deterministic templates for basic guidance.

Daily features must not require an LLM.

Journal:

- Private by default.
- Short text entries.
- Optional emotion tags.
- Date history.
- Edit and delete.
- Explicit user-confirmed social publication.

Keep private journals and public posts in separate database entities.

Never automatically publish or silently rewrite private text.

Entertainment guidance must not be presented as scientific prediction or high-risk professional advice.

# 16. MY AI

Provide optional AI-assisted self-reflection and personality updates.

Example:

User:
오늘 상사에게 하고 싶었던 말을 다 했어. 후련했어.

AI:
Identify possible behavioral observations, ask clarifying questions and suggest an update to daily state or personality information.

The user must be able to confirm, edit or reject the suggestion.

Requirements:

- Server-side LLM provider abstraction.
- Mock provider for local development.
- Configurable model.
- Structured output validation.
- Context size limits.
- Input and output token limits.
- Atomic quota enforcement.
- Idempotency.
- Timeout handling.
- Limited retries.
- Cost accounting.
- Global daily spending cap.
- Manual fallback.

Default free trial: 10 successful questions per registered account.

No payment prompts after quota exhaustion.

Do not send private journal contents to external providers without appropriate consent.

Do not make paid API calls without approval.

# 17. DATABASE

Create version-controlled migrations for these logical entities as required by each milestone:

- profiles
- private_profiles
- personality_profiles
- personality_history
- daily_states
- assessments
- assessment_questions
- assessment_answers
- questions
- question_options
- question_votes
- question_vote_aggregates
- question_share_links
- guest_vote_res