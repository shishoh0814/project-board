/** 他サイトの画面からの書き込みを拒否する */
export default defineEventHandler((event) => {
  if (["GET", "HEAD", "OPTIONS"].includes(event.method)) return;
  const origin = getRequestHeader(event, "origin");
  if (origin === undefined) return;
  const host = getRequestHeader(event, "host");
  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw createError({ statusCode: 403, message: "別のサイトからの更新は受け付けていません" });
  }
});
