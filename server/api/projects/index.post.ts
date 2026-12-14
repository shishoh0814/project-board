import { projectInputSchema } from "#shared/schemas/project";
import type { Project } from "#shared/types/board";

import { createProject } from "../../db/projects";

export default defineEventHandler(async (event): Promise<Project> => {
  const editor = requireEditor(event);
  const input = await readInput(event, projectInputSchema);
  const project = unwrapSaved(createProject(useDatabase(), input, editor.id));
  setResponseStatus(event, 201);
  return project;
});
