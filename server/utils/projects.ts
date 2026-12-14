import type { Project } from "#shared/types/board";

import { listProjects, type SaveResult } from "../db/projects";
import { useDatabase } from "./database";
import { conflict, notFound } from "./request";

export function getProject(id: number): Project {
  const project = listProjects(useDatabase(), id)[0];
  if (!project) throw notFound();
  return project;
}

/** 保存結果を、保存後の案件か HTTP エラーに変換する */
export function unwrapSaved(result: SaveResult): Project {
  if (result.ok) return getProject(result.id);
  if (result.reason === "conflict") throw conflict();
  if (result.reason === "not_found") throw notFound();
  throw createError({ statusCode: 422, message: "選択したメンバーが見つかりません" });
}
