# 마음 살피기 (Maum Salpigi)

> 한국 초등학교 4학년 담임 교사를 위한 학생 정서·관계 코칭 도구.
> 학기초 자기소개와 매월 쪽지상담을 디지털화하고, AI(Claude Sonnet)가 SEL·NVC 관점에서 자동 분석합니다.

🌐 **Live**: [maum-salpigi.vercel.app](https://maum-salpigi.vercel.app)

## 개요

종이로 매달 25장의 쪽지를 나눠주고, 걷고, 읽고, 분류·기록하는 데 시간을 쏟던 일을 디지털화합니다.
선생님은 분석된 결과를 **읽기**만 하고, AI는 학생의 응답을 다음 두 가지 학술 프레임워크로 분석합니다.

- **SEL (Social-Emotional Learning)** — CASEL 5대 역량: 자기인식·자기관리·사회적 인식·관계기술·책임있는 의사결정
- **NVC (Nonviolent Communication)** — 마샬 로젠버그의 비폭력대화 4단계(관찰-느낌-필요-부탁)

진단이 아닌 **참고·코칭** 수준의 분석을 지향하며, 위험 신호 발견 시 청소년상담복지센터 1388·Wee센터 안내가 자동 표시됩니다.

## 기능

### 학생 (모바일 우선)
- 출석번호 + 4자리 PIN으로 로그인
- 학기초 자기소개 22문항 / 매월 쪽지상담 10문항 (별점 + 텍스트)
- 1.5초 디바운스 자동 저장 (네트워크 끊겨도 이어쓰기 가능)
- "솔직하게 써도 괜찮아요. 선생님만 봐요." UX 카피

### 선생님 (데스크탑)
- 8자리 마스터 PIN 로그인
- **대시보드**: 위험·변화 종합 우선순위 Top 3 + 미응답 학생 + 미니 SEL/키워드
- **반 인사이트**: 교우관계 네트워크 그래프 + 반 평균 SEL 레이더 + 키워드 트렌드
- **학생 상담 기록**: 시간순 응답·AI 분석·NVC 코칭 제안·코칭 노트 (AI 글의 친구 토큰은 선생님 화면에서만 이름으로 되돌림)
- **학부모 상담 PDF**: 응답 원문 제외, SEL 레이더와 요약만 담은 요약본
- **학년말 도구**: JSON 백업·마스터 PIN 변경·데이터 초기화

## 기술 스택

| 영역 | 선택 |
|---|---|
| 프레임워크 | Next.js 16 (App Router) + React 19 + TypeScript |
| 스타일 | Tailwind CSS v4, shadcn/ui (radix base) |
| DB | Neon Postgres + Drizzle ORM |
| AI | Claude Sonnet 4.5 via Vercel AI Gateway |
| 차트 | Recharts (레이더), 자체 SVG (교우관계 그래프) |
| 폰트 | Pretendard Variable (본문) + Gowun Batang (디스플레이) |
| 호스팅 | Vercel (icn1 서울 리전) |

## 디자인 시스템

화이트 글래스모피즘 + 한국 노트 감성 — "선생님의 책상 위" 컨셉.
자세한 가이드는 [`.impeccable.md`](./.impeccable.md) 참고.

## 설계 문서

`docs/` 디렉토리에 프로젝트 기획·설계·구현 문서가 시간순으로 누적되어 있습니다 (대학원 제출용).

| 번호 | 문서 |
|---|---|
| 01 | [프로젝트 개요](./docs/01-프로젝트-개요.md) |
| 02 | [요구사항 분석](./docs/02-요구사항-분석.md) |
| 03 | [시스템 설계](./docs/03-시스템-설계.md) |
| 04 | [AI 분석 설계](./docs/04-AI-분석-설계.md) |
| 05 | [개발 계획](./docs/05-개발-계획.md) |
| 06 | [대화 기록](./docs/06-대화-기록.md) |
| 07~11 | Phase 1~5 진행 기록 |
| — | [사용 매뉴얼](./docs/사용-매뉴얼.md) |

## 로컬 실행

```bash
pnpm install
cp .env.example .env.local
# .env.local에 DATABASE_URL, MASTER_PIN_PEPPER, AI_GATEWAY_API_KEY 채우기

pnpm db:push     # 스키마 적용
pnpm db:seed     # 설문 양식 시드 (docs/*.json)
pnpm dev         # http://localhost:3000
```

## 학생 데이터 보호

3단 방어 구조 — 자세한 설계·근거는 [`docs/12-개인정보-보호-조치.md`](./docs/12-개인정보-보호-조치.md).

1. **AI 요청 인코더/디코더** — 학생 응답 본문에 등장하는 학급 명부 이름은 AI로 보내기 전 `친구-N번` 토큰으로 자동 치환. AI 응답을 받은 후 학급 친구 ID로 복원해 그래프에 연결. 모델 제공사 로그/캐시/모니터링에 실명이 노출되지 않음.
2. **DB 컬럼 암호화** — 학생 이름·자유 응답·코칭 노트·교우관계 외부 친구명을 AES-256-GCM으로 암호화 저장. 키(`ENCRYPTION_KEY`)는 Vercel 환경변수에만 보관. DB가 유출돼도 키 없이는 평문 복원 불가.
3. **AI Gateway ZDR** — Vercel AI Gateway 경유로 Claude 호출. Gateway 기본 정책상 **프롬프트·응답이 모델 제공사 서버에 보존되지 않음**(Zero Data Retention).

저장소에 학생 데이터가 포함되지 않도록 `.gitignore`에 JSON 백업·CSV·PDF 패턴이 사전 차단되어 있습니다.

## 라이선스

본 프로젝트는 학술 연구 목적으로 작성되었습니다.

## 만든 사람

- **기획·운영**: 한국 초등학교 4학년 담임 교사
- **개발**: Claude (Anthropic Opus 4.7) 페어 프로그래밍
