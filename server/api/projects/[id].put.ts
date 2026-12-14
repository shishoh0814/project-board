import { projectUpdateSchema } from "#shared/schemas/project";
import type { Project } from "#shared/types/board";

import { updateProject } from "../../db/projects";

export default defineEventHandler(async (event): Promise<Project> => {
  const editor = requireEditor(event);
  const id = readId(event);
  const { version, ...input } = await readInput(event, projectUpdateSchema);
  return unwrapSaved(updateProject(useDatabase(), id, version, input, editor.id));
});
