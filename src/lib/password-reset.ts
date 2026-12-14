import { createHash } from "crypto";
import { Resend } from "resend";

/** 재설정 링크 유효 시간 (1시간) */
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

const FROM = process.env.RESEND_FROM ?? "바른발음 <noreply@bareunbareum.com>";

/** VerificationToken.identifier — 이메일 인증번호(identifier=이메일)와 섞이지 않게 접두사를 붙인다. */
export function passwordResetIdentifier(normalizedEmail: string): string {
  return `pwreset:${normalizedEmail}`;
}

/** DB에는 토큰 원문이 아니라 SHA-256 해시만 저장한다. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
}

function baseUrl(): string {
  const raw = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "https://sori-care.com";
  return raw.replace(/\/+$/, "");
}

export function buildResetLink(token: string, email: string): string {
  const qs = new URLSearchParams({ token, email });
  return `${baseUrl()}/reset-password?${qs.toString()}`;
}

/** 비밀번호 재설정 메일 발송. Resend 미설정/실패 시 throw — 호출 측에서 잡아 일반 응답을 유지한다. */
export async function sendPasswordResetEmail(email: string, link: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY가 설정되지 않았습니다");

  const { error } = await new Resend(key).emails.send({
    from: FROM,
    to: email,
    subject: "[바른발음] 비밀번호 재설정 안내",
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 24px; background: #FDFAF5;">
        <div style="text-align: center; margin-bottom: 32px;">
          <h1 style="font-size: 24px; font-weight: 900; color: #3D3530; margin: 0;">바른발음</h1>
          <p style="color: #8B7E74; font-size: 14px; margin-top: 8px;">아이 발음 홈케어 서비스</p>
        </div>
        <div style="background: white; border-radius: 24px; padding: 32px;">
          <p style="color: #3D3530; font-size: 16px; line-height: 1.6; margin: 0 0 24px;">안녕하세요.<br/>비밀번호 재설정을 요청하셨어요. 아래 버튼을 눌러 새 비밀번호를 설정해 주세요.</p>
          <p style="text-align: center; margin: 0 0 24px;">
            <a href="${link}" style="display: inline-block; background: #FFB38A; color: #3D3530; font-size: 16px; font-weight: 700; text-decoration: none; padding: 14px 28px; border-radius: 12px;">비밀번호 재설정하기</a>
          </p>
          <p style="color: #8B7E74; font-size: 14px; line-height: 1.6; margin: 0 0 12px;">이 링크는 1시간 동안만 유효하고, 한 번만 사용할 수 있어요.</p>
          <p style="color: #8B7E74; font-size: 13px; line-height: 1.6; margin: 0;">본인이 요청하지 않았다면 이 메일을 무시하셔도 돼요. 비밀번호는 바뀌지 않아요.</p>
        </div>
      </div>
    `,
  });

  if (error) throw new Error(error.message);
}
