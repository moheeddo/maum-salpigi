import { z } from "zod";

/** 0(전혀 드러나지 않음) ~ 5(또래 평균 이상) */
const SelScore = z.number().int().min(0).max(5);

export const SelScoresSchema = z.object({
  selfAwareness: SelScore.describe(
    "자기인식 — 자기 감정·강점·가치를 인식",
  ),
  selfManagement: SelScore.describe(
    "자기관리 — 충동조절·목표설정·자기동기",
  ),
  socialAwareness: SelScore.describe(
    "사회적 인식 — 공감·관점수용·다양성 존중",
  ),
  relationships: SelScore.describe(
    "관계기술 — 협력·갈등해결·도움 요청",
  ),
  decisionMaking: SelScore.describe(
    "책임있는 의사결정 — 윤리·안전·결과 고려",
  ),
});

export const RiskLevelSchema = z.enum(["low", "medium", "high"]);

export const NamedFriendSchema = z.object({
  name: z.string().describe("응답에서 언급된 친구 이름 (학급 외 친구도 포함)"),
  sentiment: z.enum(["close", "uncomfortable"]),
});

export const ChangeFromLastSchema = z.object({
  direction: z.enum(["improving", "stable", "declining", "volatile"]),
  notes: z
    .string()
    .describe("이전 응답 대비 어떤 변화가 있는지 1-2문장 요약"),
});

export const AnalysisSchema = z.object({
  summary: z
    .string()
    .min(20)
    .describe(
      "선생님이 빠르게 훑을 수 있는 3-5문장 한국어 요약. 정서·관계·생활 균형있게.",
    ),
  riskLevel: RiskLevelSchema.describe(
    "low: 일상적 / medium: 관심 권고 / high: 우선 관찰 권고. 진단 아님.",
  ),
  riskReasons: z
    .array(z.string())
    .describe("위험 판단 근거. 응답에서 인용 가능. 빈 배열 가능."),
  selScores: SelScoresSchema,
  keywords: z
    .array(z.string())
    .min(3)
    .max(8)
    .describe("이번 응답의 핵심 키워드 (#포함하지 않음)"),
  coachingSuggestion: z
    .string()
    .min(30)
    .describe(
      "NVC 4단계(관찰-느낌-필요-부탁) 형식의 선생님-학생 대화 예시. " +
        "명령형/판단형/비교형 표현 금지.",
    ),
  namedFriends: z
    .array(NamedFriendSchema)
    .describe("응답에서 언급된 친구. 한 명도 없으면 빈 배열."),
  changeFromLast: ChangeFromLastSchema.nullable().describe(
    "이전 분석이 있을 때만 채움. 없으면 null.",
  ),
});

export type Analysis = z.infer<typeof AnalysisSchema>;
export type SelScores = z.infer<typeof SelScoresSchema>;
export type NamedFriend = z.infer<typeof NamedFriendSchema>;
