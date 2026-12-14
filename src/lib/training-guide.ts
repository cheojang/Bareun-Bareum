import { analyzeError } from "./jamo-analysis";
import { getSimilarPatternWords, phonemePositionFromError } from "./word-database";
import { josa } from "./josa";

/**
 * 저장된 AI 처방전이 없을 때 쓰는 "로컬 훈련 가이드".
 *
 * 왜 필요한가: 처방전(GeminiFeedback)은 분석 화면에서 AI를 부를 때만 만들어진다. 그래서
 *  - 분석만 하고 처방전을 안 본 기록, 캐시를 정리한 기록은 인쇄물·복습 카드가 빈 양식이 되고,
 *  - 과거 버전이 남긴 일반 문구("목표 음소가 들어간 쉬운 단어부터 'ㄱ→가→고양이'…")가
 *    목표 소리와 무관하게 모든 단어에 붙어 있었다.
 * 이 함수는 단어쌍과 자모 분석 결과만으로 그 소리에 맞는 4단계 가이드를 즉시 만든다(AI 호출·DB 쓰기 없음).
 */

export interface TrainingGuide {
  rootCause: string;
  steps: [string, string, string, string];
  recommendedWords: string[];
  parentMessage: string;
}

/** 과거 폴백이 남긴 일반 문구 — 이 표지가 있으면 "처방전 없음"으로 취급해 로컬 가이드로 대체한다 */
const GENERIC_MARKERS = ["ㄱ→가→고양이", "목표 음소가 들어간 쉬운 단어부터"];
export function isGenericGuideText(text: string | null | undefined): boolean {
  return !!text && GENERIC_MARKERS.some((m) => text.includes(m));
}

interface SoundCue {
  /** 소리만 길게 내는 연습음 */
  sound: string;
  /** 입 모양·혀 위치 안내 */
  mouth: string;
  /** 부모가 확인할 감각 포인트 */
  feel: string;
}

const CUES: Record<string, SoundCue> = {
  ㄱ: { sound: "크—", mouth: "혀 뒤쪽을 입천장 안쪽에 붙였다가 떼면서 소리를 내요. 입술과 혀끝은 쓰지 않아요.", feel: "목에 살짝 손가락을 대면 소리가 목 안쪽에서 나는 것이 느껴져요." },
  ㄴ: { sound: "느—", mouth: "혀끝을 윗잇몸에 붙이고 코로 소리를 내보내요.", feel: "코 옆에 손가락을 대면 부르르 울리는 것이 느껴져요." },
  ㄷ: { sound: "드", mouth: "혀끝을 윗잇몸에 대고 막았다가 톡 떼면서 소리를 내요.", feel: "손바닥을 입 앞에 대면 바람이 한 번 톡 터져 나와요." },
  ㄹ: { sound: "르—", mouth: "혀끝을 윗잇몸 쪽으로 살짝 올려 가볍게 튕겨요.", feel: "혀끝이 윗잇몸을 한 번 스치는 느낌이 나요." },
  ㅁ: { sound: "므—", mouth: "입술을 다물고 코로 소리를 내요.", feel: "입술을 닫은 채 코 옆에 손가락을 대면 울려요." },
  ㅂ: { sound: "브", mouth: "두 입술을 꼭 붙였다가 톡 열면서 소리를 내요.", feel: "입술 앞에 손바닥을 대면 바람이 톡 터져 나와요." },
  ㅅ: { sound: "스—", mouth: "혀끝을 윗잇몸 가까이에 두되 닿지 않게 하고, 좁은 틈으로 바람을 길게 내보내요.", feel: "손바닥에 바람이 끊기지 않고 계속 느껴져요." },
  ㅈ: { sound: "즈", mouth: "혀 앞쪽을 입천장에 붙였다가 살짝 떼면서 소리를 내요.", feel: "바람이 터지지 않고 짧게 스치듯 나와요." },
  ㅇ: { sound: "응—", mouth: "입은 벌린 채 혀 뒤쪽을 입천장 안쪽으로 올려 코로 소리를 내보내요.", feel: "코 옆에 손가락을 대면 울리는 것이 느껴져요." },
  ㅎ: { sound: "흐—", mouth: "입을 편하게 벌리고 목에서 따뜻한 바람을 내보내요.", feel: "손바닥에 따뜻한 바람이 닿아요." },
};
// 된소리·거센소리는 같은 자리의 기본 소리 가이드를 쓰되 세기를 덧붙인다
const BASE: Record<string, string> = {
  ㄲ: "ㄱ", ㅋ: "ㄱ", ㄸ: "ㄷ", ㅌ: "ㄷ", ㅃ: "ㅂ", ㅍ: "ㅂ", ㅆ: "ㅅ", ㅉ: "ㅈ", ㅊ: "ㅈ",
};
function cueOf(jamo: string): SoundCue | null {
  return CUES[jamo] ?? CUES[BASE[jamo] ?? ""] ?? null;
}
function strengthNote(jamo: string): string {
  if ("ㄲㄸㅃㅆㅉ".includes(jamo)) return " 힘을 빼고 부드럽게 내는 것이 포인트예요.";
  if ("ㅋㅌㅍㅊ".includes(jamo)) return " 숨을 너무 세게 내보내지 않도록 가볍게 내 보세요.";
  return "";
}

/** 받침을 뗀 글자 ("책" → "채") */
function withoutBatchim(ch: string): string {
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return ch;
  return String.fromCharCode(code - ((code - 0xac00) % 28));
}

export function buildLocalGuide(targetWord: string, childWord: string): TrainingGuide {
  const a = analyzeError(targetWord, childWord) as Record<string, unknown>;
  const errorType = String(a.errorType ?? "");
  const errorPattern = String(a.errorPattern ?? errorType);
  const targetJamo = typeof a.targetJamo === "string" ? a.targetJamo : "";
  const childJamo = typeof a.childJamo === "string" ? a.childJamo : "";
  const idx = typeof a.affectedSyllable === "number" ? a.affectedSyllable : 0;
  const chars = [...targetWord];
  const syl = chars[idx] ?? chars[0] ?? targetWord;
  const clean = (j: string) => (j && j !== "(없음)" ? j : "");
  const tj = clean(targetJamo);
  const cj = clean(childJamo);

  const position = phonemePositionFromError(errorPattern, errorType);
  const recWords = tj
    ? getSimilarPatternWords(tj, position === "coda" ? "coda" : position === "onset" ? "onset" : "any")
        .map((w) => w.word)
        .filter((w) => w !== targetWord && w !== childWord)
        .slice(0, 5)
    : [];

  const encourage = "지금은 소리를 배우는 중이에요. 하루 5분, 놀이처럼 짧게 이어 가면 충분해요.";
  const targetQ = `'${targetWord}'`;

  // ── 음절 탈락 ──
  if (errorType === "음절탈락" || errorType === "음절축약") {
    return {
      rootCause: `${targetQ}에서 한 글자가 빠져 '${childWord}'처럼 들려요. 긴 단어를 한 번에 말하려다 중간 소리를 놓치는 경우가 많아요.`,
      steps: [
        `${targetQ}를 글자마다 박수를 치며 천천히 읽어 주세요. 박수 횟수가 글자 수(${chars.length}번)와 같은지 아이와 함께 세어 봐요.`,
        `한 글자씩 끊어서(${chars.join(" – ")}) 들려주고 아이가 따라 말하게 해요. 빠뜨린 글자에서는 손가락을 하나 더 펴서 알려 주세요.`,
        `앞 두 글자 → 뒤 두 글자 → 전체 순서로 이어 말해요. 느리게 시작해서 점점 빠르게 합쳐 봐요.`,
        `일상에서 ${josa(targetWord, "을/를")} 말할 때 박수 신호만 보내 주세요. 정확히 말하면 바로 칭찬해 주세요.`,
      ],
      recommendedWords: recWords,
      parentMessage: encourage,
    };
  }

  // ── 받침 탈락 ──
  if (errorType === "종성탈락") {
    const c = cueOf(tj);
    return {
      rootCause: `${targetQ}의 받침${tj ? ` '${tj}'` : ""} 소리가 빠져 '${childWord}'처럼 들려요. 글자 끝에서 입을 닫거나 혀를 멈추는 동작이 아직 어려운 상태예요.`,
      steps: [
        `받침이 있는 글자의 끝에서 입이 어떻게 닫히는지 거울로 함께 보세요.${c ? ` ${c.mouth}` : ""}`,
        `'${syl}'을 말하고 끝에서 잠깐 멈춰 보세요. 소리가 끝까지 닫히는지 ${c ? c.feel : "손바닥과 거울로 확인해요."}`,
        `'${withoutBatchim(syl)}'(받침 없이) → '${syl}'(받침까지) → '${targetWord}'(단어) 순서로 받침까지 이어 말해요.`,
        `받침이 빠지면 "끝에서 입을 꼭!" 하고 입 모양 신호만 보내 주세요. 다시 정확히 말하면 크게 칭찬해 주세요.`,
      ],
      recommendedWords: recWords,
      parentMessage: encourage,
    };
  }

  // ── 초성 탈락·첨가·모음·동화 등 자모를 하나 특정하기 어려운 경우 ──
  if (!tj || errorType === "모음 오류" || errorType === "동화" || errorType === "복합오류" || errorType === "초성첨가" || errorType === "음절첨가") {
    const what =
      errorType === "모음 오류" ? (tj && cj ? `모음 '${tj}'가 '${cj}'처럼 입 모양이 달라져` : "모음(입 모양)이 달라져") :
      errorType === "동화" ? "받침 소리가 옆 소리의 영향을 받아 바뀌어" :
      errorType === "초성첨가" || errorType === "음절첨가" ? "없던 소리가 끼어들어" :
      "소리가 달라져";
    return {
      rootCause: `${targetQ}가 '${childWord}'처럼 ${what} 들려요. 어느 소리가 달라졌는지 천천히 비교해 듣는 연습이 도움이 돼요.`,
      steps: [
        `거울 앞에서 ${targetQ}를 천천히 말하며 입 모양(입술 모양, 입을 벌린 크기)을 함께 관찰해요.`,
        `'${targetWord}'와 '${childWord}'를 번갈아 들려주고, 어느 쪽이 맞는 소리인지 아이가 손을 들어 고르게 해요.`,
        `글자 하나씩 정확히 말한 뒤(${chars.join(" – ")}) 이어서 단어 전체로 말해요.`,
        `일상에서 ${josa(targetWord, "을/를")} 만났을 때 한 번만 천천히 들려주고 따라 말하게 해요. 틀려도 지적하지 말고 바른 소리를 다시 들려주면 돼요.`,
      ],
      recommendedWords: recWords,
      parentMessage: encourage,
    };
  }

  // ── 초성 탈락: 첫소리가 통째로 빠짐 (예: 노트북 → 노으북) ──
  if (a.errorCategory === "탈락" && childJamo === "(없음)") {
    const oc = cueOf(tj);
    return {
      rootCause: `${targetQ}의 '${syl}'에서 첫소리 '${tj}' 소리가 빠져 '${childWord}'처럼 들려요. 입을 움직이지 않고 모음만 내는 것이 편해서 생기는 경우가 많아요.`,
      steps: [
        `거울 앞에서 '${oc ? oc.sound : tj}' 소리를 길게 내 보세요. ${oc ? oc.mouth : "혀와 입술이 움직이는 모습을 아이와 함께 거울로 확인해요."}${strengthNote(tj)}`,
        `'${oc ? oc.sound : tj}' 소리를 낸 경우와 빼고 모음만 낸 경우를 번갈아 들려주세요. ${oc ? oc.feel : "두 소리의 차이를 손바닥이나 목으로 느껴 보게 해요."}`,
        `'${oc ? oc.sound : tj}'(소리만) → '${syl}'(글자) → '${targetWord}'(단어) 순서로, 첫소리를 꼭 내고 이어 말해요.`,
        `일상에서 ${josa(targetWord, "을/를")} 말할 때 첫소리가 빠지면 입 모양 신호만 보내 주세요. '${tj}' 소리가 나오면 바로 칭찬해 주세요.`,
      ],
      recommendedWords: recWords,
      parentMessage: encourage,
    };
  }

  // ── 자음 대치(가장 흔한 경우): 목표 소리 기준으로 작성 ──
  const c = cueOf(tj);
  const cc = cj ? cueOf(cj) : null;
  const J = `'${tj}' 소리`;
  const K = cj ? `'${cj}' 소리` : "다른 소리";
  const cause =
    /파열음화/.test(errorType) ? `바람이 새어 나오는 ${J}를 혀로 막았다 터뜨리는 ${K}로 바꿔 말하고 있어요.`
    : /경음화/.test(errorType) ? `${J}에 힘을 너무 주어 된소리인 ${K}처럼 내고 있어요.`
    : /기음화/.test(errorType) ? `${J}에 숨을 세게 실어 거센소리인 ${K}처럼 내고 있어요.`
    : /치조음화|전방화/.test(errorType) ? `혀가 목 안쪽에서 앞쪽으로 옮겨져 ${J} 대신 ${K}를 내고 있어요.`
    : /연구개음화|후방화/.test(errorType) ? `혀가 앞쪽에서 뒤쪽으로 물러나 ${J} 대신 ${K}를 내고 있어요.`
    : /비음/.test(errorType) ? `${J}를 코로 내는 ${K}로 바꿔 말하고 있어요.`
    : /유음/.test(errorType) ? `혀를 가볍게 튕겨야 하는 ${J}를 ${K}로 바꿔 말하고 있어요.`
    : `${J}를 ${K}로 바꿔 말하고 있어요.`;
  const same = `'${syl}'`;
  return {
    rootCause: `${targetQ}의 ${same}에서 ${cause} 혀·입술의 위치와 바람의 흐름을 몸으로 느끼게 해 주는 것이 가장 효과적이에요.`,
    steps: [
      `거울 앞에서 '${c ? c.sound : tj}' 소리를 길게 내 보세요. ${c ? c.mouth : "혀와 입술의 위치를 아이와 함께 거울로 확인해요."}${strengthNote(tj)}`,
      `손바닥을 아이 입 앞에 대고 '${c ? c.sound : tj}'와 '${cc ? cc.sound : cj || "바뀐 소리"}'를 번갈아 내 보세요. ${c ? c.feel : "두 소리의 바람 차이를 손바닥으로 느껴 보게 해요."} 다르게 느껴지면 정답이에요.`,
      `'${c ? c.sound : tj}'(소리만) → '${syl}'(글자) → '${targetWord}'(단어) 순서로, 소리를 길게 낸 뒤 글자와 단어로 이어 말해요.`,
      `일상에서 ${josa(targetWord, "을/를")} 말할 때 틀리면 검지를 입 앞에 대는 신호만 보내 주세요. ${tj ? `'${tj}'` : "그"} 소리가 정확히 나오면 바로 칭찬해 주세요.`,
    ],
    recommendedWords: recWords,
    parentMessage: encourage,
  };
}
