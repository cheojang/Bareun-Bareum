import Link from "next/link";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { BubbleButton } from "@/components/ui/BubbleButton";

export default function NotFound() {
  return (
    <main className="min-h-[70dvh] flex flex-col items-center justify-center px-6 py-12 bg-surface text-center">
      <div className="mb-4 flex justify-center">
        <SoriMascot size={72} />
      </div>
      <h1 className="text-2xl font-black text-ink">페이지를 찾을 수 없어요</h1>
      <p className="text-base text-ink-muted mt-2 max-w-xs leading-relaxed">
        주소가 바뀌었거나 없어진 페이지예요. 처음 화면으로 돌아가 다시 찾아보세요.
      </p>
      <div className="mt-6 flex flex-col items-center gap-2 w-full max-w-xs">
        <Link href="/" className="block w-full">
          <BubbleButton variant="peach" size="lg" className="w-full">
            처음으로
          </BubbleButton>
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center text-sm font-bold text-apricot-strong hover:underline"
        >
          내 화면으로
        </Link>
      </div>
    </main>
  );
}
