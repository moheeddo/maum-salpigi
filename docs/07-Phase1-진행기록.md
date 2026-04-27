# 07. Phase 1 진행 기록 (2026-04-27)

본 문서는 Phase 1(기반 구축)의 실제 작업 내용과 결정 사항을 기록한다.

## 7.1 완료된 작업

### 7.1.1 Next.js 16 프로젝트 초기화
- 명령: `pnpm create next-app@latest .`
- 옵션: TypeScript, Tailwind v4, App Router, ESLint, Turbopack, src 디렉토리 미사용
- 결과: Next.js 16.2.4 + React 19.2.4 + Tailwind 4.2.4

### 7.1.2 의존성 설치

| 카테고리 | 패키지 |
|---|---|
| DB | `drizzle-orm`, `postgres`, `dotenv` |
| Dev | `drizzle-kit`, `tsx` |
| AI | `ai`, `@ai-sdk/anthropic` (실제 호출은 AI Gateway 경유 예정) |
| 인증 | `bcryptjs` |
| UI | `shadcn` (`radix` base, `nova` preset), `recharts` |
| 검증 | `zod` |

### 7.1.3 shadcn/ui 컴포넌트 추가
- button, input, label, card, badge, separator, dialog, sonner

### 7.1.4 Drizzle 스키마 작성 (`/lib/db/schema.ts`)

8개 테이블:
1. `classes` (학급 싱글톤)
2. `students`
3. `survey_templates` (initial / monthly)
4. `sessions` (월별 또는 학기초)
5. `responses`
6. `analyses`
7. `teacher_notes`
8. `relationships`

마이그레이션 파일: `/drizzle/0000_lowly_valeria_richards.sql`

### 7.1.5 시드 스크립트 (`/lib/db/seed.ts`)
- `/docs/*.json` 두 파일을 `survey_templates`에 적재
- 별점 항목(`☆☆☆☆☆`) 자동 감지 → `type: "rating", max: 5` 메타데이터 추가
- type별 1건만 유지 (멱등성)

### 7.1.6 인증 (PIN 기반)

#### 학생 (4자리 PIN)
- `app/student/page.tsx`: 출석번호 + PIN 로그인 폼
- `app/student/actions.ts`: `loginStudent`, `logoutStudent`
- 메시지 톤: 4학년 친화적 (이모지 사용, 짧은 문장)

#### 선생님 (8자리 마스터 PIN)
- `app/admin/page.tsx`: 마스터 PIN 로그인
- `app/admin/setup/init/page.tsx`: 첫 실행 시 학급명 + 학년도 + 마스터 PIN 설정
- `app/admin/dashboard/page.tsx`: 임시 대시보드 (Phase 4에서 채울 예정)

#### 보안 헬퍼
- `lib/auth/pin.ts`: bcrypt(plain + pepper) 해시, PIN 검증, PIN 생성·유효성
- `lib/auth/session.ts`: HMAC-SHA256 서명된 쿠키 세션 (admin / student 분리)

### 7.1.7 환경설정
- `.env.example` 작성 (`DATABASE_URL`, `MASTER_PIN_PEPPER`, `AI_GATEWAY_API_KEY`)
- `.gitignore`에서 `.env.example`은 트래킹 허용

## 7.2 디렉토리 구조 (Phase 1 완료 시점)

```
/Users/dohan/aisangdam/
├── app/
│   ├── admin/
│   │   ├── actions.ts            # 선생님 로그인
│   │   ├── dashboard/page.tsx    # 임시 대시보드
│   │   ├── page.tsx              # 마스터 PIN 입력
│   │   └── setup/init/
│   │       ├── actions.ts
│   │       └── page.tsx          # 첫 실행 설정
│   ├── student/
│   │   ├── actions.ts            # 학생 로그인
│   │   ├── forms/page.tsx        # 임시 (Phase 2)
│   │   └── page.tsx              # 학번+PIN 입력
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                  # 홈 (학생/선생님 갈림길)
├── components/ui/                # shadcn (8개)
├── docs/                         # 본 문서들 + JSON 시드
├── drizzle/
│   └── 0000_lowly_valeria_richards.sql
├── lib/
│   ├── auth/
│   │   ├── class.ts              # 학급 싱글톤 헬퍼
│   │   ├── pin.ts                # bcrypt + PIN 검증
│   │   └── session.ts            # HMAC 쿠키 세션
│   └── db/
│       ├── client.ts             # drizzle 클라이언트
│       ├── schema.ts             # 테이블 정의
│       └── seed.ts               # 시드 스크립트
├── .env.example
├── drizzle.config.ts
├── package.json
└── tsconfig.json
```

## 7.3 검증

- `tsc --noEmit`: 타입 에러 없음 ✓
- Drizzle 마이그레이션 SQL 생성 성공 ✓
- shadcn 컴포넌트 8개 정상 추가 ✓

## 7.4 사용자 액션 필요 (Phase 1-6)

다음 작업은 사용자 승인·계정이 필요해 AI 단독으로 진행할 수 없음.

### 1) Vercel 프로젝트 링크
```bash
vercel link
```
- Vercel 계정 로그인 (없으면 https://vercel.com 에서 가입)
- 새 프로젝트 또는 기존 프로젝트 선택

### 2) Neon Postgres 마켓플레이스 추가
- Vercel 대시보드 → 프로젝트 → Storage → Browse Marketplace
- Neon 선택 → 무료 티어로 추가 → DATABASE_URL 자동 주입

### 3) AI Gateway 키 발급
- https://vercel.com/ai-gateway 접속
- API 키 발급 → Vercel 환경변수 `AI_GATEWAY_API_KEY` 등록

### 4) 마스터 PIN Pepper 설정
- 32자리 이상의 임의 문자열을 생성:
  ```bash
  openssl rand -hex 32
  ```
- Vercel 환경변수 `MASTER_PIN_PEPPER`에 등록 (한 번 설정 후 변경 시 기존 PIN 모두 무효화됨)

### 5) 환경변수 로컬 동기화
```bash
vercel env pull .env.local
```

### 6) 데이터베이스 마이그레이션 + 시드
```bash
pnpm db:push    # 또는 db:migrate
pnpm db:seed
```

### 7) 로컬 실행
```bash
pnpm dev
```
- `http://localhost:3000` 접속
- `/admin/setup/init` 자동 리다이렉트 → 마스터 PIN 설정

## 7.5 Phase 1 완료 기준 점검

| 기준 | 상태 |
|---|---|
| `pnpm dev`로 로컬 서버 실행 가능 | 환경변수 설정 후 ✓ |
| `/admin/setup/init`에서 마스터 PIN 설정 가능 | ✓ (코드 완성) |
| 선생님이 학생 명단 등록 + PIN 발급 가능 | ⚠ Phase 1-7로 분리 (다음 단계) |
| 학생이 학번+PIN 로그인 가능 | ✓ (코드 완성) |
| `survey_templates` 시드 적재 | ✓ (스크립트 완성) |

**Phase 1 잔여 작업**: 학생 명단 등록·PIN 발급·재발급 화면 (`/admin/setup`). Phase 2 시작 전에 마무리 예정.

---

**작성일**: 2026-04-27
**다음 단계**: 사용자가 Phase 1-6 (Vercel·Neon 프로비저닝)을 진행한 후, 학생 등록 화면 + Phase 2(폼 응답 화면) 시작
