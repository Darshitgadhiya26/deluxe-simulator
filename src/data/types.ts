export type Edition = 'full' | 'family';
export type Lang = 'gu' | 'hi' | 'en';
/** hi is optional: without it the Hindi table in lang.ts is used, then English */
export interface Text2 { gu: string; en: string; hi?: string }
export type Kind = 'mava' | 'paan' | 'shelf';
export type Fill = 'supari' | 'saunf' | 'gulkand' | 'topru' | 'tutti';
export type Finish = 'choc' | 'ice' | 'fire';

export interface Product {
  id: string;
  kind: Kind;
  name: Text2;
  editions: Edition[];
  /** true = 18+ only: the age check applies, and it must never be in a family build */
  adult: boolean;
  price: number;
  /** the shop level that sells it: 1 galla, 2 proper shop, 3 deluxe, 4 AC deluxe */
  level: number;
  /** what one piece takes out of the stock */
  uses: Record<string, number>;
  deluxe?: boolean;
  fill?: Partial<Record<Fill, number>>;
  finish?: Finish;
  /** made fresh on the counter although it is a simple thing */
  make?: 'gathiya' | 'soda';
  /** how it is counted, one and many: a bottle, two bottles */
  unit?: { gu: [string, string]; en: [string, string]; hi: [string, string] };
  place?: 'left' | 'front' | 'right' | 'freezer';
  varieties?: Text2[];
}
export interface Level { id: number; name: Text2; has: Text2; cost: number; /** આબરૂ needed */ rep: number; rent: number; customers: number; /** chance of a second item */ second: number; /** what is charged on top for things made by hand */ extra: number }
export interface StockItem { id: string; name: Text2; editions: Edition[]; pack: number; price: number; start: number; want: number; dries?: boolean; color: string }
export interface Customer {
  id: string;
  name: Text2;
  model: string;
  patienceSec: number;
  /** true = an 18+ sale is blocked in code */
  isMinor: boolean;
  walk: string;
  talk: string;
  /** product id: how often */
  orders: Record<string, number>;
  /** now and then these too, always in a longer order */
  extra?: Record<string, number>;
  /** 0 light, 1 medium, 2 strong; chuno the same */
  taste: { spice: number[]; chuno: number[] };
  /** How often each way of paying is used. Sums to 1. */
  payment: { cash: number; upi: number; udhaar: number; fakeUpi: number };
}
export type DialogueEvent = 'greet' | 'order' | 'also' | 'orderEnd' | 'askBig' | 'soda' | 'shopHi' | 'shopTalk' | 'shopBye' | 'shopSold' | 'spray' | 'tulsi' | 'check' | 'cert' | 'askAshwin' | 'askNirav' | 'askMukesh' | 'waiting' | 'happy' | 'okay' | 'angry' | 'wrongSpice' | 'muchChuno' | 'missing' | 'wrongItem' | 'noStock' | 'pay' | 'payExact' | 'kaloHi' | 'kaloVeg' | 'kaloLimbu' | 'kaloTalk' | 'kaloBye' | 'askMoney' | 'change' | 'shortChange' | 'extraChange' | 'chocolate' | 'refuseMinor' | 'leave' | 'thanks' | 'closing' | 'outOfStock' | 'lightGone' | 'lightBack' | 'darkness' | 'fire' | 'fireAte' | 'market' | 'kanaExtra' | 'kanaNone' | 'kanaBack' | 'kanaKeep' | 'kanaFree' | 'kanaDebt' | 'hired' | 'fetch' | 'fetched' | 'payUpi' | 'upiShow' | 'upiWait' | 'upiTrust' | 'upiCash' | 'upiDoubt' | 'upiLate' | 'paid' | 'fakeCaught' | 'fakeShame' | 'fakeWin' | 'fakeLost' | 'askCredit' | 'creditYes' | 'creditNo' | 'creditGo' | 'debtBack' | 'askSoft' | 'askLoud' | 'askWedding' | 'softPay' | 'softNo' | 'loudPay' | 'loudNo' | 'weddingPay' | 'collectGot' | 'collectPart' | 'collectNone' | 'up2' | 'up3' | 'up4' | 'lend' | 'newShop' | 'ac' | 'waitOut' | 'askOut' | 'gotOut' | 'comeIn' | 'exam' | 'examTwo' | 'examThree' | 'examOver' | 'examA' | 'examB' | 'examC' | 'examD' | 'goOut' | 'bringOut' | 'cow' | 'cowGone' | 'cowFeed' | 'water' | 'tea' | 'gathiya' | 'bankHello' | 'loanThanks' | 'loanYes' | 'loanNo' | 'loanHave' | 'loanOver' | 'emiMiss' | 'bankBye';
export interface DialogueLine { id: string; speaker: string; event: DialogueEvent; for?: Kind; gu: string; en: string; hi: string; /** the sentence as it was recorded, when a name in it was changed */ say?: string }
