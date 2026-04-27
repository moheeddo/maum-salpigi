"use client";

import { useState } from "react";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  saveTeacherNote,
  deleteTeacherNote,
} from "@/app/admin/students/[id]/actions";

type Note = {
  id: string;
  content: string;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type Props = {
  studentId: string;
  notes: Note[];
};

export function TeacherNoteEditor({ studentId, notes }: Props) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <GlassCard className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-base text-ink">선생님 코칭 노트</h3>
          <p className="text-[11px] text-ink-faint mt-0.5">
            비공개 메모 · AI에 전달되지 않음
          </p>
        </div>
        {!adding && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAdding(true)}
            className="bg-white/70"
          >
            + 새 메모
          </Button>
        )}
      </div>

      {adding && (
        <form
          action={async (fd) => {
            await saveTeacherNote(fd);
            setAdding(false);
            setDraft("");
          }}
          className="space-y-2"
        >
          <input type="hidden" name="studentId" value={studentId} />
          <Textarea
            name="content"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            placeholder="이 학생과 어떤 대화를 했는지, 어떤 흐름으로 이어가고 싶은지…"
            className="bg-white/65 border-ink/15"
            autoFocus
          />
          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setAdding(false);
                setDraft("");
              }}
            >
              취소
            </Button>
            <Button type="submit" size="sm" disabled={!draft.trim()}>
              저장
            </Button>
          </div>
        </form>
      )}

      {notes.length === 0 && !adding && (
        <p className="text-sm text-ink-faint py-2">아직 메모가 없어요.</p>
      )}

      <div className="space-y-2.5">
        {notes.map((n) => (
          <NoteItem key={n.id} note={n} studentId={studentId} />
        ))}
      </div>
    </GlassCard>
  );
}

function NoteItem({ note, studentId }: { note: Note; studentId: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.content);

  const updatedDate =
    typeof note.updatedAt === "string" ? new Date(note.updatedAt) : note.updatedAt;
  const date = updatedDate.toLocaleString("ko-KR", {
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  if (editing) {
    return (
      <form
        action={async (fd) => {
          await saveTeacherNote(fd);
          setEditing(false);
        }}
        className="rounded-xl bg-white/65 border border-ink/15 p-3 space-y-2"
      >
        <input type="hidden" name="studentId" value={studentId} />
        <input type="hidden" name="noteId" value={note.id} />
        <Textarea
          name="content"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={4}
          className="bg-transparent border-ink/10"
          autoFocus
        />
        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(false);
              setDraft(note.content);
            }}
          >
            취소
          </Button>
          <Button type="submit" size="sm">
            저장
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="rounded-xl bg-white/55 border border-ink/8 p-3.5 space-y-2">
      <p className="text-sm text-ink whitespace-pre-wrap leading-relaxed">
        {note.content}
      </p>
      <div className="flex items-center justify-between">
        <span className="text-[11px] tabular text-ink-faint">{date}</span>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing(true)}
            className="h-7 px-2 text-xs"
          >
            수정
          </Button>
          <form
            action={deleteTeacherNote}
            onSubmit={(e) => {
              if (!confirm("이 메모를 삭제할까요?")) e.preventDefault();
            }}
          >
            <input type="hidden" name="studentId" value={studentId} />
            <input type="hidden" name="noteId" value={note.id} />
            <Button
              variant="ghost"
              size="sm"
              type="submit"
              className="h-7 px-2 text-xs text-coral hover:text-coral/80"
            >
              삭제
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
