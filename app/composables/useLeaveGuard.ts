import type { RouteLocationNormalized } from "vue-router";

/**
 * 保存していない変更があるまま画面を離れようとしたら確認する。
 * 同じ画面のまま URL だけ変わる場合は、keepsInput が true を返せば確認しない
 */
export function useLeaveGuard(
  isDirty: () => boolean,
  keepsInput: (to: RouteLocationNormalized) => boolean = () => false,
) {
  const confirmLeave = () =>
    !isDirty() || window.confirm("保存していない変更があります。破棄して移動しますか？");
  onBeforeRouteLeave(confirmLeave);
  onBeforeRouteUpdate((to) => keepsInput(to) || confirmLeave());

  // 再読み込み、タブを閉じる、アドレスバーからの移動。文面はブラウザが決める
  const onUnload = (event: BeforeUnloadEvent) => {
    if (isDirty()) event.preventDefault();
  };
  onMounted(() => {
    window.addEventListener("beforeunload", onUnload);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("beforeunload", onUnload);
  });
}
