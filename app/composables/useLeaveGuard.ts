/** 保存していない変更があるまま画面を離れようとしたら確認する */
export function useLeaveGuard(isDirty: () => boolean) {
  onBeforeRouteLeave(
    () => !isDirty() || window.confirm("保存していない変更があります。破棄して移動しますか？"),
  );
}
