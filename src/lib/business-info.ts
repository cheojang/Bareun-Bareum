// 전자상거래법 제10조 필수 표시 사항 — 단일 소스.
//
// 랜딩 푸터·이용약관·개인정보처리방침 세 곳에 같은 값이 노출되어야 하므로 값을 흩어두지 않는다.
// (결제는 2026-09부터 구글 플레이 인앱 결제 — 예전 KCP/토스 PG 관련 표기는 쓰지 않는다)

export const SERVICE_NAME = "바른발음";

/** 사업자등록증상 상호 — 서비스 브랜드명(바른발음)과 별개 */
export const COMPANY_NAME = "티엔피";

export const CEO_NAME = "유태봉";
export const BIZ_REG_NUMBER = "269-09-03462";
export const BIZ_ADDRESS = "경기도 성남시 분당구 미금로 184, 103동 403호(구미동, 까치마을)";

/**
 * 유선전화번호 — 카드사 심사 필수 항목.
 * 070 인터넷전화 번호를 발급받는 대로 이 값만 채우면 세 화면에 동시에 반영된다.
 * 빈 문자열이면 표시 자체를 생략한다(잘못된 값을 노출하는 것보다 낫다).
 */
export const BIZ_PHONE = "";

/**
 * 통신판매업 신고번호.
 * 직전년도 거래 50회 미만이거나 간이과세자면 신고 면제 대상이라 값이 없을 수 있다.
 * 면제 사업자는 미표기가 정상이며, KCP 심사 체크리스트도 이를 예외로 인정한다.
 */
export const MAIL_ORDER_REG_NUMBER = "";

/**
 * 고객 문의·개인정보 문의 메일 — 약관·처리방침·푸터 공통.
 * 예전 support@/privacy@sori-app.kr 은 존재하지 않는 도메인이라 메일이 전부 반송됐다
 * (남이 그 도메인을 등록하면 이용자 문의를 가로챌 수도 있음). 소유한 도메인으로 통일.
 * ⚠️ sori-care.com 은 아직 메일 수신(MX) 설정이 없다 — Cloudflare 이메일 라우팅으로
 *    이 주소를 실제 받는 메일함으로 전달하도록 켜야 한다.
 */
export const CONTACT_EMAIL = "support@sori-care.com";
