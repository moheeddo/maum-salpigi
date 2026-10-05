import { redirect } from "next/navigation";
import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassRoster, getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import type { SelScores } from "@/lib/ai/schemas";
import { SelRadar } from "@/components/sel-radar";
import { Button } from "@/components/ui/button";
import { PrintTrigger } from "./print-trigger";
import { decryptName } from "@/lib/crypto/pii";
import { decrypt } from "@/lib/crypto/encryption";
import { restoreNames, type ClassmateMini } from "@/lib/ai/redact";

function formatKST(d: Date | string | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

type Mode = "full" | "share";

export default async function StudentPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: Mode }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const mode: Mode = sp.mode === "share" ? "share" : "full";

  const adminSession = await getAdminSession();
  if (!adminSession) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [student] = await db
    .select()
    .from(schema.students)
    .where(
      and(eq(schema.students.id, id), eq(schema.students.classId, klass.id)),
    )
    .limit(1);
  if (!student) redirect("/admin/students");

  const responses = await db
    .select({
      response: schema.responses,
      session: schema.sessions,
      analysis: schema.analyses,
    })
    .from(schema.responses)
    .innerJoin(
      schema.sessions,
      eq(schema.responses.sessionId, schema.sessions.id),
    )
    .leftJoin(
      schema.analyses,
      eq(schema.analyses.responseId, schema.responses.id),
    )
    .where(eq(schema.responses.studentId, student.id))
    .orderBy(asc(schema.responses.submittedAt));

  const submitted = responses.filter((r) => !r.response.isDraft && r.analysis);
  const latest = submitted[submitted.length - 1]?.analysis;

  const studentName = decryptName(student.name);

  // AI 글 속 토큰을 이름으로. 학부모용(share)에서는 다른 아이 이름을 "친구 A·B…"로 가린다.
  const roster = await getClassRoster(klass.id);
  const shareLabels = new Map<string, string>();
  const shareLabel = (c: ClassmateMini) => {
    if (c.id === student.id) return c.name;
    let label = shareLabels.get(c.id);
    if (!label) {
      const i = shareLabels.size;
      label = i < 11 ? `친구 ${"ABCDEFGHIJK"[i]}` : "같은 반 친구";
      shareLabels.set(c.id, label);
    }
    return label;
  };
  const named = (text: string) =>
    restoreNames(text, roster, mode === "share" ? shareLabel : undefined);

  const notesRaw =
    mode === "full"
      ? await db
          .select()
          .from(schema.teacherNotes)
          .where(eq(schema.teacherNotes.studentId, student.id))
          .orderBy(desc(schema.teacherNotes.updatedAt))
      : [];
  const notes = notesRaw.map((n) => ({ ...n, content: decrypt(n.content) }));

  return (
    <main className="min-h-screen bg-white text-ink px-4 sm:px-8 py-6 sm:py-10 print:p-0">
      {/* 컨트롤 바 — 인쇄 시 숨김 */}
      <div className="print:hidden max-w-[720px] mx-auto mb-6 flex items-end justify-between gap-3 flex-wrap">
        <div>
          <Link
            href={`/admin/students/${student.id}`}
            className="text-xs uppercase tracking-[0.18em] text-ink-faint hover:text-ink"
          >
            ← 상담 기록으로 돌아가기
          </Link>
          <h1 className="font-display text-2xl text-ink mt-2">PDF 미리보기</h1>
          <p className="text-sm text-ink-soft mt-1">
            인쇄 대화상자에서 <strong>"PDF로 저장"</strong>을 선택하세요.
          </p>
          <div className="flex gap-2 mt-3">
            <Link
              href={`/admin/students/${student.id}/print?mode=full`}
              className="text-xs px-3 py-1.5 rounded-full bg-haze text-ink-soft hover:bg-amber/15"
              data-active={mode === "full"}
            >
              전체 (선생님용)
            </Link>
            <Link
              href={`/admin/students/${student.id}/print?mode=share`}
              className="text-xs px-3 py-1.5 rounded-full bg-haze text-ink-soft hover:bg-amber/15"
              data-active={mode === "share"}
            >
              학부모 상담 (요약)
            </Link>
          </div>
        </div>
        <PrintTrigger />
      </div>

      {/* 인쇄 영역 */}
      <article className="max-w-[720px] mx-auto space-y-8 print:space-y-6 print:max-w-none">
        {/* 표지 */}
        <header className="border-b border-ink/20 pb-5 print-keep">
          <p className="text-[11px] uppercase tracking-[0.22em] text-ink-faint">
            마음 살피기 · 학생 상담 기록
          </p>
          <h1 className="font-display text-3xl text-ink mt-2">{studentName}</h1>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft mt-2 tabular">
            <span>{klass.name}</span>
            <span>{student.classNumber}번</span>
            <span>{klass.schoolYear}학년도</span>
            <span>발행일 {formatKST(new Date())}</span>
          </div>
          {mode === "share" && (
            <p className="text-xs text-ink-faint mt-3 italic">
              본 자료는 학부모 상담을 위한 요약본입니다. 학생 응답 원문 및
              내부 코칭 노트는 포함되어 있지 않습니다.
            </p>
          )}
        </header>

        {/* SEL 레이더 */}
        {latest && (
          <section className="grid sm:grid-cols-[1fr_1.4fr] gap-6 print:grid-cols-[1fr_1.4fr] print-keep">
            <div>
              <h2 className="font-display text-base text-ink mb-2">
                정서·관계 역량 (SEL)
              </h2>
              <SelRadar
                scores={latest.selScores as SelScores}
                height={220}
              />
            </div>
            <div className="text-sm space-y-2.5 self-center">
              <p className="text-ink-soft leading-relaxed">
                <strong>SEL (Social-Emotional Learning)</strong>은 CASEL이 제안한
                학생의 정서·사회 역량 다섯 가지 — 자기인식, 자기관리, 사회적
                인식, 관계기술, 책임있는 의사결정 — 을 0~5점으로 평가합니다.
              </p>
              <p className="text-ink-faint text-xs leading-relaxed">
                점수는 응답 내용에 드러난 신호를 기반으로 한 참고 지표이며,
                진단이 아닙니다.
              </p>
            </div>
          </section>
        )}

        {/* 응답·분석 타임라인 */}
        {submitted.length === 0 ? (
          <section className="text-sm text-ink-faint">
            아직 제출된 응답이 없어요.
          </section>
        ) : (
          submitted.map(({ response: r, session: s, analysis: a }) => (
            <section
              key={r.id}
              className="space-y-3 border-t border-ink/15 pt-5 print-keep"
            >
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg text-ink">
                  {s.type === "initial"
                    ? "학기초 자기소개"
                    : `${s.monthLabel} 쪽지 상담`}
                </h2>
                <span className="text-xs text-ink-faint tabular">
                  {formatKST(r.submittedAt ?? r.updatedAt)}
                </span>
              </div>

              {a && (
                <>
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">
                    {named(a.summary)}
                  </p>

                  {(a.keywords as string[]).length > 0 && (
                    <p className="text-xs text-ink-soft">
                      <span className="text-ink-faint mr-2">키워드</span>
                      {(a.keywords as string[]).map((k, i) => (
                        <span key={k}>
                          {i > 0 && " · "}
                          <span className="text-amber">#</span>
                          {named(k)}
                        </span>
                      ))}
                    </p>
                  )}

                  {mode === "full" && (a.riskReasons as string[]).length > 0 && (
                    <div className="text-xs">
                      <p className="text-ink-faint mb-1">관찰 권고 사유</p>
                      <ul className="space-y-0.5 text-ink-soft">
                        {(a.riskReasons as string[]).map((rr, i) => (
                          <li key={i}>· {named(rr)}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {mode === "full" && a.coachingSuggestion && (
                    <blockquote className="font-display text-[14px] text-ink leading-relaxed border-l-2 border-amber pl-3 italic whitespace-pre-wrap">
                      {named(a.coachingSuggestion)}
                    </blockquote>
                  )}
                </>
              )}
            </section>
          ))
        )}

        {/* 코칭 노트 — full 모드만 */}
        {mode === "full" && notes.length > 0 && (
          <section className="border-t border-ink/15 pt-5 space-y-3 print-keep">
            <h2 className="font-display text-lg text-ink">선생님 코칭 노트</h2>
            <div className="space-y-3">
              {notes.map((n) => (
                <div key={n.id} className="text-sm space-y-1">
                  <p className="text-[11px] tabular text-ink-faint">
                    {formatKST(n.updatedAt)}
                  </p>
                  <p className="text-ink whitespace-pre-wrap leading-relaxed">
                    {n.content}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 푸터 */}
        <footer className="border-t border-ink/20 pt-4 text-[11px] text-ink-faint leading-relaxed">
          본 자료는 SEL(사회정서학습)·NVC(비폭력대화) 프레임워크 기반의 AI 분석
          참고 자료입니다. 진단을 위한 도구가 아니며, 필요시 청소년상담복지센터
          (1388), Wee센터 등 전문 기관과 상담을 권합니다.
        </footer>
      </article>
    </main>
  );
}
