# 빌드 진행 로그

**프로젝트:** 바른발음 (SORI) — AI 기반 아동 조음 홈케어 SaaS
**GitHub:** cheojang/SORI
**브랜치:** main (직접 커밋)
**최종 점검:** 2026-05-25 (전수 감사 후 재작성)

---

## 🎨 디자인 시스템 개편 (2026-12-07 ~ 08)

"옛날 AI 같은" UI(이모지 아이콘·파스텔 그라데이션·둥둥 애니메이션·흰 글씨 버튼)를 걷어냄.
**원칙: 부모에게는 차분한 도구, 아이에게는 그림책.** 기준 문서는 디자인 시스템 artifact "바른발음"
(토큰·컴포넌트 11종·기존 화면 전환 규칙). 값은 `src/app/globals.css` 상단 토큰과 1:1.

- **1단계** 토큰 21개 + Tailwind `@theme` 노출(`bg-apricot`, `text-ink-muted`…), BubbleButton/Card/PastelBadge 교체,
  고정 hex 1,662곳 → 토큰. 주 버튼 = 살구 면 + 진한 글씨(흰 글씨는 대비 1.7:1로 미달이었음). 본문 16px, 최소 13px.
- **2단계** 상단바·하단 탭·알림·아이 선택기 이모지 → lucide 선 아이콘(1.75).
- **3단계** 부모·공개 화면 49개 파일: 이모지 약 400개, 그라데이션, float/bounce 제거. 빈·완료 화면은 소리새(화면당 1회).
  발음 분석 결과 = 목표 소리 sky / 아이 소리 apricot, 4단계 훈련 = 번호 칸.
- **센터·관리자·아이 놀이 화면**도 같은 규칙(아이 화면은 넓은 단색 면·큰 글씨·노란 별 보상, 소리새 움직임만 허용).
- QA: 로컬 Postgres(sori_qa) + 시드 데이터 + 개발용 로그인으로 로그인 후 화면 12종 확인.
  발견 → 복습 화면의 아이 발음 빨간색을 살구색으로 수정.
- 규칙: 새 화면은 hex를 쓰지 말고 토큰만. 이모지 금지(단어 그림 대용 콘텐츠 이모지는 예외).
  흰 글씨는 `apricot`·`sky` 면 위에 금지 → `text-on-apricot`/`text-on-sky`.
- 남은 것: TWA 테마색(#FFFFFF)은 다음 앱 빌드 때 반영.

---

## 🗺️ 버전 2 로드맵 (예정 — 지금 진행 안 함)

### 🌏 일본어 시장 확장 (v2 우선 타깃)

**결정(2026-06-13):** 해외 확장의 **첫 타깃을 일본어로 확정.** 영어는 그 다음(스케일 플레이).

**왜 일본어 먼저인가:**
- 가나=모라 단위 음절문자 → 한글 음절블록 모델과 거의 동일 (영어처럼 철자≠발음 문제 없음)
- 개음절·자음군 거의 없음 → 오류 경우의 수가 작아 단어/패턴 DB 구축이 가벼움
- 일본 소아 조음치료 주요 타깃(さ행·**ら행**·か행·つ) 중 **ら행 유음은 한국어 ㄹ과 동일 문제** → 조음 단면도·훈련 로직 부분 재사용
- 일본어 니치는 영어권 대비 경쟁 낮음, 교육비·앱 결제 문화 강함

**선행 작업(엔진 추상화):** `jamo-analysis.ts`를 언어별 `PhonemeAnalyzer` 인터페이스로 분리 → 일본어(가나/로마자) 분석기를 끼워넣고, 영어(IPA/G2P 발음사전)도 추후 같은 자리에 추가. 이렇게 하면 영어 확장 시 재작업 없음.

**언어 종속(새로 구축 필요):** 단어 DB, 오류 패턴 목록(AI-LOGIC), 조음 단면도, 훈련 팁 — 전부 일본어 전용으로 신규.
**언어 무관(재사용):** 임상 분류 체계(대치·탈락·첨가·왜곡), 4단계 훈련법, 청각폭격, 최소대립쌍, 50회 반복 운동학습, 적응형 난이도, 전체 UX 구조.

---

## 🚀 구글 플레이 출시 준비 (2026-09-17)

**결제 전략 전환:** PG(KCP·한국결제네트웍스) 계약이 인감증명서·등기·카드사 심사 2주 등 외부 행정에 묶여, **구글 플레이 정기결제(Play Billing)를 먼저 오픈**하기로 결정. 웹은 결제창 없이 플레이 스토어 링크만 노출. 포트원/KCP 코드는 `portone-kcp-backup` 브랜치에 보존 후 main에서 제거.

**완료:**
- Play Billing 전체 구현 — `lib/google-play.ts`(공식 SDK), `google-play-activate.ts`(소유자 검증: purchaseToken @unique 최초 등록 방식 — 웹 결제 흐름엔 obfuscatedAccountId가 없음), `api/billing/google-play/verify`, `cron/google-play-sync`(매일 상태 동기화), 해지 API 연동
- DB: `Subscription.playPurchaseToken` 컬럼 + unique 인덱스 적용(Supabase 직접, 2026-09-17)
- 보안 긴급 수정: 프로덕션에 `ALLOW_DEV_LOGIN=1`이 켜져 **비밀번호 없이 임의 이메일 로그인이 가능**했던 취약점 → 프로덕션에서 dev provider 미등록으로 차단. admin2/admin3 관리자 권한 제거(약한 공용 비밀번호). 검증 완료.
- Gemini: 모델 체인을 `GEMINI_MODELS` env로 교체 가능 + `gemini-flash-latest` 최후 안전망 + 실패 모델 건너뛰기(서킷 브레이커). 2.5 계열 종료 대비.
- `twa-manifest.json` 저장소에 추가 (`playBilling` 활성)
- 제출 키트 작성: 데이터 보안 양식 답변(코드 기준), 콘텐츠 등급, 스토어 설명, 그래픽 이미지 1024×500, 스크린샷 4장

**남은 것 (사장님 작업):**
1. Vercel env 삭제: `ALLOW_DEV_LOGIN`, `NEXT_PUBLIC_ALLOW_DEV_LOGIN`
2. Play Console: 구독 상품 `premium_monthly` 생성 → API 액세스 서비스계정 JSON 발급
3. Vercel env 추가: `NEXT_PUBLIC_GOOGLE_PLAY_PRODUCT_ID`, `GOOGLE_PLAY_PACKAGE_NAME`, `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` → Redeploy
4. `twa-manifest.json`의 signingKey를 실제 keystore로 맞춰 `bubblewrap update && build` → 지문이 assetlinks(`A1:67:A3:6F…`)와 일치하는지 확인
5. 내부 테스트 트랙 업로드 → 라이선스 테스터로 결제 검증 → 프로덕션 승격

**리스크:** 대상 연령층 — 아이 놀이 모드·게임·마스코트 때문에 "혼합 대상(성인+13세 미만)" 신고 권고. 광고 SDK 없음이라 Families 정책 부담은 낮음.

---

## 📊 현재 규모 (실측)

| 항목 | 수치 |
|------|------|
| **단어 DB** | **679개** (ㄹ 162, ㅅ 99, ㅈ 61 등 음소별 분포) |
| **최소대립쌍** | **31쌍** (조음 위치/방법/평음·경음·격음 대조) |
| **DB 모델** | **26개** (User, Child, Center, Therapist, Homework 등) |
| **페이지 + API** | **73개** 라우트 |
| **유틸 라이브러리** | **22개** (jamo, gemini, tts, sm2, kst 등) |
| **마이그레이션** | **5개** 적용 완료 + `gender` 필드 db push |

---

## ✅ Phase 1 — 기초 (2026-04-12)

- Prisma 데이터 모델 (User, Child, ErrorRecord, LocalAnalysis, GeminiFeedback, WeakPhoneme, SavedWord)
- 한글 자모 분해 엔진 (`jamo-analysis.ts`) — 초성/중성/종성 분해, 음운변동 20개 패턴
- Gemini Flash 연동 (`gemini-client.ts`) — 언어재활사 페르소나, 4단계 훈련법, parentMessage
- 핵심 API: `/api/error-analysis`, `/api/weak-phonemes`, `/api/saved-words`, `/api/practice-sentences`, `/api/recommendations`, `/api/billing/*`

## ✅ Phase 2 — 화면 (2026-04-13)

- 대시보드, 오답노트, 아이연습 3단계, 복습목록, 성장기록, 설정
- 랜딩 페이지, 구독/결제 (TossPayments)
- 빌드 성공: 25개 페이지 생성

## ✅ Phase 3 — 기능 확장 (2026-04-13 ~ 2026-05-10)

**학습 효과 (SLP 기반)**
- 반복 카운터 (음소당 50회 목표 — 운동학습 원리)
- 청각 폭격 (마운트 직후 단어 일괄 노출)
- 부모 코칭 카드 (`/api/coaching-cards`)
- 최소대립쌍 훈련 (`/dashboard/practice/minimal-pairs`) — 31쌍
- SM-2 망각곡선 복습 (`sm2.ts`, ReviewSchedule 모델)
- PhonemeTemplate 시딩 (4단계 훈련법 DB)
- 글로벌 WordPairCache (Gemini 호출 80%+ 절감)
- 종합 분석 (`/dashboard/answer-note/comprehensive`) — 약점 음소 AI 가이드

**홈/대시보드**
- 활동 캘린더 (홈화면)
- 미션 카드 제거 → 더 깔끔한 UX
- 활동 통계 카드

**회원/계정**
- 이메일 회원가입/로그인 + 이메일 인증(OTP) (`/api/auth/send-verification`)
- 비회원 체험 모드 (GuestUsage 모델, 월 2회)
- 회원 탈퇴 (`/api/auth/delete-account`)
- 아이 사진 등록 (Base64 → Supabase Storage URL로 전환)
- 아이 성별 필드 (남아/여아 토글)

**결제/구독**
- AI 분석 월간 제한 (free 10회, guest 2회 — `usage-limit.ts`)
- 가격 변경 정책 적용
- TossPayments 정식 연동 (`/api/billing/confirm`, `/api/billing/webhook`)

## ✅ Phase 4 — B2B 센터 시스템 (2026-04-21~)

언어치료센터-부모-아이 연결 구조 추가

**DB 모델 추가:** Center, Therapist, CenterChild, TherapistChild, Homework, TherapyNote, Message

**언어치료센터 화면 (`/center`)**
- `/center` 메인
- `/center/children` — 담당 아이 목록
- `/center/homework` — 숙제 발행/관리
- `/center/notes` — 치료 노트

**부모 측 화면 (`/dashboard`)**
- `/dashboard/homework` — 받은 숙제
- `/dashboard/therapy-notes` — 치료 노트 열람
- `/dashboard/child` — 아이 상세

**API**
- `/api/center/*` — 5개 라우트
- `/api/parent/*` — 3개 라우트 (children, homework, notes)
- `/api/therapist/join` — 치료사 가입

> ⚠️ 상태: **현재 비활성화** (UI 진입 경로 없음) — 2단계 정식 출시 예정

## ✅ Phase 5 — 관리자 시스템 (2026-05-14)

**`/admin` 대시보드**
- KPI 카드: 총 회원, 프리미엄 구독, 활성 아이(7일), 무료 회원
- AI 분석 현황: 총 오답, Gemini 호출수, 캐시 히트율
- 신규 가입 스파크라인 (30일)
- 아이 연령대/성별 분포
- 시간대별 / 요일별 사용량 차트
- Top 10: 오류 카테고리, 오류 유형, 약점 음소, 캐시 단어쌍
- 시딩 진행 상태 + 원클릭 실행 버튼
- 공지사항 관리 (`/admin/announcements`)
- 센터 관리 (`/admin/centers`)

**권한:** `ADMIN_EMAILS` 환경변수에 등록된 이메일만

**API**
- `/api/admin/stats` — 통계 집계 (병렬 쿼리, KST)
- `/api/admin/seed-templates` — PhonemeTemplate 시딩
- `/api/admin/seed-word-pairs` — WordPairCache 시딩 (120+)
- `/api/admin/bulk-seed` — 대량 시딩 통합

## ✅ Phase 6 — Google TTS + UX 대개선 (2026-05-25)

### 🎙️ Google Cloud TTS 도입
- `src/lib/google-tts.ts` — Neural2-A 한국어 여성 (속도 0.7, 단어 간 1초)
- `src/app/api/tts/route.ts` — `/api/tts?word=X` + Supabase Storage 캐싱
- `src/lib/useTTS.ts` — 클라이언트 훅 (Google 우선, speechSynthesis 폴백)
- 캐시 버킷: `tts-cache` (Public) — 같은 단어 영구 무료
- 월 100만 자 무료 한도 → 일반 사용량의 1% 미만 사용

### 🔊 음성 통합
- 분석단어 훈련/복습하기: 단어 자동재생 + 🔊 다시 듣기
- 청각 폭격: ▶️ 듣기 시작 버튼 (자동재생 차단 우회)
- 3단계 문장: TTS 제거 + "📖 부모님이 읽어주세요" 안내

### 🛠️ 주요 버그 수정
- 첫 단어 소리 안 남: `useEffect deps`에 `phase` 추가
- React strict mode 이중 마운트: `lastPlayedRef` → `cancelled` 플래그
- Chrome autoplay 차단: 명시적 시작 버튼
- `gemini-2.0-flash` deprecated: 2.5 시리즈로 폴백 갱신

### 📝 문장 생성 강화
- 프롬프트 개선: 좋은/나쁜 예시, 조사/서술어 필수
- `isValidSentence`: 길이/서술어/조사/단어포함 검증
- 검증 실패 시 폴백 템플릿 보충

### 🎨 UX 통일
- 진행바 UX: 🏁 진도 + 🔁 음소 누적 (의미 명확화)
- 복습 중복 제거: 같은 단어 한 번만
- 헤더-탭 sticky 겹침 해소 (`top-[68px] md:top-[60px]`)
- 모든 액션 버튼 `BubbleButton size="lg"` 통일
- 색만 다르게: 주황=메인, 회색=보조

### 🛡️ 관리자 접근성
- 설정 페이지에 "🛡️ 관리자 대시보드" 카드 (관리자에게만 노출)

---

## 📁 핵심 파일 구조

```
src/
├── app/
│   ├── (auth)/                  ← 로그인/회원가입/온보딩
│   ├── page.tsx                 ← 랜딩
│   ├── admin/                   ← 관리자 대시보드 ⭐
│   │   ├── page.tsx             ← KPI/차트/Top 10
│   │   ├── announcements/       ← 공지 관리
│   │   └── centers/             ← 센터 관리
│   ├── dashboard/
│   │   ├── page.tsx             ← 홈 (활동 캘린더)
│   │   ├── answer-note/         ← 오답노트 (발음 분석)
│   │   │   └── comprehensive/   ← 종합 분석 (AI 가이드)
│   │   ├── practice/            ← 분석단어 훈련 ⭐
│   │   │   ├── PracticeClient.tsx  ← 청각폭격 + 메인 (TTS 통합)
│   │   │   ├── review/          ← 복습하기 (SM-2 망각곡선)
│   │   │   └── minimal-pairs/   ← 최소대립쌍
│   │   ├── bookmarks/           ← 복습 목록
│   │   ├── progress/            ← 성장 기록
│   │   ├── settings/            ← 설정 (관리자 카드 포함)
│   │   ├── session/[id]/        ← 세션 상세
│   │   ├── homework/            ← B2B 숙제 (현재 비활성)
│   │   ├── therapy-notes/       ← B2B 치료 노트 (현재 비활성)
│   │   └── child/               ← 아이 상세
│   ├── center/                  ← B2B 센터 측 화면 (비활성)
│   ├── therapist/join/          ← 치료사 가입
│   ├── api/                     ← 50+ API 라우트
│   ├── subscribe/               ← 구독 + 결제 성공
│   ├── privacy/                 ← 개인정보처리방침
│   └── terms/                   ← 이용약관
├── lib/                         ← 22개 유틸 라이브러리
│   ├── jamo-analysis.ts         ← 한글 자모 분석 ⭐
│   ├── word-database.ts         ← 단어 DB 679개 ⭐
│   ├── google-tts.ts            ← Google TTS ⭐ NEW
│   ├── useTTS.ts                ← 클라이언트 음성 훅 ⭐ NEW
│   ├── gemini-client.ts         ← Gemini 클라이언트 + 폴백
│   ├── sm2.ts                   ← SM-2 망각곡선
│   ├── recommendations.ts       ← 단어 추천 (인덱싱)
│   ├── usage-limit.ts           ← 월간 한도 (free/guest)
│   ├── supabase-admin.ts        ← Storage (사진 + 음성)
│   ├── articulation-analysis.ts ← 조음 분석 코어
│   ├── korean-phonetics.ts      ← 한국어 음성학
│   ├── kst-utils.ts             ← KST 시간 유틸
│   ├── lru-cache.ts             ← LRU 캐시
│   ├── rate-limit.ts            ← 요청 속도 제한
│   ├── email.ts                 ← 이메일 발송 (Resend)
│   ├── auth.ts, api-auth.ts, admin-auth.ts, therapist-auth.ts
│   ├── toss-payments.ts         ← TossPayments
│   └── prisma.ts                ← DB 연결
└── components/
    ├── auth/, billing/, child/, dashboard/, progress/, settings/
    └── ui/                      ← BubbleCard, BubbleButton, PastelBadge
```

---

## 🗂️ DB 모델 (26개) — 영역별

**핵심 학습**
- User, Child, PracticeSession, WordRecord
- ErrorRecord, LocalAnalysis, GeminiFeedback
- WeakPhoneme, ReviewSchedule
- SavedWord, PhonemeTemplate
- WordPairCache (글로벌 캐시)

**인증/계정**
- Account, Session, VerificationToken
- GuestUsage (비회원 사용량)

**결제**
- Subscription

**B2B 센터** (현재 UI 비활성)
- Center, Therapist, CenterChild, TherapistChild
- Homework, TherapyNote, Message

**공지**
- Announcement, AnnouncementRead

---

## 🌱 단어 DB 음소별 분포

| 음소 | 단어 수 | 발달 시기 |
|------|--------|----------|
| **ㄹ** | 162개 | 5-6세 (가장 늦게 완성) |
| **ㅅ** | 99개 | 4-5세 |
| **ㅈ** | 61개 | 4-5세 |
| 기타 (ㄱ, ㄴ, ㄷ, ㅂ, ㅁ, ㅎ 등) | 357개 | 2-4세 |
| **합계** | **679개** | |

**최소대립쌍:** 31쌍 (평음↔경음, 평음↔격음, 조음위치, 받침 대조)

---

## ✅ Phase 3 — 대량 시딩 시스템 (2026-04 ~ 05)

**단어쌍 + 발음교정 DB 대량 시딩**
- [x] Python 음운규칙 기반 무비용 시딩 파이프라인 구축
- [x] `scripts/generate_seed_v2.py` — Supabase Management API로 직접 적재
- [x] `scripts/phoneme-combinations.json` — **297개** 음소 오류 패턴 정의
- [x] `scripts/training_templates.py` — SLP 수준 4단계 훈련 템플릿
- 적재 결과: **PhonemeTemplate 297개 + WordPairCache 5,842개**

**음운 패턴 추가**
- [x] ㅅ→ㄸ 경음파열음화 (사과 → 따과)
- [x] ㅊ→ㅌ 기음파열음화 (김치 → 김티)

**단어 DB**
- [x] 311개 → **681개**로 확장

---

## ✅ Phase 4 — 보안·효율성·데이터 정합성 전면 개선 (2026-05)

**보안 강화**
- [x] AUTH_SECRET 플레이스홀더 → 실제 시크릿 교체
- [x] TTS API 인증 + 레이트리밋 (회원 30/분, 게스트 IP 기반)
- [x] 이메일 인증 throttle (IP 3/분, 이메일 5/시간) + 이메일 열거 공격 방지
- [x] 게스트 세션 고유 UUID 격리 (`guest:${uuid}`) — 데이터 혼선 방지
- [x] Supabase RLS 9개 테이블 적용 (`auth.uid()` 기반 행 단위 보안)

**효율성**
- [x] `recalculateWeakPhonemes` 직렬 upsert → `$transaction` 병렬화
- [x] fire-and-forget → `after()` 백그라운드 보장 실행 (서버리스 대응)
- [x] 죽은 쿼리/함수 제거, `deleteMany+create` → `upsert` 전환
- [x] `recommendations.ts` 모듈 로드 시 Map 인덱스 (O(n)→O(1))
- [x] `callWithFallback<T>` 헬퍼로 Gemini 503 폴백 로직 6곳 통합

**데이터 정합성**
- [x] 🚨 jamo-analysis 중성(JUNGSEONG) 치명 버그 수정 — ㅛ/ㅜ/ㅠ/ㅡ/ㅣ 누락 (우유·기린·다리 등 오분해)
- [x] jamo 테이블을 단일 소스로 통합 (korean-phonetics 중복 제거)
- [x] phoneme-combinations 플레이스홀더 데이터 8건 수정 (target==child 오류)
- [x] 테스트용 임시 파일 6개 정리

---

## 🔴 다음 세션에서 할 일

### ✅ 완료 — 단어 데이터베이스 확장
- [x] 681개 → 1000개 → 2000개 달성
- [x] 25+ 카테고리 추가 (한국 전통문화, 음식, 동물, 스포츠, 기술, 우주, 공룡 등)

### 🔥 다음 작업 세션 시작 시 가장 먼저 — DB 마이그레이션 (PC 필요)
- [ ] `git pull origin main` 후 `npx prisma db push` 실행
- 이유: **UserConsent 테이블 생성** (약관 동의 일시 기록 — PR #12, 2026-06-12)
- 실행 전까지는 안전장치로 앱 정상 동작하지만 **동의 수집이 보류됨**
- 실행 후: 로그인 → 동의 기록 없는 회원에게 /consent 1회 표시 → DB 기록 확인

### ⚠️ 사용자 직접 처리 필요 — DB 비밀번호 로테이션
- [ ] Supabase 대시보드에서 DB 비밀번호 교체 (기존 값이 git 이력에 노출됨)
- [ ] 교체 후 `.env.local`의 `DATABASE_URL` 갱신

### 우선순위 1 — 실제 사용자 테스트
- [ ] 부모-아이 시나리오 5분 시연
- [ ] 음성 품질, 속도 만족도
- [ ] 문장 생성 품질 (10개 표본 평가)

### 우선순위 2 — Vercel 배포
- [ ] 환경변수 Vercel에 등록 (DATABASE_URL, AUTH_SECRET, GEMINI_API_KEY, SUPABASE_*, GOOGLE_TTS_API_KEY, ADMIN_EMAILS, GOOGLE_*, KAKAO_*)
- [ ] NEXTAUTH_URL 프로덕션 도메인으로
- [ ] OAuth 콜백 URL 등록
- [ ] 도메인 연결

### 우선순위 3 — PWA
- [ ] `next-pwa` 설치
- [ ] manifest.json (이름, 아이콘, 테마 색)
- [ ] 스플래시/홈스크린 아이콘
- [ ] iOS Safari 홈 추가 + Android 설치 배너
- [ ] Service Worker 오프라인 캐시

### 우선순위 4 — 반응형 디자인 마무리
- [ ] PC (1200px+) 사이드바 + 콘텐츠 2단 (일부 구현됨)
- [ ] 태블릿 (768px) 2컬럼

### 우선순위 5 — 단어 DB 확장 (저우선)
- [ ] 679 → 1000 (음소별 균형 보완)
- [ ] 또는 Gemini 자동 생성 + 검수 파이프라인

### 우선순위 6 — B2B 센터 기능 활성화
- [ ] DB/API/페이지는 다 만들어져 있음
- [ ] 진입 경로 노출 + 흐름 검증

---

## 🔧 기술 이슈 & 해결 이력

| 이슈 | 해결 방법 |
|------|-----------|
| @google/generative-ai 미설치 | `npm install @google/generative-ai` |
| @supabase/supabase-js 미설치 | `npm install @supabase/supabase-js` |
| Prisma 클라이언트 미생성 | `npx prisma generate` |
| Prisma P3018 (기존 테이블 충돌) | `prisma migrate resolve --applied <name>` |
| Supabase 무료 일시중지 | 대시보드에서 Resume |
| Supabase 신형 sb_secret_ 키 | supabase-js v2.105+ 자연 호환 |
| Chrome autoplay 차단 | ▶️ 시작 버튼 + setTimeout 250ms |
| React strict mode 이중 마운트 | `cancelled` 플래그 패턴, ref dedupe 제거 |
| 청각폭격→메인 첫 단어 안 들림 | `useEffect deps`에 `phase` 추가 |
| gemini-2.0-flash 404 | 2.5 시리즈로 폴백 갱신 |
| 헤더와 sticky 탭 겹침 | `top-[68px] md:top-[60px]` 오프셋 |
| 복습 목록 같은 단어 중복 | `targetWord` 기준 Set dedupe |
| 문장 조사/서술어 누락 | `isValidSentence` 검증 + 프롬프트 강화 |
| ADMIN_EMAILS 미설정 | `.env.local` 추가 + 설정 카드 노출 |
| 자모 분석 ㅇ 초성 오판정 | `choseong === 'ㅇ'` → 초성탈락 특수처리 |
| 아이 발음 자동 판정 불가 | 부모가 "잘 됐어요 ✓" 버튼으로 직접 판정 |

---

## ⚙️ 핵심 환경변수 (.env.local)

```bash
# 필수
DATABASE_URL=                    # Supabase PostgreSQL
AUTH_SECRET=                     # NextAuth 비밀키
NEXTAUTH_URL=http://localhost:3000

# AI / 음성
GEMINI_API_KEY=                  # Gemini API
GOOGLE_TTS_API_KEY=              # Google Cloud TTS

# Storage
SUPABASE_URL=                    # Supabase 프로젝트 URL
SUPABASE_SERVICE_ROLE_KEY=       # Storage용 service_role

# OAuth (선택)
GOOGLE_CLIENT_ID= / GOOGLE_CLIENT_SECRET=
KAKAO_CLIENT_ID= / KAKAO_CLIENT_SECRET=

# 결제 (선택)
TOSS_SECRET_KEY=
NEXT_PUBLIC_TOSS_CLIENT_KEY=

# 이메일 (선택, OTP용)
RESEND_API_KEY=
RESEND_FROM=

# 관리자
ADMIN_EMAILS=dev@test.com        # 콤마 구분

# 개발 전용
ALLOW_DEV_LOGIN=1                # 개발자 로그인 활성화
```

---

**마지막 수정:** 2026-06-08 | 단어 2000개 | 음소 패턴 297개 | 하단 내비 줄바꿈 수정 | DB 쿼리 병렬화 | loading.tsx 스켈레톤 추가 ✓
