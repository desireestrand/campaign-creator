export const SLUG_NOTICE_COOKIE = "slug-notice-dismissed";

export function slugNoticeKey(loginAt: number, requestedSlug: string) {
  return `${loginAt}:${requestedSlug}`;
}
