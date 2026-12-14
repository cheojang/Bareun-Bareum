import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { BulkPrintClient } from "./BulkPrintClient";
import { displayPattern, resolveFeedback } from "@/lib/training-content";

export const dynamic = "force-dynamic";

export default async function BulkPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { ids: idsParam } = await searchParams;
  const ids = (idsParam ?? "").split(",").filter(Boolean).slice(0, 20);

  if (ids.length === 0) notFound();

  const records = await prisma.errorRecord.findMany({
    where: {
      id: { in: ids },
      child: { userId: session.user.id },
    },
    include: {
      child: { select: { name: true } },
      geminiFeedback: {
        select: {
          rootCause: true,
          trainingStep1: true,
          trainingStep2: true,
          trainingStep3: true,
          trainingStep4: true,
          recommendedWords: true,
          parentMessage: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (records.length === 0) notFound();

  const childName = records[0].child.name;
  // 처방전이 없는 기록도 빈 훈련지가 되지 않도록 공용 캐시 → 로컬 가이드로 채운다
  const feedback = await resolveFeedback(records);

  return (
    <BulkPrintClient
      childName={childName}
      records={records.map((r) => ({
        id: r.id,
        targetWord: r.targetWord,
        childPronunciation: r.childPronunciation,
        errorPattern: displayPattern(r.targetWord, r.childPronunciation, r.errorPattern),
        errorCategory: r.errorCategory,
        createdAt: r.createdAt.toISOString(),
        geminiFeedback: feedback.get(r.id) ?? null,
      }))}
    />
  );
}
