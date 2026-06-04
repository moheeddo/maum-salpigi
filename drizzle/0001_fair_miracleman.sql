-- 선생님이 학생 PIN을 언제든 다시 볼 수 있도록 평문 PIN을 암호화해 보관하는 컬럼.
-- 기존 학생 행은 NULL (재발급 시 채워짐). 인덱스는 건드리지 않음 (멱등적 컬럼 추가만).
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "pin_enc" text;
