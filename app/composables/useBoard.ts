import type { Member } from "#shared/types/board";

/** サーバーとブラウザの初回表示がずれないよう共有する。日付が変わったら useTodayClock が更新する */
export function useToday() {
  return useState("today", () => todayInTokyo());
}

/** 画面を開いたまま日をまたいでも「今日」「今週」が古くならないようにする。レイアウトで一度だけ呼ぶ */
export function useTodayClock() {
  const today = useToday();
  let timer: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    const update = () => {
      today.value = todayInTokyo();
    };
    update();
    timer = setInterval(update, 30_000);
  });
  onBeforeUnmount(() => {
    clearInterval(timer);
  });
}

/** 表示中の週。URL の ?week= に持たせ、そのまま共有できるようにする */
export function useWeek() {
  const route = useRoute();
  const today = useToday();
  const currentWeek = computed(() => weekStartOf(today.value));
  const week = computed(() => {
    const value = route.query.week;
    return typeof value === "string" && isValidDate(value) ? weekStartOf(value) : currentWeek.value;
  });
  const setWeek = (value: string) =>
    navigateTo({ query: value === currentWeek.value ? {} : { week: value } }, { replace: true });
  return { week, currentWeek, setWeek };
}

export function useMembers() {
  const result = useFetch("/api/members", { key: "members", default: () => [] as Member[] });
  const names = computed(() => new Map(result.data.value.map(({ id, name }) => [id, name])));
  const nameOf = (id: number | null) => (id === null ? "" : (names.value.get(id) ?? "不明"));
  return { members: result.data, refresh: result.refresh, nameOf };
}

/** 画面で選んでいる更新者 */
export function useSession() {
  const result = useFetch("/api/session", {
    key: "session",
    default: () => ({ memberId: null as number | null }),
  });
  const memberId = computed(() => result.data.value.memberId);
  async function select(id: number) {
    result.data.value = await $fetch("/api/session", { method: "PUT", body: { memberId: id } });
  }
  return { memberId, select, refresh: result.refresh };
}

/** 更新日時を日本時間の短い形で表示する */
export function formatDateTime(value: string) {
  return new Date(value).toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    dateStyle: "short",
    timeStyle: "short",
  });
}

/** API のエラーから、画面に出す文と状態コードを取り出す */
export function readApiError(error: unknown): { status: number | undefined; message: string } {
  const fallback = "通信に失敗しました。接続を確認して、もう一度お試しください";
  if (typeof error !== "object" || error === null) return { status: undefined, message: fallback };
  const { statusCode, data } = error as { statusCode?: number; data?: { message?: string } };
  return { status: statusCode, message: data?.message ?? fallback };
}
