import type { Project } from "#shared/types/board";

export default defineEventHandler((event): Project => getProject(readId(event)));
