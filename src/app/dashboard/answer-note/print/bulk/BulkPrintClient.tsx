"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Download, Printer } from "lucide-react";
import { WORD_IMAGE_SLUGS } from "@/lib/word-images";

interface RecordData {
  id: string;
  targetWord: string;
  childPronunciation: string;
  errorPattern: string;
  errorCategory: string;
  createdAt: string;
  geminiFeedback: {
    rootCause: string;
    trainingStep1: string;
    trainingStep2: string;
    trainingStep3: string;
    trainingStep4: string;
    recommendedWords: string;
    parentMessage: string;
  } | null;
}

interface Props {
  childName: string;
  records: RecordData[];
}

const STEP_LABELS = [
  "1단계: 조음 감각 깨우기",
  "2단계: 소리 느끼기",
  "3단계: 음절/단어로 연결하기",
  "4단계: 문장과 일상에서 적용",
];

function RecordDocument({ record, childName }: { record: RecordData; childName: string }) {
  let recWords: string[] = [];
  try {
    recWords = record.geminiFeedback?.recommendedWords
      ? JSON.parse(record.geminiFeedback.recommendedWords)
      : [];
  } catch {}

  const wordCards = recWords.filter((w) => WORD_IMAGE_SLUGS[w]).slice(0, 10);
  const steps = record.geminiFeedback
    ? [
        record.geminiFeedback.trainingStep1,
        record.geminiFeedback.trainingStep2,
        record.geminiFeedback.trainingStep3,
        record.geminiFeedback.trainingStep4,
      ]
    : [];
  const dateStr = new Date(record.createdAt).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div style={{ minHeight: "297mm", display: "flex", flexDirection: "column" }}>
      {/* 헤더 */}
      <div style={{ background: "#ffffff", padding: "18px 24px 14px", borderBottom: "1px solid var(--line)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "11px", color: "var(--ink-muted)", marginBottom: "2px", letterSpacing: "0.05em" }}>
              바른발음 AI 발음 훈련지
            </div>
            <div style={{ fontSize: "22px", fontWeight: 800, color: "var(--ink)" }}>
              {childName}의 발음 훈련 계획
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: "11px", color: "var(--ink-muted)" }}>
            <div>분석일: {dateStr}</div>
            <div style={{ marginTop: "4px" }}>바른발음 앱</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px", flex: 1 }}>

        {/* 발음 분석 */}
        <section>
          <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--ink)", marginBottom: "10px" }}>
            발음 분석 결과
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
            <div style={{ background: "var(--sky-soft)", borderRadius: "12px", padding: "12px 16px", textAlign: "center" }}>
              <div style={{ fontSize: "10px", color: "var(--ink-muted)", marginBottom: "4px" }}>목표 단어</div>
              <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--sky-strong)" }}>{record.targetWord}</div>
            </div>
            <div style={{ background: "var(--apricot-soft)", borderRadius: "12px", padding: "12px 16px", textAlign: "center" }}>
              <div style={{ fontSize: "10px", color: "var(--ink-muted)", marginBottom: "4px" }}>아이 발음</div>
              <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--apricot-strong)" }}>{record.childPronunciation}</div>
            </div>
            <div style={{ background: "var(--surface-sunken)", borderRadius: "12px", padding: "12px 16px", textAlign: "center" }}>
              <div style={{ fontSize: "10px", color: "var(--ink-muted)", marginBottom: "4px" }}>오류 패턴</div>
              <div style={{ fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>{record.errorPattern}</div>
              <div style={{ fontSize: "10px", color: "var(--ink-muted)", marginTop: "2px" }}>{record.errorCategory}</div>
            </div>
          </div>
          {record.geminiFeedback?.rootCause && (
            <div style={{ marginTop: "10px", background: "var(--surface-sunken)", borderRadius: "12px", padding: "12px 16px" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--ink-muted)", marginBottom: "4px" }}>원인 분석</div>
              <div style={{ fontSize: "11px", color: "var(--ink)", lineHeight: 1.6 }}>{record.geminiFeedback.rootCause}</div>
            </div>
          )}
        </section>

        {/* 4단계 훈련법 */}
        {steps.length > 0 && (
          <section>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--ink)", marginBottom: "10px" }}>
              4단계 훈련법
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              {steps.map((step, i) => (
                <div key={i} style={{ background: "#ffffff", borderRadius: "12px", padding: "12px 14px", border: "1px solid var(--line)" }}>
                  <div style={{ marginBottom: "6px" }}>
                    <span style={{ fontSize: "10px", fontWeight: 700, color: "var(--ink)" }}>{STEP_LABELS[i]}</span>
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--ink)", lineHeight: 1.65 }}>{step}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 연관 단어 카드 */}
        {wordCards.length > 0 && (
          <section>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--ink)", marginBottom: "10px" }}>
              함께 연습할 단어 카드
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "8px" }}>
              {wordCards.map((word) => {
                const slug = WORD_IMAGE_SLUGS[word];
                return (
                  <div key={word} style={{ background: "#ffffff", borderRadius: "12px", border: "1px solid var(--line)", padding: "8px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                    <div style={{ width: "64px", height: "64px", position: "relative" }}>
                      <Image src={`/images/words/${slug}.webp`} alt={word} fill sizes="64px" style={{ objectFit: "contain", borderRadius: "8px" }} />
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)" }}>{word}</div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 부모님께 한 마디 */}
        {record.geminiFeedback?.parentMessage && (
          <section>
            <div style={{ background: "var(--surface-sunken)", borderRadius: "12px", padding: "14px 16px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--ink)", marginBottom: "6px" }}>부모님께 드리는 한 마디</div>
              <div style={{ fontSize: "11px", color: "var(--ink)", lineHeight: 1.7 }}>{record.geminiFeedback.parentMessage}</div>
            </div>
          </section>
        )}

        {/* 의료 고지 — 인쇄물에도 반드시 표시 */}
        <section>
          <div style={{ border: "1px solid var(--line-strong)", borderRadius: "10px", padding: "10px 14px", fontSize: "10.5px", color: "var(--ink)", lineHeight: 1.6 }}>
            <b>안내</b> 이 훈련지는 가정 학습을 돕는 참고 자료이며 의료 서비스가 아닙니다. 아이의 발음이나 언어 발달에 우려가 있으면 언어재활사 등 전문가와 상담하세요.
          </div>
        </section>
      </div>

      {/* 푸터 */}
      <div style={{ borderTop: "1px solid var(--line)", padding: "10px 24px", display: "flex", justifyContent: "space-between" }}>
        <span style={{ fontSize: "10px", color: "var(--ink-subtle)" }}>바른발음 — AI 아동 조음 홈케어</span>
        <span style={{ fontSize: "10px", color: "var(--ink-subtle)" }}>© 2026 바른발음</span>
      </div>
    </div>
  );
}

export function BulkPrintClient({ childName, records }: Props) {
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [generating, setGenerating] = useState(false);

  async function handleDownloadPdf() {
    setGenerating(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: html2canvas } = await import("html2canvas");

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < contentRefs.current.length; i++) {
        const el = contentRefs.current[i];
        if (!el) continue;

        if (i > 0) pdf.addPage();

        const canvas = await html2canvas(el, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: "#ffffff",
          width: el.scrollWidth,
          height: el.scrollHeight,
        });

        const imgData = canvas.toDataURL("image/jpeg", 0.95);
        const ratio = Math.min(pageW / (canvas.width / 3.7795), pageH / (canvas.height / 3.7795));
        const finalW = (canvas.width / 3.7795) * ratio;
        const finalH = (canvas.height / 3.7795) * ratio;
        const offsetX = (pageW - finalW) / 2;
        const offsetY = 0;

        pdf.addImage(imgData, "JPEG", offsetX, offsetY, finalW, finalH);
      }

      pdf.save(`${childName}_발음훈련지_${records.length}개.pdf`);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <style>{`
        @media print {
          /* 레이아웃 전체 숨기기 — print wrapper만 표시 */
          body * { visibility: hidden; }
          #bulk-print-wrapper,
          #bulk-print-wrapper * { visibility: visible !important; }
          #bulk-print-wrapper {
            display: block !important;
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
          }
          /* 마지막 페이지 뒤 빈 페이지 방지 */
          .print-page { page-break-after: always; }
          .print-page:last-child { page-break-after: avoid !important; }
          @page { margin: 0; }
          body { background: white !important; }
        }
      `}</style>

      {/* 상단 버튼 바 */}
      <div className="no-print sticky top-0 z-50 bg-ink text-white flex items-center justify-center gap-3 py-2 px-4">
        <span className="text-sm text-white/70 mr-2">{records.length}개 발음 훈련지 미리보기</span>
        <button
          onClick={handleDownloadPdf}
          disabled={generating}
          className="inline-flex items-center gap-1.5 h-11 px-4 bg-apricot text-on-apricot rounded-[var(--radius-md)] text-sm font-bold hover:brightness-95 transition-colors disabled:opacity-60"
        >
          {!generating && <Download className="w-5 h-5" strokeWidth={1.75} aria-hidden />}
          {generating ? "생성 중..." : `PDF 저장 (${records.length}장)`}
        </button>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 h-11 px-4 bg-white/20 text-white rounded-[var(--radius-md)] text-sm hover:bg-white/30 transition-colors"
        >
          <Printer className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          인쇄
        </button>
        <button
          onClick={() => window.close()}
          className="inline-flex items-center h-11 px-3 bg-white/10 text-white/80 rounded-[var(--radius-md)] text-sm hover:bg-white/20 transition-colors"
        >
          닫기
        </button>
      </div>

      {/* A4 미리보기 — 레코드별 분리 */}
      <div className="no-print bg-surface-sunken min-h-screen py-8 px-4 flex flex-col items-center gap-8">
        {records.map((record, i) => (
          <div
            key={record.id}
            ref={(el) => { contentRefs.current[i] = el; }}
            className="bg-white border border-line"
            style={{
              width: "210mm",
              fontFamily: "'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
            }}
          >
            <RecordDocument record={record} childName={childName} />
          </div>
        ))}
      </div>

      {/* 인쇄 전용: 각 레코드를 페이지 구분해 렌더 */}
      <div id="bulk-print-wrapper" className="hidden print:block">
        {records.map((record) => (
          <div key={record.id} className="print-page">
            <RecordDocument record={record} childName={childName} />
          </div>
        ))}
      </div>
    </>
  );
}
