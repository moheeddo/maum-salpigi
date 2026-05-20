import { redirect } from "next/navigation";
import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import {
  getActiveInitialSession,
  getActiveMonthlySession,
} from "@/lib/sessions/manage";
import { AdminShell, MetaChip } from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { decryptStudents } from "@/lib/crypto/pii";

export default async function StudentsListPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [studentsRaw, activeInitial, activeMonthly] = await Promise.all([
    db
      .select()
      .from(schema.students)
      .where(eq(schema.students.classId, klass.id))
      .orderBy(asc(schema.students.classNumber)),
    getActiveInitialSession(klass.id),
    getActiveMonthlySession(klass.id),
  ]);
  const students = decryptStudents(studentsRaw);

  const activeIds = [activeInitial?.id, activeMonthly?.id].filter(
    Boolean,
  ) as string[];

  const responseRows =
    activeIds.length > 0
      ? await db
          .select({
            studentId: schema.responses.studentId,
            sessionId: schema.responses.sessionId,
            isDraft: schema.responses.isDraft,
          })
          .from(schema.responses)
          .where(
            sql`${schema.responses.sessionId} in (${sql.join(
              activeIds.map((id) => sql`${id}`),
              sql`, `,
            )})`,
          )
      : [];

  const responseMap = new Map<string, Map<string, boolean>>();
  for (const r of responseRows) {
    if (!responseMap.has(r.studentId)) responseMap.set(r.studentId, new Map());
    responseMap.get(r.studentId)!.set(r.sessionId, r.isDraft);
  }

  const sessionLabels: { id: string; label: string }[] = [];
  if (activeInitial) sessionLabels.push({ id: activeInitial.id, label: "학기초" });
  if (activeMonthly)
    sessionLabels.push({
      id: activeMonthly.id,
      label: activeMonthly.monthLabel ?? "이번달",
    });

  return (
    <AdminShell
      crumbs={[
        { href: "/admin/dashboard", label: "대시보드" },
        { label: "학생 카르테" },
      ]}
      title="학생 카르테"
      subtitle={`${klass.name} · ${students.length}명`}
    >
      {students.length === 0 ? (
        <GlassCard className="p-10 text-center space-y-3">
          <p className="text-sm text-ink-soft">
            먼저 학생 명단을 등록해주세요.
          </p>
          <Link
            href="/admin/setup"
            className="text-sm text-amber hover:underline"
          >
            학생 관리로 →
          </Link>
        </GlassCard>
      ) : (
        <ul className="space-y-2 stagger-children">
          {students.map((s) => (
            <li key={s.id}>
              <Link href={`/admin/students/${s.id}`}>
                <GlassCard className="p-4 transition-all duration-500 hover:-translate-y-0.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-haze grid place-items-center text-xs tabular text-ink-soft">
                        {s.classNumber}
                      </span>
                      <span className="font-display text-base text-ink truncate">
                        {s.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {sessionLabels.map((sl) => {
                        const state = responseMap.get(s.id)?.get(sl.id);
                        if (state === undefined) {
                          return (
                            <MetaChip key={sl.id}>
                              {sl.label} · 미응답
                            </MetaChip>
                          );
                        }
                        if (state === true) {
                          return (
                            <MetaChip key={sl.id} tone="amber">
                              {sl.label} · 작성중
                            </MetaChip>
                          );
                        }
                        return (
                          <MetaChip key={sl.id} tone="emerald">
                            {sl.label} · 완료
                          </MetaChip>
                        );
                      })}
                    </div>
                  </div>
                </GlassCard>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
