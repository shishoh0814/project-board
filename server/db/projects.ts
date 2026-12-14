import { asc, eq, inArray } from "drizzle-orm";

import type { ProjectInput } from "../../shared/schemas/project";
import type { Project } from "../../shared/types/board";
import type { Db } from "./connect";
import { assignments, members, milestones, projects } from "./schema";

export type SaveResult =
  | { ok: true; id: number }
  | { ok: false; reason: "not_found" | "conflict" | "unknown_member" };

type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];

export function listProjects(db: Db, id?: number): Project[] {
  const rows = db
    .select()
    .from(projects)
    .where(id === undefined ? undefined : eq(projects.id, id))
    .orderBy(asc(projects.startDate), asc(projects.id))
    .all();
  const ids = rows.map((row) => row.id);
  const assignmentRows = db
    .select()
    .from(assignments)
    .where(inArray(assignments.projectId, ids))
    .orderBy(asc(assignments.startDate), asc(assignments.id))
    .all();
  const milestoneRows = db
    .select()
    .from(milestones)
    .where(inArray(milestones.projectId, ids))
    .orderBy(asc(milestones.date), asc(milestones.id))
    .all();

  return rows.map(({ archivedAt, ...row }) => ({
    ...row,
    isArchived: archivedAt !== null,
    assignments: assignmentRows
      .filter((item) => item.projectId === row.id)
      .map(({ projectId: _, ...item }) => item),
    milestones: milestoneRows
      .filter((item) => item.projectId === row.id)
      .map(({ projectId: _, ...item }) => item),
  }));
}

function membersExist(tx: Transaction, input: ProjectInput): boolean {
  const ids = [...new Set([input.ownerId, ...input.assignments.map((item) => item.memberId)])];
  return (
    tx.select({ id: members.id }).from(members).where(inArray(members.id, ids)).all().length ===
    ids.length
  );
}

function replaceChildren(tx: Transaction, projectId: number, input: ProjectInput) {
  tx.delete(assignments).where(eq(assignments.projectId, projectId)).run();
  tx.delete(milestones).where(eq(milestones.projectId, projectId)).run();
  if (input.assignments.length > 0) {
    tx.insert(assignments)
      .values(input.assignments.map((item) => ({ ...item, projectId })))
      .run();
  }
  if (input.milestones.length > 0) {
    tx.insert(milestones)
      .values(input.milestones.map((item) => ({ ...item, projectId })))
      .run();
  }
}

function toColumns(input: ProjectInput, editorId: number, archivedAt: string | null) {
  const now = new Date().toISOString();
  return {
    name: input.name,
    startDate: input.startDate,
    endDate: input.endDate,
    ownerId: input.ownerId,
    redmineUrl: input.redmineUrl,
    githubUrl: input.githubUrl,
    archivedAt: input.isArchived ? (archivedAt ?? now) : null,
    updatedAt: now,
    updatedBy: editorId,
  };
}

export function createProject(db: Db, input: ProjectInput, editorId: number): SaveResult {
  return db.transaction((tx) => {
    if (!membersExist(tx, input)) return { ok: false, reason: "unknown_member" };
    const { id } = tx
      .insert(projects)
      .values(toColumns(input, editorId, null))
      .returning({ id: projects.id })
      .get();
    replaceChildren(tx, id, input);
    return { ok: true, id };
  });
}

/** 案件・アサイン・節目をまとめて保存する。version が古ければ何も変更しない */
export function updateProject(
  db: Db,
  id: number,
  version: number,
  input: ProjectInput,
  editorId: number,
): SaveResult {
  return db.transaction((tx) => {
    const current = tx.select().from(projects).where(eq(projects.id, id)).get();
    if (!current) return { ok: false, reason: "not_found" };
    if (current.version !== version) return { ok: false, reason: "conflict" };
    if (!membersExist(tx, input)) return { ok: false, reason: "unknown_member" };
    tx.update(projects)
      .set({ ...toColumns(input, editorId, current.archivedAt), version: version + 1 })
      .where(eq(projects.id, id))
      .run();
    replaceChildren(tx, id, input);
    return { ok: true, id };
  });
}
