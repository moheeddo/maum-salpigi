import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ─────────────── enums ───────────────
export const surveyTypeEnum = pgEnum("survey_type", ["initial", "monthly"]);
export const riskLevelEnum = pgEnum("risk_level", ["low", "medium", "high"]);
export const sentimentEnum = pgEnum("sentiment", ["close", "uncomfortable"]);

// ─────────────── 학급 (싱글톤) ───────────────
export const classes = pgTable("classes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  schoolYear: integer("school_year").notNull(),
  masterPinHash: text("master_pin_hash").notNull(),
  isOpen: boolean("is_open").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─────────────── 학생 ───────────────
export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    classNumber: integer("class_number").notNull(),
    name: text("name").notNull(),
    pinHash: text("pin_hash").notNull(),
    // 로그인 검증은 pinHash(bcrypt)로 하고, 선생님이 언제든 다시 볼 수 있도록
    // 평문 PIN을 양방향 암호화(이름과 동일 방식)해 보관. 기존 학생은 비어있을 수 있음.
    pinEnc: text("pin_enc"),
    pinResetAt: timestamp("pin_reset_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("students_class_number_uniq").on(t.classId, t.classNumber),
  ],
);

// ─────────────── 설문 양식 ───────────────
export const surveyTemplates = pgTable("survey_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: surveyTypeEnum("type").notNull(),
  title: text("title").notNull(),
  questions: jsonb("questions").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─────────────── 세션 (월별 또는 학기초) ───────────────
export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id, { onDelete: "cascade" }),
  templateId: uuid("template_id")
    .notNull()
    .references(() => surveyTemplates.id),
  type: surveyTypeEnum("type").notNull(),
  monthLabel: text("month_label"),
  isOpen: boolean("is_open").notNull().default(true),
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  closedAt: timestamp("closed_at"),
});

// ─────────────── 응답 ───────────────
export const responses = pgTable(
  "responses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    answers: jsonb("answers").notNull(),
    isDraft: boolean("is_draft").notNull().default(true),
    submittedAt: timestamp("submitted_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("responses_student_idx").on(t.studentId, t.submittedAt)],
);

// ─────────────── AI 분석 결과 ───────────────
export const analyses = pgTable("analyses", {
  id: uuid("id").primaryKey().defaultRandom(),
  responseId: uuid("response_id")
    .notNull()
    .unique()
    .references(() => responses.id, { onDelete: "cascade" }),
  summary: text("summary").notNull(),
  riskLevel: riskLevelEnum("risk_level").notNull(),
  riskReasons: jsonb("risk_reasons").notNull().default(sql`'[]'::jsonb`),
  selScores: jsonb("sel_scores").notNull(),
  keywords: jsonb("keywords").notNull().default(sql`'[]'::jsonb`),
  coachingSuggestion: text("coaching_suggestion").notNull(),
  changeFromLast: jsonb("change_from_last"),
  modelVersion: text("model_version").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─────────────── 선생님 비공개 코칭 노트 ───────────────
export const teacherNotes = pgTable(
  "teacher_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("teacher_notes_student_idx").on(t.studentId, t.updatedAt)],
);

// ─────────────── 교우관계 (그래프용) ───────────────
export const relationships = pgTable(
  "relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fromStudentId: uuid("from_student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    toName: text("to_name").notNull(),
    toStudentId: uuid("to_student_id").references(() => students.id, {
      onDelete: "set null",
    }),
    sentiment: sentimentEnum("sentiment").notNull(),
    monthLabel: text("month_label").notNull(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("relationships_month_idx").on(t.monthLabel, t.sentiment)],
);

// ─────────────── 타입 export ───────────────
export type Class = typeof classes.$inferSelect;
export type NewClass = typeof classes.$inferInsert;
export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;
export type SurveyTemplate = typeof surveyTemplates.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Response = typeof responses.$inferSelect;
export type Analysis = typeof analyses.$inferSelect;
export type TeacherNote = typeof teacherNotes.$inferSelect;
export type Relationship = typeof relationships.$inferSelect;
