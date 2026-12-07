import { AsyncLocalStorage } from "node:async_hooks";

/**
 * 로그인 실패 원인을 로그인 화면까지 전달하는 요청 단위 진단 도구.
 *
 * 배경: Auth.js는 OAuth 콜백 단계의 실패를 원인과 무관하게 전부
 * `/login?error=Configuration` 하나로 리다이렉트한다. 진짜 원인(클라이언트 시크릿
 * 불일치, PKCE 쿠키 유실, DB 오류 등)은 서버 로그에만 남는데, 서버 로그를 바로 볼 수
 * 없는 상황에서는 "카카오/구글 로그인 오류" 신고만으로 원인을 구분할 방법이 없었다.
 *
 * → logger.error가 호출되는 순간 같은 요청의 컨텍스트에 "안전한 요약 코드"를 남기고,
 *   라우트 핸들러가 리다이렉트 주소에 `reason=`으로 덧붙인다.
 *
 * ⚠️ 요약 코드에는 원문 메시지를 넣지 않는다. 에러 클래스 이름과 허용 목록에 있는
 *    표준 오류 토큰(invalid_client, KOE010, P1001 등)만 뽑는다 — DB 호스트명 같은
 *    내부 정보가 사용자 화면·URL에 노출되지 않도록.
 */

const store = new AsyncLocalStorage<{ reason?: string }>();

// 표준 OAuth 오류 코드 + 카카오(KOE…) + Prisma(P…) + 네트워크 오류 코드
const TOKEN_RE =
  /\b(invalid_client|invalid_grant|unauthorized_client|invalid_request|invalid_scope|unsupported_grant_type|access_denied|redirect_uri_mismatch|server_error|temporarily_unavailable|KOE\d{3}|P\d{4}|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN)\b/g;

// 원문에서 뜻만 뽑아 고정 토큰으로 바꾸는 규칙 (원문 자체는 내보내지 않음)
const PHRASE_RULES: Array<[RegExp, string]> = [
  [/pkceCodeVerifier|code_verifier/i, "pkce"],
  [/\bstate\b.*(cookie|missing|parse|mismatch)|(cookie|missing|parse|mismatch).*\bstate\b/i, "state"],
  [/\bnonce\b/i, "nonce"],
  [/"iss" \(issuer\)|unexpected "iss"/i, "iss"],
  [/Can't reach database|connection pool|too many clients|Connection terminated/i, "db_unreachable"],
  [/Unknown (argument|field)/i, "prisma_schema"],
  [/fetch failed/i, "fetch_failed"],
  [/timed? ?out/i, "timeout"],
  [/Bad client credentials|client_secret|client authentication/i, "client_auth"],
  [/\bsecret\b.*(missing|not set)|MissingSecret/i, "missing_secret"],
];

const SAFE_NAME_RE = /^[A-Za-z][A-Za-z0-9]{2,40}$/;

/** 에러 객체 체인(error → cause → cause.err …)을 훑어 안전한 요약 코드를 만든다 */
export function summarizeAuthError(error: unknown): string {
  const names: string[] = [];
  const texts: string[] = [];
  const seen = new Set<unknown>();

  let httpStatus: number | null = null;

  const visit = (node: unknown, depth: number) => {
    if (!node || typeof node !== "object" || depth > 5 || seen.has(node)) return;
    seen.add(node);
    // WWW-Authenticate 챌린지 오류는 cause가 배열이다: [{ scheme, parameters: { error } }]
    // (카카오가 잘못된 클라이언트 키에 401 + 헤더로 invalid_client를 돌려주는 경우)
    if (Array.isArray(node)) {
      node.slice(0, 5).forEach((item) => visit(item, depth + 1));
      return;
    }
    const o = node as Record<string, unknown>;
    if (node instanceof Error && SAFE_NAME_RE.test(node.name) && node.name !== "Error") {
      names.push(node.name);
    }
    for (const key of ["message", "error", "error_code", "code", "error_description", "type"]) {
      const v = o[key];
      if (typeof v === "string") texts.push(v);
    }
    if (httpStatus === null && typeof o.status === "number" && o.status >= 400) httpStatus = o.status;
    visit(o.cause, depth + 1);
    visit(o.err, depth + 1);
    visit(o.parameters, depth + 1);
  };
  visit(error, 0);

  const joined = texts.join(" \n ");
  const tokens = new Set<string>();
  if (httpStatus !== null) tokens.add(`http${httpStatus}`);
  for (const m of joined.matchAll(TOKEN_RE)) tokens.add(m[1]);
  for (const [re, token] of PHRASE_RULES) if (re.test(joined)) tokens.add(token);

  const uniqueNames = [...new Set(names)].slice(0, 3);
  return [uniqueNames.join("/"), ...tokens].filter(Boolean).join(":").slice(0, 160) || "unknown";
}

/** logger.error에서 호출 — 같은 요청에서 처음 발생한 오류만 기록 */
export function recordAuthError(error: unknown): string {
  const reason = summarizeAuthError(error);
  const ctx = store.getStore();
  if (ctx && !ctx.reason) ctx.reason = reason;
  return reason;
}

/**
 * Auth.js 라우트 핸들러를 감싸, 오류 페이지(/login?error=…)로 보내는 리다이렉트에
 * 요약 코드(reason)를 덧붙인다. 그 외 응답은 그대로 통과.
 */
export function withAuthDiagnostics<Req extends Request>(
  handler: (req: Req) => Promise<Response>,
): (req: Req) => Promise<Response> {
  return async (req: Req) => {
    const ctx: { reason?: string } = {};
    const res = await store.run(ctx, () => handler(req));
    if (!ctx.reason) return res;

    const location = res.headers.get("location");
    if (!location || res.status < 300 || res.status >= 400) return res;

    let url: URL;
    try {
      url = new URL(location, req.url);
    } catch {
      return res;
    }
    if (!url.searchParams.has("error") || url.searchParams.has("reason")) return res;
    url.searchParams.set("reason", ctx.reason);

    // Response.redirect()의 헤더는 불변이라 복사해서 새 응답을 만든다 (Set-Cookie 보존)
    const headers = new Headers(res.headers);
    headers.set("location", url.toString());
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };
}
