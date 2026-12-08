import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin-auth";

// 관리자 판정은 공용 isAdmin으로 통일 — 예전엔 여기만 ADMIN_EMAILS(env)를 따로 봐서,
// 관리자 화면에는 들어가지는 소유자 계정이 공지 목록·수정·삭제에서만 403을 받았다.

/**
 * GET /api/announcements/admin  (관리자 전용)
 * 발행/비발행 포함 전체 공지 조회 + 읽은 유저 수
 */
export async function GET() {
  try {
    const session = await auth();
    if (!isAdmin(session?.user?.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { reads: true } } },
    });

    type Row = (typeof announcements)[number];
    return NextResponse.json(
      announcements.map((a: Row) => ({
        id: a.id,
        title: a.title,
        content: a.content,
        type: a.type,
        isPublished: a.isPublished,
        createdAt: a.createdAt.toISOString(),
        readCount: a._count.reads,
      }))
    );
  } catch (error) {
    console.error("[Announcements Admin GET Error]:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
