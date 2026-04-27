# 09. Phase 3 진행 기록 (2026-04-27)

본 문서는 Phase 3(AI 분석)의 작업 내용을 기록한다.

## 9.1 Phase 3 목표

학생 응답 제출 시 AI가 자동으로 SEL 5대 역량을 분석하고, NVC 어조의 코칭 제안을 생성한다.
선생님은 학생 카르테에서 분석 결과를 확인하고 코칭 노트를 남길 수 있다.
대시보드는 위험 우선순위 학생을 자동으로 노출한다.

## 9.2 완료된 작업

### 9.2.1 분석 인프라

**zod 스키마** (`lib/ai/schemas.ts`):
- `summary` 3-5문장 한국어 요약
- `riskLevel` low/medium/high
- `riskReasons` 위험 판단 근거 배열
- `selScores` 5대 역량 (자기인식/자기관리/사회적인식/관계기술/의사결정) 각 0-5점
- `keywords` 3-8개
- `coachingSuggestion` NVC 4단계 형식 대화 예시
- `namedFriends` 언급된 친구 + 감정(close/uncomfortable)
- `changeFromLast` 호전/안정/악화/변동 + 비고

**시스템 프롬프트** (`lib/ai/prompts.ts`):
- SEL CASEL 5대 역량 정의
- NVC 4단계(관찰-느낌-필요-부탁) 형식
- 금지 표현 (명령형/판단형/비교형/진단어휘)
- K-CBCL 기반 위험 신호 기준
- 한국 초등 4학년 맥락 명시

**응답 직렬화** (`lib/ai/serialize.ts`):
- 별점 항목은 `★★★☆☆ (3/5)` 형태로
- 섹션 헤더 보존
- 미응답 표시
- 학생 실명 → 가명 ID (예: `학생-5번-a3f7e1`)

### 9.2.2 분석 함수 (`lib/ai/analyze.ts`)

```ts
analyzeResponse(responseId: string): Promise<void>
```

처리 흐름:
1. 응답 + 세션 + 양식 + 학생 정보 한 번에 조회
2. 가명 변환 (실명 노출 금지)
3. 응답을 자연어 문답으로 직렬화
4. 월별 응답이면: 학기초 요약 + 직전 월별 분석 2개를 컨텍스트로 추가
5. `generateObject`로 Claude Sonnet 4.5 호출 (Vercel AI Gateway)
6. analyses 테이블에 upsert
7. namedFriends → relationships 테이블 업데이트 (학급 내 학생과 이름 매칭)

### 9.2.3 비동기 트리거 (`app/student/forms/[sessionId]/actions.ts`)

학생이 폼 제출 → `submitResponse` Server Action에서:
1. response를 isDraft=false로 저장 (즉시 완료)
2. `after()` 헬퍼로 백그라운드 분석 트리거
3. 학생은 즉시 완료 화면으로 이동
4. 분석은 함수 종료 후 별도 실행 (학생 응답 시간 영향 없음)

### 9.2.4 학생 카르테 페이지 (`app/admin/students/[id]/page.tsx`)

**상단 영역**:
- 학생 이름 + 최근 위험 배지
- SEL 5대 역량 레이더 차트 (Recharts) — 1/3 너비
- 코칭 노트 에디터 — 2/3 너비

**시간순 응답 + 분석**:
- 각 응답마다 위험 배지·변화 방향(↗→↘⇅)·제출 시각
- AI 분석 박스(파란색):
  - AI 요약 (3-5문장)
  - 키워드 배지 (#친구, #점심 등)
  - 관찰 권고 사유 (위험이 있을 때만)
  - 대화 제안 (NVC 어조, 이탤릭)
  - 변화 추이 비고
- "🔄 다시 분석" 버튼
- 응답 원문 (펼침/접힘)

### 9.2.5 코칭 노트 (`components/teacher-note-editor.tsx`)

- Client Component, 기본 닫혀있음
- "+ 새 메모" → Textarea로 작성
- 기존 메모 수정/삭제 가능
- 비공개 (선생님만 확인 가능, AI에 전달 안 됨)

### 9.2.6 대시보드 (`app/admin/dashboard/page.tsx`)

**위험 우선순위 알고리즘** (`lib/dashboard/priority.ts`):
```
score = riskWeight + changePenalty
  riskWeight: low=0, medium=5, high=10
  changePenalty: declining=4, volatile=2, stable/improving=0
```
점수 > 0인 학생을 정렬 후 상위 3명.

**대시보드 화면**:
- **외부 상담 기관 배너** (high 위험 학생 있을 때만)
  - 청소년상담복지센터 1388
  - Wee센터·Wee클래스
  - 아동학대 신고 112/129
- **오늘의 우선순위** Top 3 카드
- **미응답 학생** 활성 세션 기준
- 빠른 이동 카드 (학생 카르테/세션/명단)

### 9.2.7 시각화 컴포넌트

- `components/sel-radar.tsx`: SEL 5대 역량 레이더 차트
- `components/risk-badge.tsx`: 위험 레벨 배지 (일상/관심/우선 관찰, 색상 구분)

## 9.3 AI Gateway 연결 검증

`pnpm tsx --env-file=.env.local lib/ai/test-call.ts` (이후 삭제)로 사전 검증:
- 모델: `anthropic/claude-sonnet-4-5`
- zod 스키마 강제 출력 정상
- 한국어 응답 자연스러움 확인
- API 키 인증 OK

## 9.4 보안·프라이버시 적용 사항

| 항목 | 구현 |
|---|---|
| 학생 실명 미전송 | `pseudonymOf(id, classNumber)` → `학생-5번-a3f7e1` |
| API 키 | 환경변수 `AI_GATEWAY_API_KEY`, .env.local에서만 |
| 코칭 노트 비공개 | DB에만 저장, AI 입력에 미포함 |
| 진단 어휘 차단 | 시스템 프롬프트에서 명시 금지 |
| 외부 상담 자동 안내 | high 위험 시 1388·Wee 표시 |

## 9.5 검증 체크리스트

| 항목 | 상태 |
|---|---|
| 타입 체크 (`tsc --noEmit`) | ✓ |
| AI Gateway 호출 성공 | ✓ |
| 모든 라우트 응답 | ✓ |
| 폼 제출 → 백그라운드 분석 | (실 사용 검증 필요) |
| SEL 레이더 차트 렌더링 | (실 사용 검증 필요) |
| 코칭 노트 CRUD | (실 사용 검증 필요) |
| high 위험 시 외부 기관 배너 | (실 사용 검증 필요) |

## 9.6 사용 시나리오

### 학생
1. `/student` 로그인 → 폼 작성·제출
2. **즉시** 완료 화면 표시 (분석은 백그라운드 진행)

### 선생님
1. 30초~1분 후 `/admin/students/[id]` 접속
2. 상단에 SEL 레이더 + 위험 배지
3. 시간순 응답 카드에 AI 요약·키워드·NVC 코칭 제안
4. 코칭 노트로 1:1 상담 메모 기록
5. `/admin/dashboard`에서 우선순위 Top 3 자동 노출

## 9.7 비용 추정 (실측 전)

- 모델: Claude Sonnet 4.5
- 입력 토큰: 시스템(~600) + 사용자(~700~1500) ≈ 평균 1500 → ~$0.0045
- 출력 토큰: ~700 → ~$0.0105
- 응답 1건 분석 ≈ **$0.015 / 회**
- 한 학기 25명 × (학기초 1 + 매월 5) = 150회 ≈ **$2.25 / 학기**

## 9.8 알려진 제약 (Phase 4에서 해소)

- 교우관계 네트워크 그래프 미구현 (data는 relationships 테이블에 저장됨)
- 반 전체 SEL 평균 레이더 차트 미구현
- 키워드 트렌드 워드클라우드 미구현
- PDF 내보내기 미구현 (Phase 5)

---

**작성일**: 2026-04-27
**이전 문서**: [08. Phase2 진행기록](./08-Phase2-진행기록.md)
**다음 단계**: Phase 4 — 교우관계 그래프 + 반 평균 레이더 + 키워드 트렌드
