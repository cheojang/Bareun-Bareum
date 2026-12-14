"use client";
import { useState, useRef, useCallback, useEffect } from "react";

export type RecordState = "idle" | "recording" | "recorded";

export function useRecorder() {
  const [recState, setRecState] = useState<RecordState>("idle");
  const [elapsedSec, setElapsedSec] = useState(0); // 녹음 경과 시간(초) — 녹음 중에만 1초마다 증가
  const [micError, setMicError] = useState<string | null>(null); // 마이크 권한·장치 오류 안내
  const mrRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const urlRef = useRef<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startRec = useCallback(async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(blob);
        stream.getTracks().forEach((t) => t.stop());
        setRecState("recorded");
      };
      mr.start();
      mrRef.current = mr;
      setElapsedSec(0);
      setRecState("recording");
    } catch (err) {
      const name = (err as { name?: string } | null)?.name;
      setMicError(
        name === "NotFoundError"
          ? "마이크를 찾지 못했어요. 기기에 마이크가 연결되어 있는지 확인해 주세요."
          : "마이크 사용이 허용되지 않았어요. 브라우저 설정에서 마이크 권한을 허용해 주세요.",
      );
    }
  }, []);

  const stopRec = useCallback(() => { mrRef.current?.stop(); }, []);

  const playRec = useCallback(() => {
    if (urlRef.current) new Audio(urlRef.current).play().catch(() => {});
  }, []);

  const resetRec = useCallback(() => {
    mrRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setElapsedSec(0);
    setMicError(null);
    setRecState("idle");
  }, []);

  // 녹음 중일 때만 1초마다 경과 시간 증가
  useEffect(() => {
    if (recState !== "recording") return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [recState]);

  useEffect(() => () => {
    mrRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  return { recState, elapsedSec, micError, startRec, stopRec, playRec, resetRec };
}
