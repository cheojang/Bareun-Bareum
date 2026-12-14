import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getClientIp, passwordResetConfirmLimiter } from "@/lib/rate-limit";
import {
  hashResetToken,
  isStrongPassword,
  passwordResetIdentifier,
} from "@/lib/password-reset";

const INVALID_LINK = "링크가 올바르지 않거나 만료됐어요. 비밀번호 찾기를 다시 진행해주세요.";

export async function POST(req: NextRequest) {
  try {
    if (!passwordResetConfirmLimiter.allow(getClientIp(req))) {
      return NextResponse.json(
        { error: "요청이 너무 많아요. 잠시 후 다시 시도해주세요." },
        { status: 429 },
      );
    }

    const body = (await req.json().catch(() => null)) as
      | { email?: unknown; token?: unknown; password?: unknown }
      | null;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !token || !password) {
      return NextResponse.json({ error: INVALID_LINK }, { status: 400 });
    }
    if (!isStrongPassword(password) || password.length > 200) {
      return NextResponse.json(
        { error: "비밀번호는 8자 이상, 영문과 숫자를 포함해야 해요." },
        { status: 400 },
      );
    }

    const identifier = passwordResetIdentifier(email);
    const hashed = hashResetToken(token);

    const record = await prisma.verificationToken.findUnique({
      where: { identifier_token: { identifier, token: hashed } },
    });
    if (!record) {
      return NextResponse.json({ error: INVALID_LINK }, { status: 400 });
    }
    if (record.expires < new Date()) {
      await prisma.verificationToken
        .delete({ where: { identifier_token: { identifier, token: hashed } } })
        .catch(() => {});
      return NextResponse.json({ error: INVALID_LINK }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, password: true },
    });
    if (!user || !user.password) {
      await prisma.verificationToken.deleteMany({ where: { identifier } });
      return NextResponse.json({ error: INVALID_LINK }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    // 토큰 삭제(1회용)와 비밀번호 변경을 한 트랜잭션으로 — 같은 토큰의 동시 사용을 막는다
    await prisma.$transaction([
      prisma.verificationToken.delete({
        where: { identifier_token: { identifier, token: hashed } },
      }),
      prisma.user.update({ where: { id: user.id }, data: { password: hashedPassword } }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[reset-password]", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "비밀번호를 바꾸는 중 오류가 발생했어요. 잠시 후 다시 시도해주세요." },
      { status: 500 },
    );
  }
}
