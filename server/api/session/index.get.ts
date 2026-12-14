export default defineEventHandler((event): { memberId: number | null } => ({
  memberId: currentEditor(event)?.id ?? null,
}));
