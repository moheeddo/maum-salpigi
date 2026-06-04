# 14. PIN 재열람 · 반복 인쇄 기능

**작성일**: 2026-06-04
**작성자**: 담임 교사 (Claude 페어 프로그래밍)
**요청**: "지금 PIN 카드 인쇄가 한 번밖에 안 되는데, 애들한테 일괄로 나눠주려고 한다. 선생님은 계속해서 PIN을 볼 수 있게, 인쇄도 여러 번 할 수 있게 해줘."

---

## 0. 배경 — 왜 "한 번밖에" 안 됐나

기존 설계(문서 12 개인정보 보호 조치)에서는 학생 PIN을 **`bcrypt` 단방향 해시**로만 DB에 저장했다.
평문 PIN은 어디에도 남기지 않고, 발급 직후 **5분짜리 일회용 쿠키(`lib/auth/flash.ts`)**에 담아 인쇄 페이지로 한 번 넘겨주는 방식이었다.

- 장점: DB가 통째로 유출돼도 학생 PIN을 복구할 수 없음 (최고 수준의 보안)
- 단점(이번 불편): 5분이 지나거나 페이지를 떠나면 PIN 데이터가 사라짐 → 다시 보려면 **재발급(새 PIN)** 외엔 방법이 없음 → 사실상 "인쇄는 발급 직후 1회"

선생님은 학기초에 PIN 카드를 학생들에게 일괄로 나눠줘야 하고, 분실·재출력에 대비해 **언제든 다시 볼 수 있어야** 실용적이다.

## 1. 결정 — 보안 트레이드오프 선택

PIN을 "언제든 다시 볼 수 있게" 하려면 평문을 복구 가능한 형태로 보관해야 한다. 두 안을 두고 선생님이 선택:

| 안 | 내용 | 선택 |
|---|---|---|
| **A. 암호화 저장** | 학생 **이름과 동일한 양방향 암호화(AES-256-GCM, `lib/crypto/encryption.ts`)**로 PIN도 DB에 보관. 선생님은 언제든 열람·반복 인쇄. | ✅ **채택** |
| B. 인쇄 제한만 완화 | 해시 저장 유지, 쿠키 만료만 늘림 | ✗ ("계속 볼 수 있게"를 충족 못함) |

**트레이드오프 (교수님 보고용 명시)**
- 학생 **이름(PII)이 이미 같은 키로 양방향 암호화**되어 저장 중이므로, PIN을 같은 방식으로 보관하는 것은 보안 등급의 **일관성** 측면에서 합리적이다.
- 위험: 암호화 키(`ENCRYPTION_KEY`)가 유출되면 PIN도 복호화 가능. 단, 같은 조건에서 이름도 복호화되므로 **PIN만 추가로 위험해지는 것은 아니다.**
- 로그인 검증은 여전히 **`bcrypt` 해시(`pinHash`)**로 수행한다. 암호화된 `pinEnc`는 "선생님 열람·인쇄 전용"이며 인증에는 쓰지 않는다. (해시 + 암호화 **이중 보관**)

## 2. 구현

| 영역 | 변경 |
|---|---|
| 스키마 | `students` 테이블에 `pinEnc text`(nullable) 컬럼 추가. 기존 학생은 `NULL`. |
| 마이그레이션 | `drizzle/0001_fair_miracleman.sql` — `ALTER TABLE students ADD COLUMN IF NOT EXISTS pin_enc text` (멱등적, 인덱스 미변경) |
| PIN 발급 | `bulkRegisterStudents` / `resetStudentPin` 에서 `pinEnc: encrypt(평문PIN)` 함께 저장 |
| 인쇄 페이지 | `app/admin/setup/print/page.tsx` 를 **flash 쿠키 → DB 조회** 기반으로 재작성. 전체 학생 카드를 항상 표시, **횟수 제한 없이 인쇄 가능.** |
| 학생 관리 | `app/admin/setup/page.tsx` 각 학생 행에 PIN 표시. 기본 `••••` 가림 + 클릭 시 열람 토글(`pin-reveal.tsx`). |
| 기존 학생 | `pinEnc`가 `NULL`인 학생은 목록·인쇄에서 "새 PIN 필요"로 안내. **"새 PIN" 한 번 누르면** 암호화 저장되어 이후 열람·인쇄 가능. |
| 안내 문구 | "이 화면을 떠나면 다시 볼 수 없어요" 류의 (이제 거짓이 된) 경고를 "언제든 다시 볼 수 있어요"로 정정. |

### 신규/수정 파일
- `lib/db/schema.ts` (컬럼 추가)
- `app/admin/setup/actions.ts` (발급 시 암호화 저장, flash 제거)
- `app/admin/setup/print/page.tsx` (DB 기반 재작성)
- `app/admin/setup/page.tsx` (PIN 열람 토글 연결)
- `app/admin/setup/pin-reveal.tsx` (신규, 클라이언트 토글 컴포넌트)
- `drizzle/0001_fair_miracleman.sql` (신규 마이그레이션)

> `lib/auth/flash.ts` 는 더 이상 사용처가 없으나(향후 단발성 메시지용으로 재활용 가능) 삭제하지 않고 남겨둠.

## 3. 배포 순서 (중요)

`pinEnc` 컬럼이 DB에 없는 상태에서 새 코드가 배포되면 학생 등록/조회 시 런타임 오류가 난다. 반드시 **DB 먼저, 코드 나중** 순서로:

1. **DB에 컬럼 추가** — 아래 중 하나
   - SQL 직접(가장 안전, 멱등): `ALTER TABLE students ADD COLUMN IF NOT EXISTS pin_enc text;`
   - 또는 `pnpm db:push` (schema ↔ DB 비교 후 적용)
2. 코드 커밋 & push → Vercel 자동 배포
3. 기존 학생은 학생 관리에서 "새 PIN"을 눌러 PIN 카드에 다시 나타나게 함

## 3-1. 추가 요청 — 기존 학생 일괄 재발급 (2026-06-04)

**요청**: "기존 학생들 PIN 일괄 재발급해줘."

배포 시점에 이미 등록돼 있던 학생 25명은 `pinEnc`가 `NULL`이라 화면에서 PIN을 다시 볼 수 없었다. 이들을 한 번에 새 PIN으로 발급하는 기능 추가.

| 사항 | 결정 |
|---|---|
| 실행 위치 | **앱 server action**(`reissueMissingPins`)으로 처리. 로컬에서 DB에 직접 쓰면 프로덕션 암호화 키(`ENCRYPTION_KEY`)·페퍼(`MASTER_PIN_PEPPER`) 불일치 위험이 있어, **프로덕션 런타임에서 올바른 키로** 해시·암호화하도록 함. |
| 대상 | `pinEnc IS NULL`인 학생만. 이미 암호화 PIN이 있는 학생은 건드리지 않음. |
| UI | 학생 관리 상단에 안내 카드 + `🔄 N명 PIN 일괄 재발급` 버튼(`reissue-button.tsx`). 파괴적 작업이라 `window.confirm`으로 확인. |
| 실행 후 | 재발급 → `/admin/setup/print` 로 이동해 바로 인쇄. |
| 주의 | 재발급 시 **기존 PIN 즉시 무효화** → 학생들에게 새 PIN 재배포 필요. |

신규/수정: `app/admin/setup/actions.ts`(`reissueMissingPins`), `app/admin/setup/reissue-button.tsx`(신규), `app/admin/setup/page.tsx`(안내 카드/버튼).

## 4. 검증

- `npx tsc --noEmit` 통과
- 신규/수정 파일 ESLint 깨끗 (나머지 경고는 기존 파일의 기존 이슈)
- 외부 DB(Neon)는 샌드박스 네트워크 차단으로 로컬에서 직접 적용 불가 → 위 배포 순서로 적용 필요
