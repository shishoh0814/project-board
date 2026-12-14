import type { Project } from "#shared/types/board";

import { listProjects } from "../../db/projects";

export default defineEventHandler((): Project[] => listProjects(useDatabase()));
