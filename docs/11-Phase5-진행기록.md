# 11. Phase 5 진행 기록 (2026-04-28)

본 문서는 Phase 5(디자인 리워크 + PDF·백업 + 배포)의 작업 내용을 기록한다.

## 11.1 Phase 5 목표

1. 인터페이스를 **글래스모피즘 디자인 시스템**으로 전면 리워크 (선생님의 책상 위 노트 컨셉)
2. 학생 카르테 PDF 내보내기 (학부모 상담용 요약본 / 선생님 보관용 전체본)
3. 학기말 데이터 백업·삭제, 마스터 PIN 변경
4. Vercel 프로덕션 배포 + 운영 매뉴얼

## 11.2 디자인 리워크

### 11.2.1 디자인 컨텍스트
- `.impeccable.md` 파일 작성 (target audience, tone, motif, 색·타이포·여백 원칙)
- 컨셉: **"선생님의 책상 위 (Teacher's Desk)"**
  - 한국 노트·다이어리 감성 + 2026년 글래스모피즘
  - "AI 분석 도구처럼 보이지 않는, 손글씨 카르테 같은 디지털 인터페이스"

### 11.2.2 디자인 토큰 (`globals.css`)
- 베이스: 따뜻한 화이트 oklch(0.985 0.008 85) 종이톤
- 잉크 블루 oklch(0.32 0.10 250) — 본문·헤딩
- 호박색 oklch(0.74 0.14 75) — 악센트·CTA
- 위험 그라데이션: emerald(low) → amber(medium) → coral(high)
- 순수 검정·순수 흰색 절대 금지, 모두 잉크블루로 미세하게 tinted
- 라이트 모드 기본 (학교 환경)
- mesh gradient 배경 (단색 아님)

### 11.2.3 타이포그래피
- **Pretendard Variable** — 본문·UI (한국어 가독성, 9-10세 학생도 편함)
- **Gowun Batang** — 디스플레이/에디토리얼 (학생 이름, 카르테 제목)
- 금지: Inter, Roboto, Noto Sans, system-ui, monospace를 "기술적 분위기"로 사용
- Fluid type scale (clamp 기반)

### 11.2.4 핵심 컴포넌트
- `GlassCard` — 5가지 톤(default·quiet·amber·coral·emerald)
- `AdminShell` — 선생님 영역 공통 셸 (브레드크럼 + 헤더 + 본문)
- `MetaChip` — 중성·amber·emerald·coral 4톤 라벨 칩
- `RiskBadge` — 일상·관심·우선 관찰 (점등 인디케이터 포함)
- 모든 카드 hover 시 `translateY(-2px)` lift
- 페이지 진입 시 `animate-rise` (480ms cubic-bezier ease-out-quart)
- `stagger-children` — 섹션 안 카드들이 순차적으로 등장

### 11.2.5 리워크된 화면
- 홈 (`/`) — 영어 eyebrow + 한국어 디스플레이 폰트 + 학생/선생님 갈림길
- 학생 로그인 (`/student`) — 글래스 카드, PIN 입력 tabular tracking
- 학생 폼 목록 (`/student/forms`) — 진행 상태 칩, hover lift
- 학생 폼 응답 (`/student/forms/[id]`) — **진행도 바**, 별점 SVG (이모지 → SVG path), 하단 고정 글래스 액션바
- 학생 완료 (`/student/done`) — 6가지 격려 메시지 무작위
- 선생님 로그인 (`/admin`)·첫 설정 (`/admin/setup/init`) — 일관된 PIN 입력 스타일
- 대시보드 — 위험 안내 (high만), 우선순위 Top 3 카드, 미응답 학생 칩, 미니 SEL 레이더 + 키워드 클라우드, 빠른 이동
- 세션 관리 — 두 카드(학기초/매월) 시각화, 지난 세션 리스트
- 학생 관리 — 새 PIN 발급 emerald 알림, 학생 명단 리스트
- PIN 인쇄 — 글래스 카드 격자, 인쇄용 노란 안내
- 학생 카르테 — 시간순 타임라인 (점·점선 디바이더), AI 분석 박스, NVC 인용블록, 변화 추이 칩
- 인사이트 — 교우관계 그래프 (글래스 표면), 반 평균 SEL, 키워드 클라우드

## 11.3 PDF 내보내기 (Phase 5-1)

### 결정: react-pdf 대신 브라우저 print API + print stylesheet
- 의존성 0 추가, 한글 폰트 자동 (브라우저가 처리)
- `@page A4 14mm` 기본 마진
- 글래스·blur·shadow 모두 인쇄 시 제거 → 흰 종이에 검은 잉크
- `print-keep` 클래스로 카드 단위 페이지 분리 방지
- `print:hidden` / `print:p-0` 유틸 활용

### 두 가지 모드
| 모드 | 포함 | 제외 |
|---|---|---|
| `full` (선생님용) | SEL 레이더, AI 요약, 키워드, 위험 사유, NVC 코칭 제안, 코칭 노트 | — |
| `share` (학부모 상담용) | SEL 레이더, AI 요약, 키워드 | 위험 사유, NVC 코칭 제안, 코칭 노트, 응답 원문 |

학부모 상담 시 학생 응답 원문이 노출되지 않도록 의도적 분리.

### 학생 카르테 페이지에서 진입
- 우상단 "PDF 내보내기" 버튼 → `/admin/students/[id]/print` (모드 선택 가능)
- 인쇄 대화상자에서 "PDF로 저장" 가능

## 11.4 학기말 데이터 관리 (Phase 5-2)

### `/admin/admin-tools`

**1) 데이터 백업** — `GET /api/export`
- 학생·세션·응답·분석·코칭 노트·교우관계를 한 JSON으로 다운로드
- 파일명: `masum-{학급명}-{날짜}.json`
- schemaVersion 포함 → 향후 마이그레이션 호환

**2) 마스터 PIN 변경**
- 현재 PIN 검증 후 새 PIN으로 교체
- bcrypt 해시 갱신

**3) 학년말 초기화**
- 안전장치 두 가지: "초기화"라는 텍스트 입력 + 마스터 PIN 재인증
- 학생·세션·응답·분석·코칭 노트·관계 모두 cascade 삭제
- 학급·마스터 PIN·설문 양식은 유지

## 11.5 학생 등록 중복 fix (디자인 리워크 직전 발견)

증상: 학생이 명단에 2번씩 등록됨 (`50건` for 25명).
원인: 사용자가 일괄 등록 버튼을 두 번 누른 듯, DB 레벨 unique 제약 부재.
조치:
1. 중복 행 삭제 SQL (createdAt 가장 오래된 1건만 유지)
2. Drizzle 스키마에 `uniqueIndex("students_class_number_uniq")(classId, classNumber)`
3. `bulkRegisterStudents` 액션에 친절한 충돌 에러 메시지 추가
4. `db:push --force` 적용 완료

## 11.6 빌드·라우트 현황

```
○ (Static)   prerendered as static content
ƒ (Dynamic)  server-rendered on demand

/                          ○
/admin                     ƒ (PIN 로그인)
/admin/dashboard           ƒ
/admin/insights            ƒ
/admin/sessions            ƒ
/admin/setup               ƒ
/admin/setup/init          ƒ (첫 설정)
/admin/setup/print         ƒ (PIN 카드 인쇄)
/admin/students            ƒ
/admin/students/[id]       ƒ (학생 카르테)
/admin/students/[id]/print ƒ (PDF용 학생 카르테)
/admin/admin-tools         ƒ (백업·PIN·초기화)
/api/export                ƒ
/student                   ƒ (PIN 로그인)
/student/forms             ƒ
/student/forms/[sessionId] ƒ (폼 응답)
/student/done              ƒ
```

총 17개 라우트.

---

**작성일**: 2026-04-28
**이전 문서**: [10. Phase4 진행기록](./10-Phase4-진행기록.md)
**다음 단계**: Phase 5-3 마무리 — 운영 매뉴얼 + Vercel 프로덕션 배포
