import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is required");
}

// PgBouncer 풀러(-pooler) 뒤에서 동작하므로 prepare:false 유지.
// max:1 은 Fluid Compute 한 인스턴스가 동시 요청 여러 개를 받을 때 모든 쿼리를
// 단일 연결로 직렬화시켜 병목이 된다. 풀러가 실제 연결을 관리하므로 넉넉히 늘린다.
const client = postgres(connectionString, {
  max: 10,
  prepare: false,
  idle_timeout: 20, // 유휴 연결 20초 후 정리 (풀러 연결 누수 방지)
  connect_timeout: 10, // 연결 지연 시 무한 대기 대신 빠르게 실패
});

export const db = drizzle(client, { schema });
export { schema };
