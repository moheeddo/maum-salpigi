# 08. Phase 2 진행 기록 (2026-04-27)

본 문서는 Phase 2(응답 수집)의 작업 내용을 기록한다.

## 8.1 Phase 2 목표

학생들이 실제로 폼을 작성·제출할 수 있고, 선생님이 원본 응답을 열람할 수 있는 상태까지 완성한다.
AI 분석은 Phase 3에서 추가한다.

## 8.2 완료된 작업

### 8.2.1 세션 관리 화면 (`/admin/sessions`)
- **학기초 자기소개** 폼 활성화 토글 (한 번에 한 세션만 열림)
- **매월 쪽지상담** 세션 열기/닫기 (KST 기준 자동 `YYYY-MM` 라벨)
- 지난 세션 기록 표시 + 세션별 제출/작성중 통계
- 닫힌 세션은 "다시 열기"로 재개 가능

**파일**:
- `app/admin/sessions/page.tsx`
- `app/admin/sessions/actions.ts`
- `lib/sessions/manage.ts` (활성 세션 조회 헬퍼)

### 8.2.2 학생 폼 목록 (`/student/forms`)
- 현재 열려있는 세션 중 미응답·작성중 폼 표시
- 상태 배지: `미응답` / `작성중` / `완료` (Badge)
- 완료된 세션은 회색 처리, 클릭 비활성
- 열린 세션이 없으면 친근한 안내 화면

### 8.2.3 폼 응답 화면 (`/student/forms/[sessionId]`)
- JSON 시드(initial / monthly)에서 질문 자동 렌더링
- **별점 UI** (`☆☆☆☆☆` 감지 → 5개 별 버튼, 호버/클릭 애니메이션)
- 텍스트 영역 (자동 높이)
- **자동 저장** (1.5초 디바운스, `useTransition`)
  - `autoSaveDraft` Server Action 호출
  - 마지막 저장 시각 표시 ("자동 저장됨 · 14:23")
- **명시적 제출 버튼** ("선생님께 보내기")
- 제출 후 `isDraft: false`, `submittedAt` 기록
- 이미 제출된 응답은 읽기 전용 + 비활성

**섹션 그룹화**: 월별 폼은 학교생활/가족생활 섹션 헤더 자동 표시.

**파일**:
- `app/student/forms/[sessionId]/page.tsx`
- `app/student/forms/[sessionId]/form-renderer.tsx` (Client Component)
- `app/student/forms/[sessionId]/actions.ts`
- `lib/sessions/template.ts` (질문 평탄화 헬퍼)

### 8.2.4 제출 완료 화면 (`/student/done`)
- 5가지 격려 메시지 중 무작위 표시
- "다른 폼 보기" / "나가기" 버튼

### 8.2.5 학생 카르테 — 임시 응답 열람

#### `/admin/students` (목록)
- 학생 출석번호순 정렬
- 활성 세션별 응답 상태 배지 (`학기초 완료`, `2026-04 작성중`, `2026-04 미응답`)
- 학생 카드 클릭 → 개별 카르테로 이동

#### `/admin/students/[id]` (개인 페이지)
- 시간순 응답 타임라인 (최신이 위)
- 각 응답마다:
  - 세션 종류·날짜·상태(작성중/제출완료)
  - 모든 질문·답변 원문
  - 별점은 `★★★☆☆ (3/5)` 형식으로 시각화
  - 미응답은 회색 "미응답" 표시
  - 월별은 섹션 헤더 자동 표시 (학교생활/가족생활)
- **상단 안내 배너**: "Phase 3에서 AI 분석·코칭 노트가 추가됩니다"

## 8.3 데이터 흐름

```
학생 폼 작성 (FormRenderer)
       │
       │ onChange → 1.5초 디바운스
       ▼
autoSaveDraft Server Action
       │
       ▼
responses 테이블 (isDraft: true)
       │
       │ 학생이 "선생님께 보내기" 클릭
       ▼
submitResponse Server Action
       │
       ▼
responses 테이블 (isDraft: false, submittedAt 기록)
       │
       ▼
선생님 /admin/students/[id] 에서 즉시 확인 가능
```

## 8.4 검증 체크리스트

| 항목 | 상태 |
|---|---|
| 타입 체크 (`tsc --noEmit`) | ✓ |
| 새 라우트 200/307 응답 | ✓ |
| 자동 저장 동작 | (실 사용 확인 필요) |
| 별점 UI 키보드 접근성 | ⚠ 향후 화살표 키 지원 추가 검토 |
| 모바일 가로폭 | (실 사용 확인 필요) |

## 8.5 사용 시나리오 (Phase 2 완료 시점)

1. **선생님**:
   1. `/admin` → 마스터 PIN 로그인
   2. `/admin/sessions` → "학기초 폼 열기" 클릭
   3. (필요시) "이번 달 세션 열기" 클릭
2. **학생**:
   1. `/student` → 출석번호 + 4자리 PIN
   2. `/student/forms` → 미응답 폼 카드 클릭
   3. 폼 작성 → 자동 저장 → "선생님께 보내기"
   4. 완료 화면 → 격려 메시지
3. **선생님 확인**:
   1. `/admin/students` → 학생 목록 + 응답 상태
   2. 학생 클릭 → 시간순 응답 카르테 열람

## 8.6 알려진 제약 (Phase 3에서 해소)

- 응답 원문만 보이고 AI 요약·분석 없음
- 위험 신호 자동 감지 없음
- 선생님 코칭 노트 작성 기능 없음
- 변화 추이 차트 없음

---

**작성일**: 2026-04-27
**이전 문서**: [07. Phase1 진행기록](./07-Phase1-진행기록.md)
**다음 단계**: Phase 3 — AI 분석 파이프라인 (Claude Sonnet via Vercel AI Gateway)
