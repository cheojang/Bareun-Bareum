import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin-auth";

// 관리자 판정은 공용 isAdmin으로 통일 — 예전엔 여기만 ADMIN_EMAILS(env)를 따로 봐서,
// 관리자 화면에는 들어가지는 소유자 계정이 공지 목록·수정·삭제에서만 403을 받았다.

type Params = { params: Promise<{ id: string }> };

/**
 * PATCH /api/announcements/[id]  (관리자 전용)
 * 공지사항 수정 (제목/내용/유형/발행 여부)
 */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!isAdmin(session?.user?.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { title, content, type, isPublished } = await request.json();
    const validTypes = ["notice", "update", "event"];

    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: String(title).trim().slice(0, 200) }),
        ...(content !== undefined && { content: String(content).trim().slice(0, 5000) }),
        ...(type !== undefined && validTypes.includes(type) && { type }),
        ...(isPublished !== undefined && { isPublished: Boolean(isPublished) }),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("[Announcement PATCH Error]:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

/**
 * DELETE /api/announcements/[id]  (관리자 전용)
 * 공지사항 삭제
 */
export async function DELETE(_: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!isAdmin(session?.user?.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.announcement.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Announcement DELETE Error]:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
