import { NextRequest, NextResponse, after } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import {
  getClientIp,
  passwordResetIpLimiter,
  passwordResetEmailLimiter,
} from "@/lib/rate-limit";
import {
  PASSWORD_RESET_TTL_MS,
  buildResetLink,
  hashResetToken,
  passwordResetIdentifier,
  sendPasswordResetEmail,
} from "@/lib/password-reset";

// 계정 존재 여부와 관계없이 항상 같은 응답 (이메일 열거 방지)
function genericOk() {
  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
    const email = typeof body?.email === "string" ? body.email.trim() : "";

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || email.length > 254 || !emailRegex.test(email)) {
      return NextResponse.json({ error: "올바른 이메일을 입력해주세요." }, { status: 400 });
    }
    const normalized = email.toLowerCase();

    if (!passwordResetIpLimiter.allow(getClientIp(req))) {
      return NextResponse.json(
        { error: "요청이 너무 많아요. 잠시 후 다시 시도해주세요." },
        { status: 429 },
      );
    }
    if (!passwordResetEmailLimiter.allow(normalized)) {
      return NextResponse.json(
        { error: "요청 횟수를 초과했어요. 1시간 후 다시 시도해주세요." },
        { status: 429 },
      );
    }

    // 비밀번호가 있는 계정(이메일 가입자)만 대상 — 소셜 로그인 전용 계정은 건너뜀
    const user = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true, password: true },
    });
    if (!user || !user.password) return genericOk();

    // 토큰 생성·메일 발송은 응답 뒤에 처리한다. 계정이 있을 때만 메일을 보내느라 응답이 느려지면
    // 응답 시간 차이로 "가입된 이메일인지"를 알아낼 수 있기 때문이다 (존재하는 경우·아닌 경우 모두 같은 속도).
    after(async () => {
      try {
        const identifier = passwordResetIdentifier(normalized);
        const token = randomBytes(32).toString("hex");

        await prisma.verificationToken.deleteMany({ where: { identifier } });
        await prisma.verificationToken.create({
          data: {
            identifier,
            token: hashResetToken(token),
            expires: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
          },
        });
        await sendPasswordResetEmail(normalized, buildResetLink(token, normalized));
      } catch (e) {
        // 메일 설정/발송 실패도 사용자에게는 드러내지 않는다 (토큰·링크는 로그에 남기지 않음)
        console.error("[forgot-password] 처리 실패:", e instanceof Error ? e.message : "unknown");
      }
    });

    return genericOk();
  } catch (err) {
    console.error("[forgot-password]", err instanceof Error ? err.message : "unknown");
    // 서버 오류도 계정 존재 여부를 드러내지 않도록 일반 응답
    return genericOk();
  }
}
