/**
 * 한국어 조사 자동 선택 — 받침 유무로 을/를·은/는·이/가·과/와를 고른다.
 * 단어 뒤에 조사를 고정해서 붙이면 "'사과'을"처럼 어색해지므로 변수를 문장에 넣을 때는 항상 이 함수를 쓴다.
 * (한글이 아닌 글자로 끝나면 받침 없는 쪽을 쓴다)
 */
export function josa(word: string, pair: "을/를" | "은/는" | "이/가" | "과/와"): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  const hasBatchim = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
  const [withB, without] = pair.split("/");
  return word + (hasBatchim ? withB : without);
}
