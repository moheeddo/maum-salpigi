import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const klass = await getClassSingleton();
  if (!klass) {
    return NextResponse.json({ error: "no class" }, { status: 404 });
  }

  const [students, sessions, responses, analyses, teacherNotes, relationships] =
    await Promise.all([
      db
        .select({
          id: schema.students.id,
          classNumber: schema.students.classNumber,
          name: schema.students.name,
          createdAt: schema.students.createdAt,
        })
        .from(schema.students)
        .where(eq(schema.students.classId, klass.id))
        .orderBy(asc(schema.students.classNumber)),
      db
        .select()
        .from(schema.sessions)
        .where(eq(schema.sessions.classId, klass.id)),
      db
        .select({
          response: schema.responses,
          studentId: schema.students.id,
        })
        .from(schema.responses)
        .innerJoin(
          schema.students,
          eq(schema.responses.studentId, schema.students.id),
        )
        .where(eq(schema.students.classId, klass.id)),
      db
        .select({
          analysis: schema.analyses,
        })
        .from(schema.analyses)
        .innerJoin(
          schema.responses,
          eq(schema.analyses.responseId, schema.responses.id),
        )
        .innerJoin(
          schema.students,
          eq(schema.responses.studentId, schema.students.id),
        )
        .where(eq(schema.students.classId, klass.id)),
      db
        .select()
        .from(schema.teacherNotes)
        .innerJoin(
          schema.students,
          eq(schema.teacherNotes.studentId, schema.students.id),
        )
        .where(eq(schema.students.classId, klass.id)),
      db
        .select()
        .from(schema.relationships)
        .innerJoin(
          schema.students,
          eq(schema.relationships.fromStudentId, schema.students.id),
        )
        .where(eq(schema.students.classId, klass.id)),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    class: {
      id: klass.id,
      name: klass.name,
      schoolYear: klass.schoolYear,
    },
    students,
    sessions,
    responses: responses.map((r) => r.response),
    analyses: analyses.map((a) => a.analysis),
    teacherNotes: teacherNotes.map((n) => n.teacher_notes),
    relationships: relationships.map((r) => r.relationships),
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="masum-${klass.name}-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
