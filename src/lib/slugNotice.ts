/**
 * The subdomain notice can be dismissed until the next login. The cookie holds
 * the key of the dismissed notice; a new login or a new request changes the key.
 */
export const SLUG_NOTICE_COOKIE = "slug-notice-dismissed";

export function slugNoticeKey(loginAt: number, requestedSlug: string) {
  return `${loginAt}:${requestedSlug}`;
}
