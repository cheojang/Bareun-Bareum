import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { PrintClient } from "./PrintClient";
import { displayPattern, resolveFeedback } from "@/lib/training-content";

export const dynamic = "force-dynamic";

export default async function PrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;

  const record = await prisma.errorRecord.findUnique({
    where: { id },
    include: {
      child: { select: { name: true, userId: true } },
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
  });

  if (!record || record.child.userId !== session.user.id) notFound();

  // 처방전이 없는 기록도 빈 훈련지가 되지 않도록 공용 캐시 → 로컬 가이드로 채운다
  const feedback = (await resolveFeedback([record])).get(record.id) ?? null;

  return (
    <PrintClient
      data={{
        childName: record.child.name,
        targetWord: record.targetWord,
        childPronunciation: record.childPronunciation,
        errorPattern: displayPattern(record.targetWord, record.childPronunciation, record.errorPattern),
        errorCategory: record.errorCategory,
        createdAt: record.createdAt.toISOString(),
        geminiFeedback: feedback,
      }}
    />
  );
}
