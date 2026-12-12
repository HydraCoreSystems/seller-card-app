/**
 * Claim tracker. The seller pastes a sale thread and gets the claims back lot by lot.
 *
 * Claims are always a timestamp call. The order claims arrived is the only order: the first claim wins
 * the lot, and every later claim is an alternate, in the same order. There is no tie, no disputed
 * state, and nothing here lets a seller choose a winner, because a judgment call is playing favorites.
 *
 * Arrival order is read from the times in the paste, down to the second when the paste has them. Two
 * claims that show the same minute still fall in the order they arrived: by their seconds when the
 * paste has seconds, and otherwise by their place in the paste, which is the order the thread was read.
 *
 * Two kinds of paste are read: a thread copied from Facebook, and a connector export
 * with "[n] Name | time" headers and indented "Reply:" lines.
 */
import { unicodeNameKey } from './buyers';

export interface ThreadComment {
  /** Position in the thread as pasted, from 0. */
  index: number;
  author: string;
  body: string;
  /** The time as it appeared, like "5m" or "2026-10-23T13:29:16.000-04:00". */
  timeHint: string | null;
  fromSeller: boolean;
  /** Index of the top level comment this replies to, when the paste shows nesting. */
  parent: number | null;
}

export type ClaimKind = 'claim' | 'backup';

export interface Claim {
  commentIndex: number;
  author: string;
  lot: number;
  kind: ClaimKind;
  timeHint: string | null;
  /** Lot whose comment this claim sits under, or 0 for the open thread. */
  section: number;
  text: string;
}

export interface LotClaims {
  lot: number;
  /** The seller's own comment that opened the lot, when the thread has one. */
  label: string | null;
  /** Live claims in arrival order, then backups ("next") in arrival order. The first claim wins. */
  queue: Claim[];
  /** Claims the buyer took back later in the thread. */
  released: Claim[];
  /** Everything else said under this lot, for the seller to read. It never changes the order. */
  others: ThreadComment[];
}

export interface ClaimReport {
  comments: ThreadComment[];
  lots: LotClaims[];
  /** Comments that read like claims or take backs but name no lot the app could place. */
  unplaced: ThreadComment[];
}

export interface ClaimOptions {
  /** The seller's name as it shows on Facebook. */
  sellerName?: string;
  /** The sale's lots, so lot comments can be matched by plant name. */
  lots?: { number: number; name: string }[];
  /** Highest lot number in the sale, so prices and leaf counts aren't read as lots. */
  maxLot?: number;
}

/* ---------- reading the paste ---------- */

const BADGES = [
  'top fan', 'author', 'admin', 'moderator', 'top contributor', 'rising contributor',
  'group expert', 'new member', 'conversation starter', 'valued commenter', 'all star contributor',
  'founding member', 'visual storyteller', 'greeter', 'group admin', 'group moderator',
];
const SELLER_BADGES = new Set(['author']);

const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*';
const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day';
const TIME_HINT = new RegExp(
  `^(?:\\d+\\s?(?:s|m|h|d|w|y|min|mins|hr|hrs|wk|wks)|just now|yesterday(?: at .+)?|${WEEKDAY} at .+|${MONTH} \\d{1,2}(?:,? \\d{4})?(?: at .+)?)$`,
  'i',
);
const META_WORDS = /^(?:like|reply|share|edited|send|follow|hide|see translation)$/i;
const NOISE = [
  /^view (?:all |\d+ )?(?:more |previous )?(?:comments?|replies|reply)/i,
  /^hide (?:replies|reply)/i,
  /^(?:most relevant|all comments|newest|top comments|oldest)$/i,
  /^write a (?:public )?(?:comment|reply)/i,
  /^comment as /i,
  /^press enter to post/i,
  /^\d+ repl(?:y|ies)$/i,
  /^.+ replied$/i,
  /^.+ replied · \d+ repl(?:y|ies)$/i,
  /^(?:gif|sticker|photo|image may contain.*)$/i,
];

const CONNECTOR_TOP = /^\[\d+\]\s+(.+?)\s+\|\s+(\S+)\s*$/;
const CONNECTOR_REPLY = /^Reply:\s+(.+?)\s+\|\s+(\S+)\s*$/;
const UNKNOWN_AUTHOR = /^\(author name not returned.*\)$/i;

/** The same name key shipping and totals use, in any alphabet, so two buyers never merge into one person. */
function norm(s: string): string {
  return unicodeNameKey(s);
}

/** "@[1738965192:2048:Phil Achleman] sold" reads as "@Phil Achleman sold". */
export function cleanMentions(text: string): string {
  return text.replace(/@\[\d+:\d+:([^\]]+)\]/g, '@$1');
}

/** The words of a comment with any opening @mentions taken off. */
export function spoken(body: string, names: string[]): string {
  let t = cleanMentions(body).trim();
  while (t.startsWith('@')) {
    const hit = names.find((n) => n && t.slice(1).toLowerCase().startsWith(n.toLowerCase()));
    t = hit ? t.slice(1 + hit.length).trim() : t.replace(/^@\S+/, '').trim();
  }
  return t;
}

function isMetaLine(line: string): { meta: boolean; time: string | null } {
  const parts = line
    .split(/\s*[·•|]\s*|\s{2,}/)
    .flatMap((p) => p.split(/(?<=\d[smhdwy])(?=[A-Z])|(?<=[a-z])(?=Like|Reply|Share)/))
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return { meta: false, time: null };
  let time: string | null = null;
  let sawMetaWord = false;
  for (const p of parts) {
    if (TIME_HINT.test(p)) time = time ?? p;
    else if (META_WORDS.test(p)) sawMetaWord = true;
    else {
      const words = p.split(/\s+/);
      const t = words[0] && TIME_HINT.test(words[0]) ? words[0] : null;
      const rest = t ? words.slice(1) : words;
      if (rest.length && rest.every((w) => META_WORDS.test(w))) {
        time = time ?? t;
        sawMetaWord = true;
      } else {
        return { meta: false, time: null };
      }
    }
  }
  return { meta: time !== null || sawMetaWord, time };
}

function stripBadge(line: string): { text: string; badge: string | null } {
  const lower = line.toLowerCase();
  for (const b of BADGES) {
    if (lower === b) return { text: '', badge: b };
    if (lower.endsWith(b) && lower.length > b.length) {
      const text = line.slice(0, line.length - b.length).replace(/[\s·]+$/, '');
      if (text) return { text, badge: b };
    }
  }
  return { text: line, badge: null };
}

export function isConnectorExport(lines: string[]): boolean {
  return lines.some((l) => CONNECTOR_TOP.test(l.trim()));
}

function parseConnector(lines: string[], sellerName: string): ThreadComment[] {
  // The post's own author, printed above the comments, is the seller.
  const authorLine = lines.find((l) => /^Author:\s+/.test(l.trim()));
  const sellers = [norm(sellerName), norm(authorLine?.trim().replace(/^Author:\s+/, '') ?? '')].filter(Boolean);
  const start = lines.findIndex((l) => CONNECTOR_TOP.test(l.trim()));
  const out: ThreadComment[] = [];
  let current: ThreadComment | null = null;
  let lastTop: number | null = null;
  for (const raw of lines.slice(start)) {
    const line = raw.trim();
    if (/^={5,}$|^-{5,}$/.test(line)) continue;
    const m = line.match(CONNECTOR_TOP) ?? line.match(CONNECTOR_REPLY);
    if (m) {
      const isReply = !CONNECTOR_TOP.test(line);
      const author = UNKNOWN_AUTHOR.test(m[1]) ? 'Unknown' : m[1];
      current = {
        index: out.length,
        author,
        body: '',
        timeHint: m[2],
        fromSeller: sellers.includes(norm(author)),
        parent: isReply ? lastTop : null,
      };
      if (!isReply) lastTop = current.index;
      out.push(current);
      continue;
    }
    if (current && line) current.body = current.body ? `${current.body}\n${line}` : line;
  }
  return out;
}

/** The line Skrybix puts at the foot of every lot card. It is never a comment and never claim text. */
const ORIGIN_LINE = /^made with skrybix\b/i;
const LOT_ONLY = /^lot\s*#?\s*\d+\s*$/i;

/** A lot card as the app writes it, folded into one seller comment: "Lot 11: Hoya sp. Vietnam $25" and the rest. */
function cardBody(lines: string[]): string {
  const head = lines[0].trim();
  if (!LOT_ONLY.test(head)) return lines.join('\n');
  const rest = lines.slice(1);
  const takeLine = (re: RegExp) => {
    const i = rest.findIndex((l) => re.test(l));
    return i < 0 ? null : rest.splice(i, 1)[0];
  };
  const plant = takeLine(/^plant:/i);
  const price = takeLine(/^(?:price:|auction\b)/i);
  const name = plant ? plant.replace(/^plant:\s*/i, '') : rest.length && !PRICED.test(rest[0]) ? rest.shift() : '';
  const money = price ? price.replace(/^price:\s*/i, '') : '';
  const first = `${head}${name ? `: ${name}` : ''}${money ? ` ${money}` : ''}`;
  return [first, ...rest].join('\n');
}

const TIME_TOKEN = '(?:\\d+\\s?(?:s|m|h|d|w|y|min|mins|hr|hrs|wk|wks)|just now)';
// Furniture glued to the end of a line: "sold 3m Like Reply".
const FURNITURE_TAIL = new RegExp(`^(.*\\S)\\s+(${TIME_TOKEN}\\s+(?:Like|Reply)(?:\\s+(?:Like|Reply|Share|Edited))*(?:\\s+\\d+)?)\\s*$`, 'i');
// Furniture glued to the front of the next line: "3m Like Reply Marcus Bell".
const FURNITURE_HEAD = new RegExp(`^(${TIME_TOKEN}\\s+(?:(?:Like|Reply|Share|Edited)\\s+)+|Like\\s+Reply\\s+)(?=\\S)`, 'i');

/**
 * What a phone recognizer hands back groups text by blocks, not by lines, so the Like and Reply row often
 * comes glued to the comment before it or the name after it. This puts the furniture back on its own line.
 */
export function unglueFurniture(line: string): string[] {
  const out: string[] = [];
  let rest = line.trim();
  for (let guard = 0; guard < 6 && rest; guard += 1) {
    const head = rest.match(FURNITURE_HEAD);
    if (head && rest.length > head[0].length) {
      out.push(head[1].trim());
      rest = rest.slice(head[0].length).trim();
      continue;
    }
    const tail = rest.match(FURNITURE_TAIL);
    if (tail) {
      out.push(...unglueFurniture(tail[1]), tail[2].trim());
      return out;
    }
    break;
  }
  if (rest) out.push(rest);
  return out;
}

function parseCopied(rawLines: string[], sellerName: string): ThreadComment[] {
  const lines = rawLines.flatMap(unglueFurniture);
  const seller = norm(sellerName);
  const out: ThreadComment[] = [];
  let block: string[] = [];
  let sellerBadge = false;

  const flush = (time: string | null) => {
    let b = block;
    // A reaction count left over from the comment before.
    while (b.length > 1 && /^\d+$/.test(b[0])) b = b.slice(1);
    if (b.length === 1 && /^\d+$/.test(b[0])) b = [];
    // A lot card pasted on its own has no author line. The card is the seller's lot, not a person named "Lot 11".
    if (b.length && lotHeading(b[0]) !== null) {
      out.push({
        index: out.length,
        author: sellerName.trim() || 'Seller',
        body: cardBody(b),
        timeHint: time,
        fromSeller: true,
        parent: null,
      });
      block = [];
      sellerBadge = false;
      return;
    }
    if (b.length) {
      const author = b[0];
      out.push({
        index: out.length,
        author,
        body: b.slice(1).join('\n').trim(),
        timeHint: time,
        fromSeller: sellerBadge || (seller !== '' && norm(author) === seller),
        parent: null,
      });
    }
    block = [];
    sellerBadge = false;
  };

  // "Lot 12" on its own line opens a card only when card lines follow it. A buyer's bare "Lot 12" does not.
  const opensCard = (at: number) => {
    const next = lines.slice(at + 1).map((l) => l.trim()).filter(Boolean).slice(0, 6);
    return next.some((l) => ORIGIN_LINE.test(l) || /^(?:plant|price):/i.test(l));
  };

  for (const [at, raw] of lines.entries()) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (NOISE.some((r) => r.test(trimmed))) continue;
    if (ORIGIN_LINE.test(trimmed)) {
      // The foot of a lot card. It closes the card, so whatever follows is a new comment.
      const cardAt = block.findIndex((l) => lotHeading(l) !== null);
      if (cardAt === 0 || (cardAt === 1 && block.length > 1)) flush(null);
      continue;
    }
    const meta = isMetaLine(trimmed);
    if (meta.meta) {
      if (block.length) flush(meta.time);
      else if (meta.time && out.length && out[out.length - 1].timeHint === null) {
        out[out.length - 1].timeHint = meta.time;
      }
      continue;
    }
    // A line that is only "Lot 12" opens a lot card, so whatever came before it is finished.
    if (LOT_ONLY.test(trimmed) && block.length && opensCard(at)) flush(null);
    const { text: line, badge } = stripBadge(trimmed);
    if (badge && SELLER_BADGES.has(badge)) sellerBadge = true;
    if (!line) continue;
    block.push(line);
  }
  if (block.length) flush(null);
  return out;
}

/** Splits a pasted thread into comments, in the order they were pasted. */
export function parseThread(text: string, sellerName = ''): ThreadComment[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  return isConnectorExport(lines) ? parseConnector(lines, sellerName) : parseCopied(lines, sellerName);
}

/* ---------- times ---------- */

/** The time written on claims that came from screenshots, so a pasted export can still be read back. */
export const SCREENSHOT_TIME = 'screenshot';

/** "1:29:16 PM" for exact times; anything else as it came. */
export function showTime(hint: string | null): string | null {
  // Claims read from screenshots carry no time. Their place in the screenshots is their order.
  if (!hint || hint === SCREENSHOT_TIME) return null;
  const iso = hint.match(/^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2}):(\d{2})/);
  if (!iso) return hint;
  const h = Number(iso[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${iso[2]}:${iso[3]} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** When a claim arrived, as milliseconds, when its time is exact. */
function exactMs(hint: string | null): number | null {
  if (!hint || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(hint)) return null;
  const ms = Date.parse(hint);
  return Number.isNaN(ms) ? null : ms;
}

/** How long ago a claim was made, in minutes, from a hint like "5m", "2h" or "just now". */
function ageMinutes(hint: string | null): number | null {
  if (!hint) return null;
  const h = hint.trim().toLowerCase();
  if (h === 'just now') return 0;
  const m = h.match(/^(\d+)\s?(s|m|min|mins|h|hr|hrs|d|w)$/);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === 's' ? n / 60 : m[2].startsWith('m') ? n : m[2].startsWith('h') ? n * 60 : m[2] === 'd' ? n * 1440 : n * 10080;
}

/**
 * The one ordering rule for claims: earliest arrival first. Exact times decide by the second. Ages like
 * "5m" decide when they differ, the older claim first. Anything still equal, or with no usable time, falls
 * to the place in the paste. It never returns zero for two different comments, so no two claims tie.
 */
export function arrivedBefore(a: Claim, b: Claim): number {
  const ta = exactMs(a.timeHint);
  const tb = exactMs(b.timeHint);
  if (ta !== null && tb !== null && ta !== tb) return ta - tb;
  const aa = ageMinutes(a.timeHint);
  const ab = ageMinutes(b.timeHint);
  if (ta === null && tb === null && aa !== null && ab !== null && aa !== ab) return ab - aa;
  return a.commentIndex - b.commentIndex;
}

/* ---------- reading claims ---------- */

const LOT_HEAD = /^(?:lot\s*#?\s*(\d+)|#\s*(\d+)\b|(\d+)\s*[.):])/i;
const PRICED = /\$\s?\d/;

/** The lot a seller's comment introduces, like "Lot 4: Hoya kerrii". */
export function lotHeading(body: string): number | null {
  const m = body.trim().match(LOT_HEAD);
  if (!m) return null;
  const lot = Number(m[1] ?? m[2] ?? m[3]);
  return Number.isSafeInteger(lot) ? lot : null;
}

function isBareLotList(body: string): boolean {
  return /^[\s#\d,&+]*(?:and[\s#\d,&+]*)*$/i.test(body) && /\d/.test(body);
}

type Intent = 'claim' | 'backup' | 'release' | null;
type Act = Exclude<Intent, null>;

/*
 * Intent is read by clause, never by any word anywhere. A comment is split at its commas and sentences, each
 * clause is asked what act it performs, and ordinary words that only look like acts are set aside first:
 * "next Friday" and "next day shipping" are times, not a buyer asking to be next, "could not pass this up"
 * is the opposite of passing, and "do not want to miss it" wants the lot very much. A question clause never
 * performs an act, so "Is lot 3 sold?" claims nothing, while a claim clause beside a question still claims:
 * "Sold, if you have at least insulation! Maybe a heat pack?" Genuine acts run in reading order,
 * so "claim lot 3, actually never mind" takes the claim back and "never mind, claim lot 3" claims. Inside
 * one clause a release word qualifies a claim word ("release my claim", "wrote sold on the wrong one") and
 * a backup word qualifies one too ("next sold", "sold next").
 *
 * Conditional claims keep the behaviour they have always had. "Claim lot 3 if shipping is free" and "claim
 * if Jane passes" count as claims: the clause before the condition is the act, and words inside the
 * condition, like another buyer releasing, are not the speaker's act. Changing that needs a ruling first.
 */

interface Clause {
  text: string;
  /** The clause was closed by a question mark. */
  asked: boolean;
  /** Where the clause sits in the comment as written. */
  at: number;
  end: number;
}

function clausesOf(words: string): Clause[] {
  const text = words.replace(/’/g, "'");
  const out: Clause[] = [];
  let at = 0;
  for (const m of text.matchAll(/[.!?;,:]+|\n+|\s+\bbut\b\s+|\s+[-–—]\s+/gi)) {
    // A comma continuing a numeric list belongs to that object, not a new act.
    if (m[0] === ',' && /\d$/.test(text.slice(at, m.index))) {
      // "next on 8, 9 for me" changes acts at the comma. "next on 8, 9" continues the list.
      const request = /^(?:\s*)(?:lots?\s*)?#?\d+\s+(?:(?:for|to) )?me\b/i.test(text.slice(m.index + 1));
      if (!request && listRest(text, m.index).lots.length) continue;
    }
    out.push({ text: text.slice(at, m.index).toLowerCase(), asked: m[0].includes('?'), at, end: m.index });
    at = m.index + m[0].length;
  }
  out.push({ text: text.slice(at).toLowerCase(), asked: false, at, end: text.length });
  return out.filter((c) => c.text.trim());
}

/** A clause with its greeting and filler taken off, so its first real word can be read. */
function opening(text: string): string {
  let t = text.trim();
  for (let guard = 0; guard < 4; guard += 1) {
    const next = t.replace(/^(?:hey|hi|hello|so|and|well|ok|okay|sorry|please|thanks|thank you)\b\s*/, '');
    if (next === t) break;
    t = next;
  }
  return t;
}

/** A question, with or without its question mark: "is lot 3 sold", "can I claim it", "any more of these". */
function isQuestion(clause: Clause): boolean {
  if (clause.asked) return true;
  // An unpunctuated first-person join request takes a queue object.
  if (QUEUE_HAS_IT.test(opening(clause.text)) && /^any(?:one|body)\b/.test(opening(clause.text))) return false;
  if (/^can i join (?:the )?(?:line|queue)\b/.test(opening(clause.text))) return false;
  const t = opening(clause.text);
  if (/^(?:do not|don't|dont|have to|had to)\b/.test(t)) return false;
  return (
    /^(?:is|are|was|were|does|did|has|have|had|who|when|where|why)\b/.test(t) ||
    /^(?:can|could|would|will|do)\s+(?:i|you|we|it|this|that|he|she|they|there|someone|anyone|anybody)\b/.test(t) ||
    /^(?:what|how)\s+(?:is|are|was|were|do|does|did|can|could|would|much|many|about|long)\b/.test(t) ||
    /^any\s+(?:more|chance|left|of)\b/.test(t) ||
    // Question shape without a mark: a wh word opening the clause, an any-word asking about someone, or a
    // modal opening ahead of a noun phrase subject ("can lot 3 be mine", "could this be mine").
    /^(?:who|whose|whom|which|what)\b(?!\s+(?:a|an)\b)/.test(t) ||
    (/^any(?:one|body)?\b/.test(t) && !/^any(?:one|body)(?:\s+else)?\s+(?:can|could|may|should|is welcome)\b/.test(t)) ||
    /^(?:can|could|would|will|may|might|should)\s+(?:lots?|#|\d|the|this|that|these|those|my)\b/.test(t) ||
    /^(?:may|might|should|shall)\s+(?:i|we)\b/.test(t) ||
    // Asking about the state of a lot, or asking to be told it: "lot 3 claimed yet", "wondering if lot 3 is
    // claimed", "tell me if", "let me know whether", "curious who has it".
    /^(?:i\s+(?:am\s+|'m\s+)?)?(?:just\s+)?(?:wondering|wonder|curious|checking|asking|want to know|need to know|trying to see|trying to find out|tell me|let me know|do you know|does anyone know|anyone know|anybody know|know)\s+(?:if|whether|who|what|which|when|where|how|about|is|are)\b/.test(t) ||
    /^(?:am|are)\s+(?:i|we)\b/.test(t) ||
    /^(?:is\s+)?(?:lots?\s*#?\s*\d+|#\s*\d+|this(?:\s+one)?|it|that(?:\s+one)?)\s+(?:is\s+)?(?:still|yet)\s+(?:up for grabs|available|open|for sale|free|there|around|unclaimed|up)\b/.test(t) ||
    /^(?:is it|am i|are we)?\s*(?:too late|not too late|still time|in time)\b/.test(t) ||
    /\b(?:claimed|sold|taken|available|open|free|gone)\s+or\s+(?:still\s+|not\s+)?(?:available|not|claimed|sold|open|free|taken|gone)\b/.test(t) ||
    /^(?:please\s+)?(?:i\s+(?:was|am|'m|have been|'ve been)\s+)?(?:just\s+)?(?:wondering|wanting to know|wanting to see|hoping to find out|hoping to know|please advise|advise|curious|checking|asking|trying to find out|trying to see|tell me|let me know)\b.*\b(?:if|whether|who|what|which|when|where|how)\b/.test(t) ||
    (/\byet\s*$/.test(t) && !/^(?:i|we|claim|sold|mine|dibs|i'?ll)\b/.test(t))
  );
}

/**
 * True when any clause of a comment asks a question, by the same clause logic that keeps a
 * question from claiming. The claims screen uses it to set questions waiting for an answer
 * apart from other talk. A separate question can wait beside a claim on a different lot.
 */
export function isQuestionComment(body: string): boolean {
  return clausesOf(spoken(body, [])).some(isQuestion);
}

/**
 * True when the word at this place is said not to happen: "could not pass this up", "don't cancel", "no
 * backup needed", "not going to claim". Only a negation standing right at the word counts, so "no wait,
 * claim" and "can't wait to claim" still claim.
 */
function negatedAt(text: string, at: number): boolean {
  return /(?:\b(?:not|never|cannot|can't|cant|couldn't|couldnt|won't|wont|don't|dont|didn't|isn't|ain't|no longer)(?:\s+(?:going to|gonna|want to|be|really|actually|a|the|my))?|\bno)\s*$/.test(
    text.slice(0, at),
  );
}

/** True when a pattern lands somewhere in the clause that the check accepts. */
function lands(text: string, pattern: RegExp, ok: (m: RegExpExecArray) => boolean = () => true): boolean {
  for (const m of text.matchAll(pattern)) {
    if (!negatedAt(text, m.index) && ok(m)) return true;
  }
  return false;
}

/*
 * Governing context and semantic slots, never the word a tail happens to open with.
 *
 * A pronoun or an order bound to a take back verb ("drop it", "cancel my order") is read by the slots
 * behind it. Courtesy phrases come off whole first, so "thanks so much", "please and thank you" and
 * "with much regret" can never decide anything. The complement of the verb, up to any reason clause,
 * is then asked only whether it fills a talk slot: an external venue or channel, another object, a
 * delivery destination, source, recipient or method. A time word fills no slot and never vetoes a
 * reason, wherever it sits: "I got laid off Friday" and "to make rent in January" let go. A reason,
 * a reconsidering idiom, this sale or my own order named, or nothing at all is a clear release.
 * Anything else ("whenever you ship", "sometime this week", a manner adverb) is open: on its own the
 * bound release stands, because no talk slot refused it, while an explicit claim in the same comment
 * governs it as handling talk. Only a clause naming the claim, spot or lot itself as let go, a clear
 * release above, or a change of mind takes a claim beside it back. See actsOf and readings.
 */
const COURTESY_PHRASE =
  /\b(?:and\s+)?(?:many\s+|much\s+|so\s+many\s+)?(?:thank you|thank u|thanks|thx)(?!\s+to\b)(?:\s+(?:so|very|ever so)\s+much|\s+a\s+(?:lot|bunch|million|ton)|\s+kindly|\s+again|\s+much)?\b|\bappreciate\s+(?:it|that|you)(?:\s+so\s+much)?\b|\b(?:i am|i'm|im)?\s*(?:so|very|really)?\s*sorry(?:\s+about\s+(?:that|this|it)|\s+for\s+the\s+(?:trouble|inconvenience|confusion|mix ?up|hassle|delay))?\b|\bwith\s+(?:much\s+|great\s+|deep\s+|real\s+)?(?:regret|sadness|apologies|gratitude|appreciation|thanks)\b|\bwith\s+a\s+heavy\s+heart\b|\b(?:my\s+)?apologies\b|\b(?:i\s+)?apologize\b|\bfor\s+the\s+(?:trouble|inconvenience|confusion|mix ?up|hassle|delay)\b|\bplease\b|\bkindly\b/gi;

/** Courtesy removed whole, repeatedly, so stacked courtesies leave the act they rode on. */
function stripCourtesy(text: string): string {
  // A courtesy head carries its own complement to the end of the tail it rides on, so the words
  // inside it decide nothing: "thank you for understanding", "thanks for considering me",
  // "apologies to everyone". Only tails and queue followers come through here, never a whole clause.
  let t = text
    .replace(/\b(?:thank you|thank u|thanks|thx|appreciate it|grateful)\s+(?:for|from)\b.*$/i, ' ')
    .replace(/\bsorry\s+(?:for|to|about)\b.*$/i, ' ')
    .replace(/\b(?:greatly\s+|much\s+|deeply\s+|really\s+|truly\s+|so\s+|very\s+)*appreciated(?:\s+(?:greatly|much|deeply|really|truly|so|very))*\b/gi, ' ')
    .replace(/\b(?:i\s+)?appreciate\s+(?:it|that|you)(?:\s+(?:so|very|ever|really|truly|much|kindly|greatly|deeply))+?\b/gi, ' ')
    // Obliged, pardon and excuse are courtesy heads, indeed intensifies thanks, and a vocative
    // naming the room decides nothing: "much obliged", "many thanks indeed", "sorry everyone".
    .replace(/\b(?:much\s+)?obliged\b|\b(?:pardon|excuse)\s+me\b|\b(?:many\s+|much\s+)?(?:thanks|thank you)\s+indeed\b|\b(?:everyone|everybody|folks)\b/gi, ' ')
    .replace(/\b(?:with\s+(?:much\s+|great\s+|deep\s+)?|my\s+)?apologies\s+to\b.*$/i, ' ')
    // Intensifiers and adjectives ride on the courtesy head, however many stack up:
    // "thank you so very much", "thanks ever so kindly", "thanks a whole lot",
    // "with sincere thanks", "with heartfelt gratitude".
    .replace(/\b(?:and\s+)?(?:thank you|thank u|thanks|thx)(?:\s+(?:so|very|ever|really|truly|much|kindly|again))*\s+a\s+(?:\w+\s+)?(?:lot|bunch|ton|million)(?:\s+times)?\b/gi, ' ')
    .replace(/\b(?:and\s+)?(?:thank you|thank u|thanks|thx)(?:\s+(?:so|very|ever|really|truly|much|kindly|again))+\b/gi, ' ')
    .replace(/\bwith\s+(?:my\s+|our\s+)?(?:\w+\s+)?(?:regret|reluctance|sadness|apologies|gratitude|appreciation|thanks)\b/gi, ' ');
  for (let guard = 0; guard < 5; guard += 1) {
    const next = t.replace(COURTESY_PHRASE, ' ').replace(/\s+/g, ' ');
    if (next === t) break;
    t = next;
  }
  return t;
}

/** Words that name a time, so a preposition in front of one is never a destination. */
const TIME_OBJECT =
  /^(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?$|^(?:today|tomorrow|tonight|noon|midnight|weekend|week|month|year|lunch|dinner|breakfast|supper|schedule|payday|christmas|thanksgiving|easter|school|church|bedtime|vacation|holiday|meeting|morning|afternoon|evening|night|hour|minute|first|january|february|march|april|may|june|july|august|september|october|november|december|\d)/;
/** This sale and the speaker's own place in it, never an external venue or another object. */
const SELF_SLOT =
  /\b(?:from|off|on|for|of|in)\s+(?:my|our|the|this)\s+(?:order|claim|spot|sale|lot|item|line|queue|list)\b/g;
const RECONSIDER =
  /\b(?:on second thought|after thinking(?: it over)?|thinking it over|on reflection|changed my mind|change of heart)\b/g;

type TailKind = 'clear' | 'open' | 'talk';

/** Where a reason clause begins in a tail, or nothing. Its words are never the verb's complement. */
function reasonAt(t: string): number | null {
  const found: number[] = [];
  for (const pattern of [
    /\b(?:because|since|due to|owing to)\b/,
    /\bso\s+(?:i|we)\b/,
    /\bfor\s+(?:\w+\s+){0,3}?(?:reasons?|emergency|expenses|hardship|bills)\b/,
    /\bas\s+(?:money|things|work|rent|my|our)\b/,
    PURPOSE_TO,
    /^\s*(?!(?:wherever|somewhere|whenever|when|while|before|after)\b)(?:\w+\s+){0,2}?(?:is|was|are|were|got|died|broke|came|went|changed|fell|ran)\b/,
  ]) {
    const m = t.match(pattern);
    if (m) found.push(m.index!);
  }
  // A subject said outright opens its own clause: "I got laid off", "my hours got cut". A pronoun a
  // subordinator or a preposition governs does not: "after I wrap it", "by my office", "and I will pay".
  for (const m of t.matchAll(/\b(i|we|my|our)\b/g)) {
    const prev = t.slice(0, m.index).trim().split(/\s+/).pop() ?? '';
    const governed =
      /^(?:before|after|when|while|as|until|once|if|unless|whenever|and|so|from|in|into|on|onto|at|by|to|for|with|near|inside|outside|under|behind|beside|over|the|a|an)$/.test(prev);
    if (!governed) found.push(m.index);
  }
  return found.length ? Math.min(...found) : null;
}

/** Containers and places a thing can be put, so a bare or indefinite phrase can still be explicit. */
const PLACE_NOUN =
  /^(?:box|boxing|envelope|tote|crate|bag|bin|carton|parcel|package|mailbox|shelf|shelves|stand|counter|porch|awning|gate|fence|door|doorstep|driveway|curb|office|store|shop|house|home|room|garage|truck|car|cart|case|cabinet|window|table|desk|floor|yard|building|address|location|place|spot|pile|stack)$/;

/** Abstract by shape: a state, a condition, a money or time pressure, never a thing a parcel can be put in or on. */
const ABSTRACT_WORD =
  /^(?:income|debt|debts|bill|bills|rent|budget|money|funds|family|health|life|cost|costs|hardship|layoff|layoffs|pay|school|trouble|need|stress|strain|job|jobs|work|loss|bind|crunch|pinch|duress|illness|sickness|surgery|move|divorce|baby|kid|kids|hours|shift|shifts|week|weeks|reason|reasons|grounds|financial|medical|personal|emotional|economic|pressure|emergency|emergencies|circumstances|necessity|savings|expenses|mortgage|repairs?|taxes|fees?|care|time|difficulty|difficulties|situation|changes?|constraints?|limits?|concerns?|doubts?|worry|worries|timing|priorities|obligations?|commitments?|issues?|problems?|setbacks?|uncertainty|illness|recovery)$/;
function abstractPhrase(words: string[]): boolean {
  return words.some((w) => ABSTRACT_WORD.test(w));
}

/** True when a verb complement fills a talk slot: external venue, another object, or a delivery place. */
function talkSlot(c: string): boolean {
  // Another seller, shop, auction or platform is never this sale: named by kind or by brand, anywhere in the complement.
  if (/\b(?:sellers?|vendors?|merchants?|retailers?|suppliers?|platforms?|marketplace|auctions?|shops?|stores?|sites?|websites?|apps?|ebay|etsy|poshmark|mercari|offerup|craigslist|depop|temu|shein|walmart|target|costco|kroger|amazon)\b/.test(c)) return true;
  if (/\b(?:other|another|elsewhere|somewhere|wherever|anywhere)\b/.test(c)) return true;
  if (/\b(?:usps|ups|fedex|dhl|curbside|pick ?up|delivery|shipping|mail|mailbox|postal|courier|drop ?off)\b/.test(c)) return true;
  if (/\b(?:via|through|using)\s+(?!no\b|not\b)\w/.test(c)) return true;
  if (/\boff\b/.test(c)) return true;
  // A place said as a bare adverb, or a person a parcel is left with, is a delivery slot:
  // "drop it downstairs", "drop it outside", "drop it with the building doorman".
  if (/^\s*(?:downstairs|upstairs|indoors|outdoors|outside|inside)\b/.test(c)) return true;
  if (/\bwith\s+(?:the\s+)?(?:\w+\s+){0,4}?(?:driver|carrier|courier|packer|handler|concierge|doorman|porter|attendant|receptionist|clerk|dispatcher|operator)\b/.test(c)) return true;
  // A recipient: "to my sister", "to the house", or a name standing alone at the end, "to Cy".
  // A purpose ("to cover rent") is a reason and was already cut away from the complement.
  if (/\bto\s+(?:the|a|an|my|your|his|her|their|our|me|us|him|them|someone|somebody)\b/.test(c)) return true;
  if (/\bto\s+\w+\s*$/.test(c)) return true;
  // Another object after "for": "for 4 plates", "for that vase", "for my sister". A time is not one.
  for (const m of c.matchAll(/\bfor\s+(?:\d+\s+|that\s+|those\s+|these\s+|this\s+|a\s+|an\s+|the\s+|my\s+|your\s+|his\s+|her\s+|their\s+|our\s+)(\w+)/g)) {
    if (!TIME_OBJECT.test(m[1]) && !/^(?:while|bit|now|me|us)$/.test(m[1])) return true;
  }
  // Prepositional phrases are read by the slot they fill, in the order they attach to the verb.
  // Accompaniment and circumstance openers ("with bills piling up", "amid layoffs at work",
  // "with a sick kid at home") name why a buyer lets go, never where a thing goes, and a bare or
  // indefinite phrase behind one still belongs to that circumstance. A place is explicit when it
  // is definite ("right in the box", "completely from the shelf", "under the awning"), or when a
  // bare or indefinite phrase names a container or place itself ("in a sturdy box"). An abstract
  // bare or indefinite phrase ("under financial strain", "on a fixed income", "over a family
  // emergency") fills no delivery slot. A possessive phrase is read by its head noun, so advice
  // a doctor gave is a reason while a sister's house is a place. A time ("in January", "at once")
  // is never a place, whatever preposition carries it.
  let circumstance = false;
  for (const m of c.matchAll(
    /\b(out of|in|into|on|onto|at|by|from|past|with|amid|among|during|given|despite|without|near|inside|outside|under|underneath|beneath|below|above|atop|upon|between|against|within|behind|beside|alongside|across|over|around|along|towards?)(?:\s+(?:behind|underneath|under|beneath|below|above|atop|upon|between|against|within|inside|outside|near|beside|over|in|into|on|onto|at|across|around|alongside|along))*\s+((?:the|a|an|my|your|his|her|their|our|its|that|this|those|these|one|some)\s+)?(\w+)/g,
  )) {
    if (TIME_OBJECT.test(m[3])) continue;
    if (/^(?:case|fact|time|all|once|chance|full|now|then|me|you|us|it|this|that|second|way|end|mind|everything|anything|light|view|short|general|whole|meantime|point|stage|moment|circumstances)$/.test(m[3])) continue;
    const words = c.slice(m.index + m[0].length - m[3].length).match(/\w+/g)?.slice(0, 6) ?? [];
    // "With Target", "with Amazon": a bare name behind with is a venue unless an abstract or running word shows a circumstance.
    if (m[1] === 'with' && !(m[2] && /^(?:a|an|one|some)\s+$/.test(m[2])) && !abstractPhrase(words.slice(0, 3)) && !/ing\b/.test(words.slice(0, 4).join(' '))) return true;
    if (/^(?:with|amid|among|during|given|despite|without)$/.test(m[1])) {
      circumstance = true;
      continue;
    }
    const placed = words.some((w) => PLACE_NOUN.test(w));
    const possessive = /^'s\s+\w+/.test(c.slice(m.index + m[0].length));
    if (possessive) {
      if (placed) return true;
      circumstance = true;
      continue;
    }
    // A definite head carrying an "of" phrase with no place anywhere in it names a
    // circumstance, not a destination: "in the middle of a move", "on the heels of a
    // layoff", "in the face of rising rent". "In the back of the truck" keeps its place.
    const remainder = c.slice(m.index + m[0].length - m[3].length);
    if (/^(?:middle|thick|heels|face|midst|wake|light|course|event|process|aftermath|sake|name|absence|presence|throes|grip|interest|spirit|case|matter)\s+of\b/.test(remainder) && !(remainder.match(/\w+/g)?.slice(0, 7) ?? []).some((w) => PLACE_NOUN.test(w)) && abstractPhrase((remainder.match(/\w+/g) ?? []).slice(2, 6))) {
      circumstance = true;
      continue;
    }
    if (m[2] && !/^(?:a|an|one|some)\s+$/.test(m[2])) return true;
    if (!circumstance && placed) return true;
    // A bare or indefinite phrase is a place or a material by default ("onto bubble wrap", "at Walmart",
    // "between foam sheets"). It names a circumstance only when a word in it reads abstract by shape.
    if (!circumstance && !abstractPhrase(words.slice(0, 4))) return true;
    circumstance = true;
  }
  return false;
}

/** What the words behind a bound pronoun or order do, by the slots above. */
function letGoTailKind(raw: string): TailKind {
  let t = stripCourtesy(raw);
  const reconsidered = RECONSIDER.test(t);
  RECONSIDER.lastIndex = 0;
  t = t.replace(RECONSIDER, ' ');
  const self = SELF_SLOT.test(t);
  SELF_SLOT.lastIndex = 0;
  t = t.replace(SELF_SLOT, ' ').replace(/\s+/g, ' ');
  const reason = reasonAt(t);
  if (talkSlot(reason === null ? t : t.slice(0, reason))) return 'talk';
  // A reason clear of any handling complement is strong. Handling words in front of a reason
  // ("drop it gently because it is fragile") stay open, so a claim beside them still governs.
  if (!t.trim() || reconsidered || self || (reason !== null && !t.slice(0, reason).trim())) return 'clear';
  return /\b(?:unfortunately|sadly|regretfully|reluctantly|anyway|after all|for now|this time|right now|right away|before it ships|too|also)\b/.test(t)
    ? 'clear'
    : 'open';
}

const before = (text: string, m: RegExpExecArray) => text.slice(0, m.index);
const after = (text: string, m: RegExpExecArray) => text.slice(m.index + m[0].length);

/** "I said sold earlier" reports a claim word; it does not say it again. */
const reported = (text: string, m: RegExpExecArray) => /\b(?:said|wrote|typed|put|saying|word)\s+$/.test(before(text, m));

/** Times and other things "next" can mean when nobody is asking to be next in line. */
const NEXT_THING =
  /^\s+(?:day|week|month|year|time|sale|round|batch|post|morning|afternoon|evening|night|weekend|hour|minute|spring|summer|fall|autumn|winter|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|shipping|thing|step)\b/;

/** "Next" only when being next is the act: "next", "next please", "sold next", "put me next for lot 3". */
function asksNext(text: string): boolean {
  return lands(text, /\bnext\b/g, (m) => {
    const rest = stripCourtesy(after(text, m).replace(/\b(?:please|thank you|thank u|thanks|thx)\s+\w+\s*$/i, ' '));
    const head = before(text, m);
    if (NEXT_THING.test(rest)) return false;
    // "To the next person" is the receiver of a giving verb, never a request to be next.
    if (/\bto(?:\s+the)?\s*$/.test(head)) return false;
    // "The next spot please", "I want the next spot": the slot named with its determiner in front.
    if (/\b(?:the|a|my)\s+$/.test(head) && /^\s+(?:spot|place|position|slot)\b/.test(rest)) {
      return followsQueueWord(rest.replace(/^\s+(?:spot|place|position|slot)\b/, '')) === 1;
    }
    // "claim the next lot" names the lot after this one. "next lot 3" asks to be next on lot 3.
    if (/\bthe\s+$/.test(head) && /^\s+(?:lot|item|plant|one)\b(?!\s*#?\s*\d)/.test(rest)) return false;
    if (/\b(?:pay|paid|ship|shipping|see|talk|send)\s+(?:you\s+|it\s+)?$/.test(head) && !rest.trim()) return false;
    // Opening the clause, "next" asks to be next only when what follows is bare, a courtesy, a place in line,
    // a lot, a claim word or a condition. Any other noun ("next paycheck", "next invoice") is talk.
    if (!opening(head)) {
      const follow = followsQueueWord(rest);
      if (follow === 1) return true;
      // "Next" is not placed by structure, so a weak follower must open with a preposition or a condition.
      if (follow === 2 && /^\s*(?:on|in|at|for|to|if|whenever|when|once|even|whether|hoping|waiting|no|up|here|there|behind|after)\b/.test(rest)) { queueRead.weak = true; return true; }
      return /^\s*(?:(?:please|thanks|thank you)\s*)*$/.test(rest) ||
        /^\s+(?:up|spot|position|buyer|bidder|person|one)\s*(?:(?:please|thanks|thank you)\s*)*$/.test(rest) ||
        /^\s+(?:in\s+(?:line|the\s+(?:line|queue))|after|behind|please|thanks|thank you|sold|claim|claimed|mine|dibs|lot\b|#|\d|if|when|in case|should|unless|(?:on|for)\s+(?:lot|#|\d|this|it|the\s+(?:lot|item|one)))/.test(rest);
    }
    if (/^\s*(?:please|in line|up|if|for|on|sold|claim|mine|dibs|thanks|thank you)?\s*$/.test(rest)) return true;
    if (/^\s+(?:please|in line|sold|claim|mine|dibs|lot\s*#?\s*\d|#\s*\d|\d)/.test(rest)) return true;
    return /\b(?:sold|claim|claimed|mine|dibs|me|be|am|i|please|want|backup|back up)\s+$/.test(head);
  });
}

/*
 * A release said with a reason, or with a person named after it, is still a release. "Pass lot 3 to save
 * money" names a purpose, not a recipient, and "pass lot 3 to Bo" gives the lot back to the queue: claims
 * resolve strictly by arrival order, the first claim wins because the clock says so, and no buyer or
 * seller chooses the next winner. The one shape set apart is handing a THING onward, "pass the box on to a
 * friend", "pass the bowl around at dinner", "give it to my sister". On its own in a sale thread that is
 * still the buyer letting go, so it releases. Beside a claim in the same comment it is what the buyer plans
 * to do with the thing they just claimed, so the claim stands. A pass that names the lot, a claim, a spot,
 * or the queue itself is never that shape, whatever follows it.
 */
type LetGo = 'release' | 'handoff' | null;

/** A purpose after "to", never a person: "to save money", "to be fair", "to pay rent", "to fix my car". */
const PURPOSE_TO =
  /\bto\s+(?:save|be|pay|keep|stay|make|avoid|cut|fix|feed|buy|cover|afford|stick|remain|leave|go|get|have|do|let|help|reduce|limit|watch|protect|focus|wait|try|budget|spend|use|put|take|hold|free|clear|meet|catch|finish|start|stop|skip|sit|stand|look|see|think|figure|sort|deal|handle|manage|prioritise|prioritize|replace|repair|settle|care|relocate|move|recover|rest|heal|prepare|support|not|never|just|really|actually)\b/;
/** The queue named as the receiver, which is a release however it is said. */
const QUEUE_TO =
  /\bto\s+(?:(?:the\s+)?(?:next|someone|somebody|anyone|anybody|whoever|another|other|first)\b|(?:the\s+)?(?:person|buyer|bidder|one|guy|lady|people|folks|claimant)\s+(?:behind|after|waiting|next|in\s+line|on\s+the\s+(?:list|waitlist|queue)|below)\b)/;
/** The lot, the claim or the place in line named outright. */
const NAMES_THE_LOT = /\b(?:lots?\s*#?\s*\d|#\s*\d|claim|spot|place in line|turn|dibs)\b/;

const stronger = (a: LetGo, b: LetGo): LetGo => (a === 'release' || b === 'release' ? 'release' : (a ?? b));
/**
 * Handing a lot to a person said by role or relation ("to the mailman", "to my neighbor", "to a coworker") is
 * the thing travelling, never the lot going back to the queue. A person named outright ("to Bo") or the queue
 * itself ("to the next person", "to the winner", "to someone else") is the lot going back. The slot is read by
 * shape: a determiner or a possessive opens a role phrase, and only a queue head noun takes it out of delivery.
 */
const LOGISTICS_RE =
  /\bto\s+(?:(?:ups|fedex|usps|dhl|amazon|royal mail|canada post|parcelforce|purolator|ontrac|lasership|the post office)\b|(?:\w+\s+){0,3}(?:staff|team|desk|room|department|crew|office|management|service|services|dispatch|reception|shipping|receiving|security|maintenance|warehouse|logistics|fulfillment|concierge)\b|(?:the|a|an|my|our|your|his|her|their|that|this|one of)\s+(\w+(?:\s+\w+){0,7}?)(?:\s+(?:at|in|on|who|that|by|from|with|near|outside|over|for|of|tomorrow|today|tonight)\b.*)?$)/;
const logisticsTo = (raw: string): boolean => {
  const rest = raw.replace(/\bin\s+(?:the\s+)?(?:line|queue)\b/g, ' ').replace(/(?:\s+(?:today|now|tonight|please|then|yet|thanks|instead))+\s*$/, '');
  const m = rest.match(LOGISTICS_RE);
  if (!m) return false;
  if (m[1] === undefined) return true;
  const words = m[1].split(/\s+/).filter((w) => !/^(?:please|thanks|thank|you|sorry|thx)$/.test(w));
  const qualified = /\s(?:at|in|on|who|that|by|from|with|near|outside|over|for|tomorrow|today|tonight)\b/.test(' ' + rest.slice(rest.indexOf(m[1]) + m[1].length));
  // "The next person" and "the winner" are the queue: every word is a queue word and nothing places it.
  // "The next driver", "the delivery person" and "the person at the desk" are a role.
  if (!qualified && words.every((w) => /^(?:next|first|other|another|winner|buyer|bidder|person|queue|line|list|runner|second|backup|claimant|one|in|current|new|top|lucky|following|behind|after|me|us|waiting|below|now|today|then|yet|still|here|there|anyone|someone|whoever|is|guy|lady|people|folks)$/.test(w))) return false;
  return true;
};
/** A purpose clause is cut away first, so the "to" of "to keep to my budget" is never a recipient. */
const LOGISTICS_TO = { test: (rest: string) => logisticsTo(rest.slice(0, rest.search(PURPOSE_TO) < 0 ? rest.length : rest.search(PURPOSE_TO))) };

/** Handing a thing onward: a particle, a person after "to", or a plan said in the future. */
function handsOnward(head: string, rest: string): boolean {
  if (/\b(?:on|along|around|onward|over)\b/.test(rest) && !/^\s+on\s+(?:this|that|it|the|a|an|my|lot|#|\d)\b/.test(rest)) return true;
  if (/\bto\s+(?!me\b|us\b|lot\b|#|\d)\w/.test(rest) && !PURPOSE_TO.test(rest)) return true;
  return /\b(?:will|'ll|going to|gonna|plan(?:ning)? to|want to|hoping to)\s+$/.test(head);
}

/** "Pass" only when passing is the act, never "could not pass this up" or "pass the word". */
function passes(text: string): LetGo {
  let out: LetGo = null;
  for (const m of text.matchAll(/\bpass(?:ing)?\b/g)) {
    if (negatedAt(text, m.index)) continue;
    const rest = after(text, m);
    const head = before(text, m);
    if (/^\s+(?:the\s+(?:word|salt|message|news|test|exam|class|quiz|inspection|time|bar)|along|by|through|out|around|away)\b/.test(rest)) continue;
    if (LOGISTICS_TO.test(rest)) continue;
    // A payment object is what moves, never the lot: "pass my payment through the app".
    if (/^\s+(?:my\s+|the\s+|a\s+|an\s+|our\s+)?(?:\w+\s+)?(?:payment|money|cash|check|funds|invoice|card|debit|credit|handle|username|link|details|info|information|number|address|email|code|receipt|screenshot|photo)\b/.test(rest)) continue;
    if (circumstanceTail(rest)) { out = stronger(out, 'release'); continue; }
    // A noun pass ("boarding pass", "a pass") and an object handed to a person ("pass me the salt") are talk.
    if (/\b(?:a|the|my|your|our|his|her|boarding|free|bus|hall|day|season|vip|press|rain check|backstage|parking)\s+$/.test(head)) continue;
    if (/^\s+(?:me|us|you|him|her|them)\s+\w/.test(rest)) continue;
    const said =
      !/^\s+(?:it|this|that|these|those|him|her|them|the|a|an|my|your|our|some|his|its|\d|lot|#|on|up|for|to|along|by|through|out|around|away)\b/.test(rest) ||
      /^\s*(?:please|sorry|thanks|thank you|for now|today|this time|on this one)?\s*$/.test(rest) ||
      /^\s+(?:on|this|it|that|lot|#|\d|please|up|for now|today)\b/.test(rest) ||
      /^\s+(?:the|a|an|my|your|our|some)\s+\w+/.test(rest) ||
      /\b(?:i|i'll|will|am|sorry|just|please|gonna|going to|have to|need to|must|actually)\s+$/.test(head);
    if (!said) continue;
    // The lot, the claim, the spot, the queue, a purpose, or passing on a thing: a release, full stop.
    // "Pass on the bowl" declines it. "Pass the bowl on" hands it over, which is the shape below.
    if (
      NAMES_THE_LOT.test(rest) ||
      QUEUE_TO.test(rest) ||
      PURPOSE_TO.test(rest) ||
      /^\s+on\s+(?:this|that|it|the|a|an|my|lot|#|\d)\b/.test(rest) ||
      /^\s+(?:up|for now|today|this time)\b/.test(rest) ||
      /^\s+(?:this|that|it)\s+up\b/.test(rest) ||
      /^\s*(?:please|sorry|thanks|thank you)?\s*$/.test(rest) ||
      /^\s+on\s*(?:please|sorry)?\s*$/.test(rest)
    ) {
      out = stronger(out, 'release');
    } else if (handsOnward(head, rest)) {
      out = stronger(out, 'handoff');
    } else {
      out = stronger(out, 'release');
    }
  }
  return out;
}

/**
 * Giving or handing the lot away releases it to the queue, never to the person named: "give lot 3 to the
 * next person", "hand lot 3 to Bo", "give up my claim". Giving a thing to a friend is the handoff shape
 * above. "Give me lot 3" and "give it to me" ask for the lot and release nothing.
 */
function handsAway(text: string): LetGo {
  let out: LetGo = null;
  // The named lot going to the queue is the act whatever verb carries it, in either word order: "sell lot 3 to
  // the next buyer", "lot 3 can go to the next person", "route lot 3 to someone else". A delivery verb in
  // front ("ship lot 3 to someone") or a carrier or a role as the recipient is a parcel, never the queue.
  const lookQueue = QUEUE_TO.source.replace(/^\\b/, '');
  const namedToQueue = new RegExp('\\b(?:lots?\\s*#?\\s*\\d+|#\\s*\\d+)\\s+(?:(?!to\\b)[a-z\']+\\s+){0,3}?(?=' + lookQueue + ')|\\b(?:it|this(?:\\s+one)?|that(?:\\s+one)?)\\s+(?:(?:along|over|on|back|up|out)\\s+)?(?=' + lookQueue + ')', 'g');
  for (const m of text.matchAll(namedToQueue)) {
    const head = before(text, m);
    const rest = after(text, m);
    if (/\b(?:ship|shipping|shipped|mail|mailing|mailed|deliver|delivering|delivered|bring|bringing|brought|carry|carrying|drive|driving|courier|post|posting)\s*$/.test(head)) continue;
    if (LOGISTICS_TO.test(rest) || /\bto\s+(?:me|us)\b/.test(rest)) continue;
    if (/\b(?:i|we)\s+(?:will|'ll|am going to|want to|plan to)\s+(?:\w+\s+)?$/.test(head) && /\b(?:claim|take|buy|get)\s+$/.test(head)) continue;
    out = stronger(out, 'release');
  }
  for (const m of text.matchAll(/\b(?:give|giving|gave|hand|handing|transfer(?:ring)?|surrender(?:ing)?|relinquish(?:ing)?|offer(?:ing|ed)?|send(?:ing)?|yield(?:ing)?|cede|ceding|forward(?:ing)?|gift(?:ing)?)\b/g)) {
    if (negatedAt(text, m.index)) continue;
    const rest = after(text, m);
    if (/^\s+(?:me|us|you|thanks|thank|a\s+(?:minute|moment|second|sec|bit|shout|look))\b/.test(rest)) continue;
    if (/\bto\s+(?:me|us)\b/.test(rest)) continue;
    if (LOGISTICS_TO.test(rest)) continue;
    if (!/^\s+(?:up|over|on|lot|#|\d|it|this|that|the|a|an|my|your|our|back)\b/.test(rest)) continue;
    if (NAMES_THE_LOT.test(rest) || QUEUE_TO.test(rest) || /^\s+(?:up|back)\b/.test(rest) || /^\s+(?:it|this|that|this one|them)\s+(?:up|back)\b/.test(rest)) {
      out = stronger(out, 'release');
    } else if (handsOnward(before(text, m), rest)) {
      out = stronger(out, 'handoff');
    }
  }
  return out;
}

/**
 * Release talk with no pass word in it, each bound to the lot or the claim so ordinary talk stays talk:
 * "withdraw my claim" but never "withdraw cash", "I am out on lot 3" but never "I am out of town",
 * "let the next person have it" but never "let me have it". A named receiver never becomes the winner;
 * the lot goes back to arrival order.
 */
/**
 * A take back word bound to what it takes back. The verb alone decides nothing: "withdraw cash", "withdraw
 * my money", "withdraw from savings", "cancel my other plans", "my party was cancelled", "the new release"
 * and "it was unclaimed" are talk, while the bare word, the lot, a claim, a spot, this one, it, or a reason
 * for letting go is the act. A passive form needs the lot or the claim in front of it ("lot 3 was
 * cancelled"), and a noun in front ("new release") is never a verb. Withdraw takes a narrower reason than
 * the others, because withdrawing to pay is cash talk and withdrawing to save is letting go.
 */
/** A release a claim beside it cannot govern, one it can, or none. */
type ReleaseKind = 'strong' | 'weak' | null;
const strongestRelease = (a: ReleaseKind, b: ReleaseKind): ReleaseKind =>
  a === 'strong' || b === 'strong' ? 'strong' : (a ?? b);
/** The tail slots decide: talk refuses, a clear release is strong, an open tail is governed by a claim. */
const releaseFromTail = (tail: string): ReleaseKind => {
  const kind = letGoTailKind(tail);
  return kind === 'talk' ? null : kind === 'clear' ? 'strong' : 'weak';
};
/** A tail that is only courtesy or a circumstance for letting go, never an object or a place. */
function reasonTail(rest: string, bareTime = false): boolean {
  const t = stripCourtesy(rest).trim();
  // Intensifiers ride on a regret adverb, and a bare time closes a bound take back said
  // outright ("backing out this week"); out alone takes no bare time, so out tonight is talk.
  if (/^(?:(?:very|quite|most|truly|really|so|too)\s+)*(?:regretfully|sadly|unfortunately|reluctantly)(?:\s+(?:enough|today|now|for now|this time|tonight))?$/.test(t)) return true;
  if (bareTime && /^(?:tonight|tomorrow|today|now|for now|right now|this\s+(?:week|month|time|evening|morning))$/.test(t)) return true;
  const opens =
    /^(?:after|following|ahead of|in light of|because|since|due to|owing to|before|now that|as|once)\b/.test(t) ||
    /^for\s+(?:\w+\s+){0,3}?(?:reasons?|emergency|expenses|hardship|bills)\b/.test(t) ||
    // A circumstance preposition whose phrase fills no delivery slot names why, not where:
    // "in the middle of a move", "under financial strain". A definite place is talk below.
    /^(?:in|on|over|under)\s+(?!(?:here|there)\b)/.test(t) ||
    (/^to\b/.test(t) && PURPOSE_TO.test(t));
  return opens && letGoTailKind(rest) !== 'talk';
}
function circumstanceTail(rest: string): boolean {
  const t = stripCourtesy(rest).trim();
  if (!t) return true;
  return (
    reasonTail(rest, true) ||
    (/^(?:with|amid|among|during|given|despite|without|because|since|due to|owing to)\b/.test(t) &&
      letGoTailKind(rest) !== 'talk')
  );
}
/** A pronoun object, unless its tail names the lot, claim or spot itself, which is always strong. */
function pronounRelease(tail: string): ReleaseKind {
  if (
    /^\s*(?:(?:from|on|for|off|in)\s+)?(?:lots?\s*#?\s*\d+|#\s*\d+)\b/.test(stripCourtesy(tail)) ||
    /^\s*(?:from|on|for|off|in)\s+(?:the\s+(?:lot|line|queue)|my\s+(?:claim|spot))\b/.test(stripCourtesy(tail))
  ) {
    return 'strong';
  }
  return releaseFromTail(tail);
}
/** Every kind one pattern lands, negations set aside as in lands. */
function releaseKinds(text: string, pattern: RegExp, kind: (m: RegExpExecArray) => ReleaseKind): ReleaseKind {
  let out: ReleaseKind = null;
  for (const m of text.matchAll(pattern)) {
    if (!negatedAt(text, m.index)) out = strongestRelease(out, kind(m));
  }
  return out;
}

function boundTakeBack(text: string, m: RegExpExecArray): ReleaseKind {
  const head = before(text, m);
  const rest = after(text, m);
  if (/\b(?:a|an|the|new|press|latest|official|first|next)\s+$/.test(head) && /^release/.test(m[0])) return null;
  if (/\b(?:is|was|are|were|been|got|gets|be)\s+$/.test(head)) {
    return /\b(?:lots?\s*#?\s*\d+|#\s*\d+|claim|spot|dibs)(?:\s+\w+){0,3}\s*$/.test(head) ? 'strong' : null;
  }
  if (/^\s*(?:please|sorry|thanks|thank you|today|now|for now|this time|after all)?\s*$/.test(rest)) return 'strong';
  const pronoun = rest.match(/^\s+(?:this one|it|them)\b(.*)$/);
  if (pronoun) return pronounRelease(pronoun[1]);
  if (/^\s+(?:please|sorry)\s+(?:lot|#|\d+|this|it)\b/.test(rest)) return 'strong';
  if (/^\s+(?:because|due to|for now|today|this time)\b/.test(rest)) return 'strong';
  if (/^withdr/.test(m[0]) ? /^\s+to\s+(?:save|be|avoid|cut|keep|stay|stick|watch|make room)\b/.test(rest) : /^\s+to\b/.test(rest)) return 'strong';
  // A bare number after withdraw is money ("withdraw 20 dollars"), never a lot; the lot is named outright.
  if (/^\s+(?:lots?\s*#?\s*\d+|#\s*\d+|claim|spot|dibs|bid|it)\b/.test(rest)) return 'strong';
  if (!/^withdr/.test(m[0]) && /^\s+\d(?!\d*\s*(?:dollars?|bucks|%))/.test(rest)) return 'strong';
  if (/^\s+(?:this|that)(?:\s+one)?(?:\s+(?:please|sorry|today|for now|to|because|due|on|lot|#)\b.*)?\s*$/.test(rest)) return 'strong';
  if (/^\s+(?:my|our|your|the|this|that)\s+(?:claim|spot|dibs|bid|lot|one|item|name)\b/.test(rest)) return 'strong';
  if (/^withdr/.test(m[0]) && /^\s+from\s+(?:the|this|that|my)\s+(?:sale|auction|lot|deal|list|line|queue|purchase|order)\b/.test(rest)) return 'strong';
  // An order or a purchase: "cancel my order with the other shop" is another shop's order.
  const thing = rest.match(/^\s+(?:my|our|your|the|this|that)\s+(?:order|purchase)\b(.*)$/);
  if (thing) {
    // The lot named in full binds the act, so any tail keeps it and no claim beside it governs it.
    // Otherwise the slots behind the order decide: another shop, another object or a channel is talk,
    // a reason or this sale is a clear release, and an open tail stands alone but yields to a claim.
    if (/^\s+(?:for|on|of|in)\s+(?:lots?\s*#?\s*\d+|#\s*\d+)\b/.test(thing[1])) return 'strong';
    return releaseFromTail(thing[1]);
  }
  if (/^\s+(?:on|for|from|off)\s+(?:lots?\s*#?\s*\d+|#\s*\d+|\d+|this|it|that|the\s+(?:lot|item|one)|my\s+(?:claim|spot))\b/.test(rest)) return 'strong';
  return /^\s+me(?:\s+(?:from|off|out)\b.*)?\s*$/.test(rest) ? 'strong' : null;
}

/**
 * The queue recipient, read once: the next person, whoever is waiting or next, the person behind or after me.
 * Shared by the let have, can have and transfer frames. A role or a carrier is never one.
 */
// Position follows a person or indefinite pronoun, before the transfer verb.
const POSITION = String.raw`(?:(?:behind|after|below)(?:\s+(?:me|us|him|her))?|waiting|next|first|up|in line)(?:\s+in (?:line|the queue))?`;
const PERSON = '(?:person|buyer|bidder|one|guy|lady|claimant)';
const QUEUE_RECIPIENT = String.raw`(?:(?:the )?(?:next|first)(?: (?:${PERSON}|in line))?|(?:the )?${PERSON}(?: (?:who is|that is|who's|is|queued|waiting))? ${POSITION}|(?:whoever|someone|somebody|anyone|anybody)(?: else)?(?:(?: is|'s| queued| waiting)? ${POSITION})?|(?:another|other)(?: ${PERSON})?)`;
const QUEUE_HAS_IT = new RegExp(String.raw`\b${QUEUE_RECIPIENT}\s+(?:(?:can|could|may|should|is welcome to|are welcome to|is free to|gets? to) (?:have|take)|gets?)\s+(?:it|this|that|lot|#|\d|the lot)\b`, 'i');
const LET_QUEUE_HAVE = new RegExp(String.raw`^\s+${QUEUE_RECIPIENT}\s+(?:have|take)\s+(?:it|this|that|lot|#|\d|the|my)\b`);

/** Out of the sale itself: the purchase, the deal, the order, this sale. */
const OF_THE_SALE = /^of\s+(?:(?:the|this|that|my|our)\s+(?:purchase|deal|order|sale|auction|buy|transaction|claim|spot|line|list|queue)|buying|purchasing|getting|taking)\b/;


/** A negation or inability said in any ordinary form, with its helper words. */
const NEGATION =
  "(?:(?:can(?:'t|not)|can not|cant|won't|wont|will not|will no longer|can no longer|couldn't|could not|unable to|no longer|not going to|not gonna|am not|'m not|im not|i am not|do not want to|don't want to|dont want to|am not able to|'m not able to)(?:\\s+be)?(?:\\s+(?:able|going|planning|gonna))?(?:\\s+to)?)";
/** What is not being done: acquiring, keeping or completing, in any inflection. */
const ACQUIRE_VERB =
  '(?:use|using|taking|take|buying|buy|purchasing|purchase|having|have|getting|get|affording|afford|keeping|keep|holding on to|hold on to|holding onto|hold onto|holding|hold|hanging on to|hang on to|hanging onto|hang onto|continuing with|continue with|staying with|stay with|doing|do|making|make|go(?:ing)? through with|follow(?:ing)? through (?:on|with)|stick(?:ing)? with|proceed(?:ing)? with|commit(?:ting)? to|completing|complete|finali[sz]ing|finali[sz]e|paying for|pay for)';
/** The object slot: the lot, this one, it, or the speaker's own claim, spot or place. */
const ACQUIRE_OBJECT =
  '(?:this(?:\\s+one)?|it|that|these|lot\\s*#?\\s*\\d+|#\\s*\\d+|the\\s+lot|my\\s+(?:claim|spot|bid|dibs|place|position|order|purchase)(?:\\s+(?:on|for)\\s+(?:lot\\s*#?\\s*\\d+|#\\s*\\d+|this|it|that))?)';
const ADVERBS = '(?:\\s+(?:really|actually|simply|just|honestly|possibly|realistically|quite|even|probably|definitely|truly|sadly|unfortunately))*';
const NEGATED_ACQUISITION = new RegExp('(?:^not|\\b' + NEGATION + ')' + ADVERBS + '\\s+' + ACQUIRE_VERB + '\\s+' + ACQUIRE_OBJECT + '\\b', 'g');
const FIT_SUBJECT = '(?:this(?:\\s+one)?|it|that|lot\\s*#?\\s*\\d+|#\\s*\\d+|the\\s+lot)';
// A fit predicate may name the buyer or the buyer's own setting.
const BENEFICIARY = String.raw`(?:me|us|(?:my|our) [a-z]+)`;
const NEGATED_FIT = new RegExp(
  '\\b' + FIT_SUBJECT + ADVERBS + '\\s+(?:will not|won\'t|wont|does not|doesn\'t|doesnt|did not|didn\'t|is not going to|isn\'t going to|can\'t|cannot|will no longer|no longer)' + ADVERBS +
    '\\s+(?:works?|fits?|suits?|be\\s+(?:a\\s+|the\\s+)?(?:fit|good|right|possible|doable|an option))(?:\\s+(?:for )?' + BENEFICIARY + ')?\\b|' +
  '\\b' + FIT_SUBJECT + ADVERBS + '\\s+(?:is|are|was|isn\'t|aren\'t|\'s)?\\s*(?:not|no longer|never)' + ADVERBS +
    '\\s+(?:(?:quite|really|exactly|that|so|very|all that)\\s+)*(?:(?:the\\s+|a\\s+)?(?:right|good|best|ideal|great|proper|perfect|suitable|fit|one|option)(?:\\s+(?:fit|choice|one|option))?\\s+)?for ' + BENEFICIARY + '\\b',
  'g',
);
/** Not needing or wanting the lot any longer: "I do not need lot 3 any longer", "don't want it anymore". */
const NO_LONGER_NEEDED = new RegExp('\\b(?:do not|don\'t|dont|did not|didn\'t|no longer|can no longer|will no longer)' + ADVERBS + '\\s+(?:need|want|require)\\s+' + ACQUIRE_OBJECT + '\\b', 'g');
/** Only a close, a reason or a change of mind may follow a negated acquisition; anything else places it. */
/** One closer slot for every release frame: a time, a change of mind, or a plain close. */
const CLOSER =
  /^(?:any longer|any more|anymore|right now|at the moment|at this time|this (?:time|round|once|week|sale|auction|show|month|evening|morning|weekend|live)|today|tonight|for now|for today|for the moment|after all|now|unfortunately|sadly|sorry|though|honestly|at all)\b/;
const acquisitionTail = (raw: string): boolean => {
  const tail = stripCourtesy(raw)
    .trim()
    .replace(/^(?:on|for|of|with)\s+(?:lots?\s*#?\s*\d+|#\s*\d+|this|it|that|the\s+lot)\b\s*/, '');
  return tail === '' || CLOSER.test(tail) || /^(?:because|due to|since|as|unfortunately|sadly|my|i)\b/.test(tail);
};

/** The sale itself as an object: the lot, this one, it, the round, or the speaker's own claim. */
const SALE_OBJECT =
  '(?:this(?:\\s+one)?|it|that(?:\\s+one)?|lot\\s*#?\\s*\\d+|#\\s*\\d+|the\\s+(?:sale|round|one|auction|deal|purchase)|my\\s+(?:claim|spot|bid|dibs|place|position|turn))';
/**
 * Leaving by a particle, bound to the sale: "bow out of lot 3", "sit this one out", "sit out lot 3", "pull me out
 * of this", "step back from lot 3". The particle and its object carry the act, whichever verb brings them.
 * Nothing that places it elsewhere may follow: "sit out on the porch" and "step back from the counter" are talk.
 */
const LEAVE_BY_PARTICLE = new RegExp(
  '\\b(?:bow(?:ing|ed|s)?|sit(?:ting)?|sat|opt(?:ing|ed)?|pull(?:ing|ed|s)?|drop(?:ping|ped|s)?|step(?:ping|ped|s)?|back(?:ing|ed|s)?|stand(?:ing)?|check(?:ing|ed)?|tap(?:ping|ped)?|duck(?:ing|ed)?|fall(?:ing)?)' +
    '\\s+(?:me\\s+|' + SALE_OBJECT + '\\s+)?(?:out|aside|away|down|off|back)(?:\\s+(?:of|from|on))?(?:\\s+(' + SALE_OBJECT + '))?\\b',
  'g',
);
const leavesByParticle = (text: string, m: RegExpExecArray): boolean => {
  const lead = m[0];
  const rest = stripCourtesy(after(text, m)).trim();
  const objectBefore = new RegExp('^[a-z]+\\s+(?:me\\s+)?' + SALE_OBJECT + '\\s+(?:out|aside|away|down|off)\\b').test(lead);
  const objectAfter = m[1] !== undefined;
  const bareVerb = /^(?:bow|bowing|bowed|opt|opting|opted)\s+(?:me\s+)?out\b/.test(lead) || /^(?:sit|sitting|sat)\s+out\b/.test(lead);
  if (!objectBefore && !objectAfter && !bareVerb) {
    // "step aside" style particles carry the act only when the lot or the sale is the object.
    return false;
  }
  // A drop or a pull of a thing out is packing or pulling: those verbs need the sale object around the particle.
  if (/^(?:drop|pull|check|tap|duck|fall|stand)/.test(lead) && !(objectBefore || objectAfter)) return false;
  return rest === '' || (CLOSER.test(rest) || /^(?:because|due to|since|as|my|i|on this one|of this)\b/.test(rest)) || (objectAfter && /^(?:lots?\s*#?\s*\d|#\s*\d)/.test(rest));
};
/** Reversing what the speaker holds in the sale: "undo my claim", "reverse my spot", "rescind my bid". */
const REVERSE_OWN = /\b(?:undo(?:ing)?|reverse|reversing|revoke|revoking|rescind(?:ing)?|annul(?:ling)?|void(?:ing)?|clear(?:ing)?|erase|erasing|wipe|wiping|(?:cross|crossing|strike|striking|scratch|scratching)\s+out|(?:take|taking)\s+(?:out|down))\s+(?:my|our|the|this|that)\s+(?:claim|spot|name|bid|dibs|place|position|reservation)\b|\b(?:wipe|wiping|clear|clearing|erase|erasing|cross|crossing|strike|striking|scratch|scratching|take|taking|delete|deleting|remove|removing|pull|pulling|drop|dropping|bump|bumping)\s+(?:out\s+|off\s+|down\s+|away\s+)?(?:me|my\s+(?:name|claim|spot|bid|dibs|place|position|reservation))(?:\s+(?:out|off|down|away))?\s+(?:from|off|on|for|of)\s+(?:lots?\s*#?\s*\d+|#\s*\d+|this|it|that|the\s+lot)\b/g;

function letsGo(text: string): ReleaseKind {
  const bound = strongestRelease(
    releaseKinds(text, /\b(?:withdraw(?:ing|n|s)?|withdrew)\b/g, (m) => boundTakeBack(text, m)),
    releaseKinds(text, /\b(?:drop|dropped|dropping|remove|removed|removing|take back|taking back|retract(?:ing)?)\b/g, (m) => {
      const rest = after(text, m);
      // A pronoun object is read by its slots, and a named claim, spot or lot is always strong.
      const pronoun = rest.match(/^\s+(?:this one|it|this|that|them)\b(.*)$/);
      if (pronoun) return pronounRelease(pronoun[1]);
      const named = rest.match(/^\s+(?:(?:my|the|this|that)?\s*(?:claim|spot|lot\s*#?\s*\d+|#\s*\d+|\d+))\b(.*)$/);
      // The destination behind a named lot is read first: "drop lot 3 in a sturdy box" is packing talk.
      if (named) return letGoTailKind(named[1].replace(/^\s*(?:on|for|from|of|in|off)\s+(?:lots?\s*#?\s*\d+|#\s*\d+|the\s+(?:lot|sale)|this\s+(?:lot|sale|one))\b/i, ' ')) === 'talk' ? null : 'strong';
      return /^\s+(?:(?:me\s+(?:from|off)\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|(?:the|your|this|that|my|our)\s+(?:lot|line|queue|list|sale|thread|order)))|my\s+name)\b/.test(rest)
        ? 'strong'
        : null;
    }),
  );
  if (bound === 'strong') return 'strong';
  const strong = (
    // "I am out on lot 3" and a bare "I am out" let go. Out of town, out shopping, out with friends do not.
    lands(text, /\b(?:i am|i'm|im|count me|i will be|i'll be)\s+out\b/g, (m) => {
      const rest = stripCourtesy(after(text, m)).trim();
      // The act is bound by "out" with nobody's subject elsewhere. It stands unless a competing slot is
      // positive: out of a place or stock, out with or at or in or on or for or to something, or out
      // doing something. The lot, this one, or it named after it is the act itself.
      if (/^(?:of|on|for)\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|the\s+(?:lot|item|one|sale)|my\s+(?:claim|spot))\b/.test(rest)) return true;
      if (OF_THE_SALE.test(rest)) return true;
      if (circumstanceTail(rest) && !/^(?:with|at|in|on|for|by|around|near)\s+(?!(?:\w+\s+){1,2}\w+ing\b)/.test(rest.replace(/^(?:with|in|on|for)\s+(?=(?:the\s+middle|the\s+thick|the\s+face|\w+\s+reasons?|a\s+move|financial|medical|family|personal))/, ''))) return true;
      if (/^(?:of|with|at|in|on|for|to|from|into|by|near|around|here|there|late|early|tonight|tomorrow|today until)\b/.test(rest) && !/^(?:because|due to|to save)\b/.test(rest)) return false;
      if (/^\w+ing\b/.test(rest) && !/^(?:knowing|given|considering|regarding|during)\b/.test(rest)) return false;
      return true;
    }) ||
    lands(text, /\blet(?:s|ting)?\b/g, (m) => {
      const rest = after(text, m);
      if (/^\s+me\s+out\b/.test(rest)) return true;
      if (/^\s+(?:me|us)\b/.test(rest)) return false;
      if (/^\s+(?:it|this(?:\s+one)?|that(?:\s+one)?|the\s+\w+|lot\s*#?\s*\d|#\s*\d|my\s+(?:claim|spot))\s+go\b/.test(rest)) return true;
      return (
        /^\s+(?:the\s+)?(?:next|someone|somebody|anyone|anybody|whoever|another|other)(?:\s+(?:person|buyer|bidder|one|else|in line))?\s+have\s+(?:it|this|that|lot|#|\d|the|my)\b/.test(rest) ||
        /^\s+\w+\s+have\s+(?:it|this|that|lot|#|\d|my\s+(?:claim|spot))\b/.test(rest) ||
        LET_QUEUE_HAVE.test(rest)
      );
    }) ||
    // Backing out of the lot lets go. Backing out of a driveway or a parking spot does not.
    lands(text, /\bback(?:ing|s|ed)?\s+out\b/g, (m) => {
      const rest = stripCourtesy(after(text, m)).trim();
      // Backing out is the act. It stands unless it is backing out of or into a place or onto a thing.
      if (/^(?:of|on|for)\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|the\s+(?:item|one|sale)|my\s+(?:claim|spot))\b/.test(rest)) return true;
      if (OF_THE_SALE.test(rest)) return true;
      if (/^(?:of|into|onto|from|through)\b/.test(rest)) return false;
      return !/^(?:with|at)\b/.test(rest) || letGoTailKind(rest) !== 'talk';
    }) ||
    // The speaker taken out of the sale, said about themselves: "remove me", "take my name off", "pull me
    // out", "I want out", "no longer interested", "someone else can have it", "give it back", "up for grabs".
    lands(text, /\b(?:(?:remove|take|drop|delete|pull|cut|strike|scratch|cancel|erase|release|withdraw|cross)\s+(?:me|my\s+(?:name|claim|spot|bid|dibs|place))(?:\s+(?:out|off|back|from|down))?|(?!(?:keep|let|leave|invite|help|ask|call|text|email|message|tell|show|bring|send|put|have|see|want|need)\b)[a-z]+\s+(?:me|my\s+(?:name|claim|spot|bid|dibs|place))\s+(?:out|off))\b/g, (m) =>  !/^\s+(?:out\s+)?(?:(?:to|with|home|along)\b|for\s+(?!lots?\s*#?\s*\d|#\s*\d|this\b|it\b|that\b|the\s+lot))/.test(after(text, m)) && !/\b(?:from|off)\s+(?:the\s+|your\s+|my\s+)?(?:mailing|email|e-mail|text|newsletter|sms|distribution|group|chat|texting|notification)/.test(m[0] + after(text, m))) ||
    /\b(?:i|we)\s+(?:want|wanna|need|have|got|'d like|would like)\s+(?:to\s+)?out\b/.test(text) ||
    /\bstep(?:ping|ped)?\s+aside\b|\bstand(?:ing)?\s+aside\b/.test(text) ||
    // A negated acquisition of the lot, bound by its slots: a first person or the lot as subject, a negation
    // or inability in any ordinary form, an acquisition, keeping or completing predicate in any inflection,
    // and the lot, this one, or the speaker's own claim as its object. Nothing may place it elsewhere.
    lands(text, NEGATED_ACQUISITION, (m) => acquisitionTail(after(text, m))) ||
    // A negated fit: "this one will not work for me", "lot 3 does not suit me anymore".
    lands(text, NEGATED_FIT, (m) => acquisitionTail(after(text, m))) ||
    lands(text, NO_LONGER_NEEDED, (m) => acquisitionTail(after(text, m))) ||
    lands(text, /\bnot for me\b/g, (m) => acquisitionTail(after(text, m))) ||
    /\b(?:give|hand|send|put|set)\s+(?:this one|it|this|that|lot\s*#?\s*\d+|#\s*\d+)\s+back\b/.test(text) ||
    /\bup for grabs\b/.test(text) ||
    QUEUE_HAS_IT.test(text) ||
    // Standalone withdrawal particles take no parcel or instruction object.
    /^(?:leave off|forget (?:it|that))$/.test(stripCourtesy(text).trim()) ||
    /\breturn\s+(?:it|this|that|this one|lot\s*#?\s*\d+|#\s*\d+)\s+to\s+(?:the\s+)?(?:queue|line|list|sale|pool)\b/.test(text) ||
    /\bno longer\s+(?:interested|need(?:ed)?|want(?:ed)?|wanting)\b/.test(text) ||
    /\bskip\s+(?:this|it|that|lot\s*#?\s*\d+|#\s*\d+|this one)\b/.test(text) ||
    /\b(?:changed my mind|scratch that)\b/.test(text) ||
    lands(text, /\btake me off\b/g, (m) =>
      /^\s*(?:please|sorry)?\s*$/.test(after(text, m)) ||
      /^\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|(?:the|your|this|that|my|our)\s+(?:lot|line|queue|list|sale|order))\b/.test(after(text, m)),
    ) ||
    lands(text, LEAVE_BY_PARTICLE, (m) => leavesByParticle(text, m)) ||
    lands(text, REVERSE_OWN) ||
    // Scratching, deleting or voiding what is mine in the sale lets go of it.
    lands(text, /\b(?:scratch|delete|erase|strike|void|nix|ditch|kill)\s+(?:my|our|the|this|that)\s+(?:claim|spot|order|purchase|name|bid|dibs|lot)\b/g)
  );
  return strong ? 'strong' : bound;
}

/**
 * "Backup" only when being the backup is the act: "backup", "backup lot 3", "backup please", "put me as
 * backup", "I will be backup", "backup buyer here". A backup plan, payment, card, account, address or
 * email is a thing the word modifies, and the word after it is what says so, so an unrecognised word
 * after backup reads as talk rather than demoting a real claim. The same for a backup kept for a payment
 * that might fail.
 */
const PAYMENT_TALK = /\b(?:payment|pay|paid|venmo|paypal|cash ?app|zelle|card|bank|app|shipping|address|email|phone|funds|money|invoice|cash|savings|account)\b/;
/**
 * A condition that names the lot coming free: another buyer cancelling, passing, releasing, backing out or
 * not paying, or the sale falling through. "Backup if they do not pay" queues. "Backup if Venmo fails",
 * "backup if my card declines" and "backup if it rains" name no lot coming free, so beside a claim in the
 * same comment they are talk and never demote it. On their own a conditional queue word keeps the
 * behaviour conditional claims have always had, pending a ruling.
 */
const LOT_COMES_FREE =
  /\b(?:cancel\w*|pass(?:es|ed|ing)?|release\w*|unclaim\w*|back(?:s|ing)? out|withdraw\w*|drops? (?:it|out)|changed? (?:their|her|his) mind|falls? through|fell through|becomes? available|is available|opens? up|comes? back|(?:does ?n'?t|do not|does not|don't|did ?n'?t|never) pay|fails? to pay|no ?show\w*|ghosts?|lets? (?:it|this) go|gives? (?:it|up)|available)\b/;
/** The condition after a conditional backup or next, or nothing when the queue word carries no condition. */
function queueCondition(text: string): { at: number; condition: string } | null {
  const m = text.match(/\b(?:back ?up|next)\s+(?:if|whenever|when|once|in case|unless|should)\b/);
  return m ? { at: m.index!, condition: text.slice(m.index! + m[0].length) } : null;
}
/**
 * What may follow a queue word, whether it is "backup" or a placed "second". Placement already binds the
 * word, so what follows is read by slot, not by a closed follower list: courtesy comes off whole first,
 * then an optional place phrase (a spot, a person, in line, up, here), then a lot, a condition, a person
 * to queue behind, or nothing. A time or a thing noun fills none of those slots, so "second bowl",
 * "second hand", "backup card" and "second claim I make this week" stay talk, while any courtesy,
 * condition, named person or place noun behind the bound word queues.
 */
/** Set when the last queue word read queued on a weak follower. */
const queueRead = { weak: false };
/** 0 refuses, 1 is a plain follower, 2 is a weak one a claim beside it overrules. */
type QueueFollow = 0 | 1 | 2;
/** What a thing or a time reads as after a queue word: "second bowl", "backup charger", "second chance". */
const QUEUE_THING =
  /^(?:bowl|pot|plant|cup|hand|guess\w*|look|opinion|helping|chance|thought|round|time|times|day|week|month|year|hour|minute|moment|sec|seconds|cousin|ago|of|vase|charger|battery|card|plan|payment|method|funds|account|copy|key|option|generator|light|power|supply|file|drive|phone|vehicle|truck|car|bag|set|pair|item|items|stage|shift|attempt|try|batch|order|sale|post|half|wind|gear|fiddle|string|nature|best|rate|grade|class|floor|base|story|language|home|house|wave)\b/;
function followsQueueWord(raw: string): QueueFollow {
  // A courtesy closing a queue ask may carry one vocative word: "second please friend",
  // "backup thank you Dee". The queue word is already bound, so that word names who is thanked.
  let t = stripCourtesy(raw.replace(/\b(?:please|thank you|thank u|thanks|thx)\s+(?!(?:indeed|so|very|much|kindly|again)\b)\w+\s*$/i, ' ')).trim();
  t = t
    .replace(
      /^(?:(?:in\s+(?:line|queue|reserve|succession|the\s+(?:line|queue|running|wings))|on\s+the\s+list|for\s+me|over\s+here|right\s+here|up|here|today|now|instead|then|still|yet|anyway|again|too|also|just|only|buyer|bidder|person|claimant|spot|position|place|claim|claimed|sold|mine|dibs|one|name|alternate|runner|choice|pick|interested|me)\b\s*)+/,
      '',
    )
    .trim();
  if (!t) return 1;
  if (/^(?:if|whenever|when|once|unless|should|in case|in the event(?: that)?|provided(?: that)?|assuming)/.test(t)) return 1;
  const relation = t.match(/^(?:behind|after)\s+(?:the\s+)?(\w+)/);
  if (relation) return relation[1] === 'first' || !TIME_OBJECT.test(relation[1]) ? 1 : 0;
  if (/^to\s+(?:the\s+(?:winner|first|buyer|bidder|person|claimant)(?:\s+\w+)?|him|her|them|(?!(?:the|a|an)\b)\w+(?:\s+\w+)?)\s*$/.test(t)) return 1;
  const lot = t.match(/^(?:(?:for|on)\s+)?(?:lots?\s*#?\s*\d+|#\s*\d+|\d+|(?:this|that)\s+(?:lot|item|one)|this|it|that|the\s+(?:lot|item|one))\b\s*(.*)$/);
  if (lot)
    return (
      !lot[1] ||
      /^(?:(?:today|now|here|too|also|just|only|instead|then|still|yet|again)\s*)+$/.test(lot[1].trim()) ||
      /^(?:if|whenever|when|once|unless|should|in case|in the event(?: that)?|provided(?: that)?|assuming|behind|after)\b/.test(lot[1])
    )
      ? 1
      : 0;
  // A bound queue word queues behind anything that is not a time or a thing: a place ("on the waitlist"),
  // a condition ("even if Bo keeps it"), a wish or a courtesy ("hoping it opens", "no rush"). Those are
  // weak: they queue alone, and a claim in the same comment keeps the comment a claim.
  return QUEUE_THING.test(t) || /^\d/.test(t) ? 0 : 2;
}


/**
 * The placement constituent: a relation word and a person, "behind Bo", "after Bo", "follow Bo". Whatever
 * stands in front of it carries the act so long as it is only the speaker, a placement verb, a wish, a courtesy
 * or an adverb, and whatever follows it is a lot, a courtesy or nothing. A thing, a time or an unknown
 * sentence in front or behind makes it talk.
 */
const FRAME_WORDS = new Set([
  'ok', 'okay', 'so', 'and', 'then', 'sorry', 'please', 'yes', 'yep', 'hi', 'hello', 'also', 'actually', 'just', 'right', 'directly', 'immediately', 'still', 'fine', 'sure', 'happy', 'glad', 'willing',
  'i', "i'll", 'ill', "i'd", 'we', 'me', 'my', 'name', 'will', 'would', 'can', 'could', 'shall', 'should', 'gonna', 'going', 'to', 'like', 'want', 'wanna', 'need', 'am', "i'm", 'im', 'be', 'being', 'go', 'get', 'stay',
  'put', 'add', 'place', 'list', 'sign', 'slot', 'pencil', 'write', 'mark', 'note', 'enter', 'log', 'register', 'count', 'keep', 'down', 'up', 'in', 'on', 'as', 'take', 'have', 'a', 'an', 'the', 'one', 'wait', 'waiting', 'for', 'at', 'spot', 'position', 'space', 'name', 'instead',
]);
const frameHead = (head: string): boolean => {
  const words = head.toLowerCase().split(/[^a-z']+/).filter(Boolean);
  return words.every((w) => FRAME_WORDS.has(w) || /^[a-z]{3,}ly$/.test(w));
};
const NOT_A_PERSON = /^(?:me|you|us|him|her|them|it|that|this|everyone|everybody|anyone|anybody|someone|somebody|nobody|schedule|time|then|now|today|tomorrow|tonight|yesterday|dinner|lunch|work|home|noon|night|morning|break)$/;
function queuesBehindPerson(text: string): boolean {
  for (const m of text.matchAll(/\b(?:behind|after|following|follow(?:s|ed|ing)?)\s+(?!(?:the|a|an|my|your|his|her|their|our|that|this)\b)([a-z][a-z']*)\b/g)) {
    const word = m[1];
    if (NOT_A_PERSON.test(word) || TIME_OBJECT.test(word)) continue;
    if (!frameHead(before(text, m))) continue;
    if (negatedAt(text, m.index)) continue;
    if (followsQueueWord(after(text, m)) === 1) return true;
  }
  // A spot, place or position in the line or queue, asked for or taken, with only a frame in front of it.
  for (const m of text.matchAll(/\b(?:(?:a|an|the|one|my)\s+)?(?:spot|place|position|slot|space|name)\s+(?:in|on)\s+(?:the\s+|that\s+|this\s+)?(?:line|queue|list|waitlist|wait list|waiting list)\b/g)) {
    if (!frameHead(before(text, m))) continue;
    if (followsQueueWord(after(text, m)) === 1) return true;
  }
  return false;
}

function asksBackup(text: string): boolean {
  // Degree and courtesy precede the entire position, including a position in line.
  text = text.replace(/^(?:(?:please|just|right|directly|immediately|actually|only)\s+)+/, '');
  if (queuesBehindPerson(text)) return true;
  // "Second please" and "put me second for lot 3" queue behind the winner. A second bowl does not.
  const second = lands(text, /\b(?:second|2nd|number\s+(?:two|2)|third|3rd|fourth|4th|alternate|stand ?by|runner[- ]?up|waitlist(?:ed)?|wait list(?:ed)?|waiting list)\b/g, (m) => {
    const rest = after(text, m);
    // A place in line is asked for structurally: "second" opens its clause (filler allowed), or a person is put
    // there, "put me second", "I am second". Any determiner, number or describing word in front of it in the
    // same phrase makes it a second of time: "one more second", "a quick second", "one little second".
    const head = before(text, m);
    // A predicative frame binds it too, whatever verbs carry it: a first person put, counted or
    // pencilled in, down, as or for the place ("put me down as second", "pencil me in for second"),
    // or anyone said to be it ("I would love to be second", "happy to be second"). A determiner or
    // quantifier in front ("a quick second", "one more second") ends in neither frame.
    const predicative =
      /\b(?:i|me)\b.*\b(?:be|as|for|in|up|down)\s+(?:the\s+)?$/.test(head) || /\bbe\s+(?:the\s+)?$/.test(head);
    if (!predicative && !/^\s*(?:(?:ok|okay|so|and|then|sorry|please|yes|yep|hi|hello|also|actually)\s+)*(?:(?:i(?:'ll|\s+will)?\s+)?(?:call(?:ing)?|claim(?:ing)?|dibs\s+on|dibs|take|taking)\s+(?:the\s+)?|(?:put|count|list|add|make|sign|write|slot|pencil|keep|hold|reserve|save|mark|note|enter|log|register|record|schedule)\s+(?:me|my\s+name)(?:\s+(?:down|in|as|at|up))?\s+(?:the\s+)?|(?:i(?:'m|\s*am|'ll\s+be|\s+will\s+be)|me)\s+(?:the\s+)?(?:in\s+)?|(?:i\s+)?(?:want|need|would\s+like|i'd\s+like|will\s+take|'ll\s+take|would\s+take|take)\s+(?:to\s+be\s+)?(?:the\s+)?|(?:happy|fine|good|ok|okay|content|glad|willing)\s+(?:with|to\s+be|being)\s+(?:the\s+)?|(?:(?:i\s+)?(?:want|need|would\s+like|wanna)\s+(?:to\s+)?(?:be\s+)?(?:on|in|to\s+join)|join(?:ing)?|get(?:ting)?\s+on|be(?:ing)?\s+on|sign(?:ing)?\s+up\s+for|on)\s+(?:the\s+|a\s+)?)?(?:the\s+)?$/.test(head)) return false;
    const follow = followsQueueWord(rest);
    if (follow === 2) queueRead.weak = true;
    return follow !== 0;
  });
  if (second) return true;
  // A place in line said by position alone: "in line please", "behind Bo please", "after Bo thanks". The clause opens
  // with the slot, so it is the buyer asking for it. A time or place after "after" or "behind" is talk.
  if (lands(text, /^\s*(?:(?:ok|okay|so|and|then|sorry|please|yes|hi|hello|also|actually)\s+)*(?:(?:i\s+(?:will|'ll)\s+(?:be|go)|i'm|i\s+am|me)\s+)?(?:in\s+(?:the\s+)?(?:line|queue)|(?:(?:right|just|directly|immediately)\s+)?(?:behind|after|following)\s+(?:the\s+)?(?!first\b)\w+)(?=\b)/g, (m) => {
    const rel = m[0].match(/(?:behind|after|following)\s+(the\s+)?(\w+)/);
    const word = rel?.[2];
    // "Behind the house" places a thing; behind a person, or the winner or buyer, places the line.
    if (rel?.[1] && !/^(?:winner|buyer|bidder|person|claimant|one|next|first|last|guy|lady)$/.test(word ?? '')) return false;
    if (word !== undefined && TIME_OBJECT.test(word)) return false;
    return followsQueueWord(text.slice(m.index + m[0].length)) === 1;
  })) return true;
  // Joining or waiting in the line, said with a first person verb in front: "I will wait in line", "joining
  // the line", "get me in the queue". Waiting in line at a store is talk, because a place follows it.
  if (
    lands(text, /\b(?:(?:wait|waiting|stand|standing|stay|staying|join|joining|get|getting|be|being|jump|jumping|put|putting|add|adding)(?:\s+me)?\s+(?:in|on|into|to)\s+(?:the\s+|a\s+|that\s+)?|(?:join|joining)\s+(?:the\s+|a\s+)?)(?:line|queue)\b/g, (m) => followsQueueWord(after(text, m)) === 1)
  ) {
    return true;
  }
  // Being put on the line itself: "put me in line", "add me to the waitlist", "sign me up for the waitlist",
  // "waitlist me please". The person is the one placed, so the act is bound by the frame.
  if (
    lands(text, /\b(?:(?:put|add|place|list|sign|get|slot|pencil|write|mark|note|enter|log|register)\s+(?:me|my\s+name)(?:\s+(?:down|up))?\s+(?:in|on|to|onto|into|for|at)\s+(?:the\s+|a\s+|your\s+|that\s+)?(?:\w+\s+)?(?:line|queue|wait\s?list|waiting\s+list|standby|stand\s+by|reserve|list)|(?:wait\s?list|queue|line)\s+me(?:\s+up)?)\b/g, (m) => {
      const follow = followsQueueWord(after(text, m));
      if (follow === 2) queueRead.weak = true;
      return follow !== 0;
    })
  ) {
    return true;
  }
  return lands(text, /\bback ?up\b/g, (m) => {
    const rest = stripCourtesy(after(text, m));
    if (/^\s*(?:please|sorry|thanks|thank you)?\s*$/.test(rest)) return true;
    if (/^\s+(?:in case|if|whenever|when|once|should|unless)\b/.test(rest)) return LOT_COMES_FREE.test(rest) || !PAYMENT_TALK.test(rest);
    if (/^\s+(?:on|for)\s+(?:lot|#|\d|this|it|that|the\s+(?:lot|item|one))\b/.test(rest)) return true;
    // A modifier in front makes it a thing: "a spare backup", "my backup plan", "no backup". "Be the backup" is the act.
    if (/\b(?:a|an|the|my|your|our|his|her|their|spare|extra|another|no|any|good|great|solid|real)\s+$/.test(before(text, m)) && !/\b(?:be|as|for|am|is|put me|count me)\s+(?:the\s+|a\s+)?$/.test(before(text, m)) && !/^\s+(?:spot|place|position|slot|buyer|bidder|person)\b/.test(after(text, m))) return false;
    const follow = followsQueueWord(after(text, m));
    if (follow === 2) queueRead.weak = true;
    return follow !== 0;
  });
}

/**
 * A named lot binds which lot, never which sale. One gate for every release path: when the verb that lets go
 * is said about another sale, another seller, a platform, or by a third party, the lot named is that other
 * sale's, and nothing here is taken back. The venue is read structurally, a determiner that makes it someone
 * else's or a venue word after on, with or in, never from a brand roster alone. A reason after "because" or
 * "so" is another clause and never counts.
 */
const RELEASE_VERB_ANY =
  /\b(?:un ?claim(?:ed|ing|s)?|releas(?:e|ed|es|ing)|cancel(?:led|ed|ing|ling|s)?|dropp?(?:ed|ing|s)?|gave up|give up|gives up|giving up|backed? out|backing out|withdr(?:ew|aw|awn|awing|aws)|remov(?:e|ed|es|ing)|undo|undid|undone|returned?|returning|quit|quitting|pull(?:ed|ing|s)?\s+out|bail(?:ed|ing)?|scratch(?:ed|ing)?|abandon(?:ed|ing)?|forfeit(?:ed|ing)?|bow(?:ed|ing)?\s+out|let(?:s|ting)?)\b/g;
/** Words that make a venue the sale itself, a payment, a way of messaging, a day, or a place in the box. */
const NOT_A_VENUE_NAME =
  /^(?:this|that|it|the|my|me|our|lot|lots|items?|number|top|second|purpose|accident|time|here|there|a|an|your|his|her|their|one|for|behalf|reflection|further|hold|reconsideration|account|day|date|facebook|fb|messenger|comment|comments|post|posts|thread|page|live|stream|venmo|paypal|zelle|cash|cashapp|card|credit|debit|check|cheque|apple|google|pay|dm|pm|message|messages|text|texts|email|phone|mail|shipping|usps|ups|fedex|dhl|arrival|pickup|delivery|approval|request|demand|sight|site|hand|board|schedule|payday|friday|monday|tuesday|wednesday|thursday|saturday|sunday|weekends?|weeknights?|days?|mornings?|evenings?|nights?|afternoons?|tonight|tomorrow|today|yesterday|with|from|into|onto|out|off|over|under|about|around|after|before|between|and|or|but|if|when|while|because|everything|everyone|anything|all|both|each|every|either|neither|any|some|no|not|whichever|whatever|us|them|him|it's)$/;
/**
 * The venue slot, read over the whole clause: a venue preposition plus something that is not this sale. The
 * preposition may stand in the head or the tail ("on Etsy I cancelled lot 3", "I cancelled lot 3 on Etsy"). A
 * determiner that makes the sale someone else's (another, a different, the other, their) binds to a venue noun
 * in any position, and a name behind on, through, via, over on or with a sale word binds structurally.
 */
const VENUE_NOUN =
  '(?:sales?|sellers?|vendors?|shops?|stores?|merchants?|suppliers?|groups?|auctions?|pages?|streams?|lives?|shows?|platforms?|sites?|marketplaces?|threads?|posts?|listings?|accounts?|markets?|channels?|rooms?|events?|drops?|boutiques?|collectors?|admins?|hosts?)';
const OTHER_VENUE_DET = new RegExp('\\b(?:another|a\\s+different|a\\s+separate|a\\s+second|different|separate|other|their|his|her|that\\s+other|the\\s+other|an\\s+other|someone\\s+else\\s*\'?s|somebody\\s+else\\s*\'?s)\\s+(?:[a-z]+\\s+)?' + VENUE_NOUN + '\\b');
const VENUE_BRAND =
  /\b(?:in|on|with|at|from|through|via|over\s+(?:on|at)|from)\s+(?:ebay|etsy|poshmark|mercari|whatnot|vinted|depop|tiktok(?:\s+shop)?|instagram|offerup|craigslist|amazon|temu|shein|walmart|target|costco|shopify|grailed|therealreal|reverb|marketplace|facebook\s+marketplace)\b/;
// A venue noun after an article and optional modifiers, even in a detached order clause.
const VENUE_PHRASE = new RegExp(String.raw`\b(?:in|on|with|at|from|through|via) (?:a|an|the) (?:[a-z-]+ ){0,3}(?:${VENUE_NOUN}|grower|cent(?:re|er)|co-?op|app)\b`);
const VENUE_NAME = /\b(on|through|via|in|at|with|from)\s+([a-z][a-z0-9']{2,})\b/g;
// Payment, packaging, people and ordinary circumstances immediately after the preposition.
const LOCAL_OBJECT = /^(?:backup|standby|line|midday|home|work|friends|family|care|shipping|postage|tracking|insurance|packing|padding|bubble|wrap|extra|other|full|box|bag|you|here|now|scratch|today|us|change|approval|tax|delivery|pickup|free|sunday|tomorrow|regret|regrets|thanks|gratitude|money|funds|both|them|venmo|paypal|cash|payment)$/;
const NOT_A_PLACE_WORD =
  /^(?:paste|front|place|chat|there|advance|general|writing|return|person|queue|least|school|midnight|dinner|breakfast|lunch|supper|checkout|pickup|payment|bulk|former|latter|number|quantity|total|particular|addition|exchange|between|future|order|stock|error|honesty|passing|public|private|which|where|while|until|about|above|after|again|ahead|alone|always|another|around|before|behind|below|beside|beyond|inside|outside|though|through|toward|towards|under|within|without|yesterday|tomorrow|tonight|evening|morning|afternoon|weekend|weeknight|summer|winter|spring|autumn|january|february|march|april|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|great|short|small|large|whole|entire|every|other|almost|likely|really|simply|actually|please|thanks|sorry|before|during)$/;
const venueInPiece = (piece: string): boolean => {
  if (OTHER_VENUE_DET.test(piece) || VENUE_BRAND.test(piece)) return true;
  if (VENUE_PHRASE.test(piece)) return true;
  for (const [, prep, word] of piece.replace(/\bfalls? through\b/g, ' ').matchAll(VENUE_NAME)) {
    if (prep === 'with' && /^(?:the|that|this) (?:lot )?#?\d+ with /.test(piece)) continue;
    if (NOT_A_VENUE_NAME.test(word) || LOCAL_OBJECT.test(word) || TIME_OBJECT.exec(word)?.[0] === word || QUEUE_THING.test(word)) continue;
    if (!/^(on|through|via)$/.test(prep) && (word.length < 5 || NOT_A_PLACE_WORD.test(word))) continue;
    return true;
  }
  return false;
};
const THIRD_PARTY_SUBJECT =
  /\b(?:my|the|their|his|her|that|another|other|a\s+different)\s+(?:[a-z]+\s+){0,2}?(?:sellers?|vendors?|shops?|stores?|merchants?|suppliers?|platforms?|sites?|apps?|groups?|admins?|hosts?)\s+(?:[a-z]+\s+){0,2}$/;
/**
 * One gate for every act, claim, backup and release alike. A named lot binds which lot, never which sale. The
 * clause is cut at a reason ("because", "so"), and only the piece that names the lot is read, so a venue in
 * the reason never counts and a venue in the head or the tail of the act always does.
 */
function otherSale(text: string): boolean {
  // Orders may carry a venue even when their lot sits in the next clause.
  // An order explicitly bound to this lot retains the existing local-order rule.
  const reason = /\b(?:because|since|due to|so|but|cause|cuz)\b/;
  for (const part of text.split(reason)) {
    const purpose = part.search(PURPOSE_TO);
    const piece = purpose < 0 ? part : part.slice(0, purpose);
    if (/\b(?:order|purchase)\s+(?:for|on|of)\s+(?:lots?\s*#?\s*\d|#\s*\d)/.test(piece)) continue;
    if (!/\d|\b(?:order|purchase)\b/.test(piece)) continue;
    if (venueInPiece(stripCourtesy(piece))) return true;
    for (const m of piece.matchAll(RELEASE_VERB_ANY)) {
      if (THIRD_PARTY_SUBJECT.test(before(piece, m) + ' ')) return true;
    }
  }
  return false;
}

/** Every act one clause performs, with the words that only look like acts already set aside. */
interface ClauseActs {
  acts: Set<Act>;
  /** The only release in the clause was handing a thing onward, which a claim beside it overrules. */
  handoffOnly: boolean;
  /** The only release was an open pronoun or order tail, which an explicit claim beside it governs. */
  governedOnly: boolean;
  /** The queue act rested on a weak follower, which a claim beside it overrules. */
  weakQueue: boolean;
}

// Acquisition verbs govern both explicit lot references and bare numbers at the verb.
const QUICK_BUY = String.raw`(?:grab(?:bing)?|snag(?:ging)?|nab(?:bing)?|scoop(?:ing)?(?: up)?)`;
const CLAIM_VERB = String.raw`(?:${QUICK_BUY}|call(?:ing)?(?: dibs)?|want(?:ed)?|wanna|need(?:ed)?|would like|'d like|will take|'ll take|take|taking)`;
const ACQUISITION = new RegExp(String.raw`\b(?:(?:i|we)\s+)?${CLAIM_VERB}\s+(?:lots?\s*#?\s*\d+|#\s*\d+|\d+)\b`, 'g');
// A lot list at the opening can itself be the object requested for the speaker.
const FOR_SELF = /^(?:lots?\s*#?|#)\s*\d+(?:\s*(?:and|plus|&|\+)\s*(?:lots?\s*#?|#)?\s*\d+)*\s+for (?:me|us)(?: please| thanks)?$/;

function actsOf(text: string): ClauseActs {
  const acts = new Set<Act>();

  const bound = strongestRelease(
    releaseKinds(text, /\b(?:un ?claim(?:ed|ing)?|releasing|release[ds]?|cancel(?:led|ed|ing|ling|s)?)\b/g, (m) =>
      boundTakeBack(text, m),
    ),
    letsGo(text),
  );
  const strongRelease =
    lands(text, /\bwrong one\b/g) ||
    // Bare or bound to the lot. "Never mind my question" and "never mind the shipping" take nothing back.
    lands(text, /\b(?:never ?mind|nvm)\b/g, (m) => {
      const rest = stripCourtesy(after(text, m)).trim();
      // The act stands unless it dismisses a named thing that is not the lot: "never mind my question",
      // "never mind the shipping", "never mind about that".
      if (/^(?:lots?\s*#?\s*\d|#\s*\d|\d|it|this|that|on\s+(?:lot|#|\d|this)|my\s+(?:claim|spot))\b/.test(rest)) return true;
      return !/^(?:(?:the|a|an|my|your|his|her|their|our|these|those|about|what|how|who|whether|if)\b)/.test(rest);
    }) ||
    // "Do not want this one" takes a claim back. "Do not want to miss it" is a buyer hurrying to claim.
    /\b(?:don't|dont|do not|no longer)\s+want\s+(?:it|this|that|them|these|those|any|the\s+(?:lot|item|plant|one)|lot|#|\d|anymore)\b/.test(text) ||
    /\b(?:don't|dont|do not)\s+want\s*$/.test(text.trim());
  const elsewhere = otherSale(text);
  if (elsewhere) return { acts: new Set<Act>(), handoffOnly: false, governedOnly: false, weakQueue: false };
  const releases = strongRelease || bound !== null;
  const letGo = stronger(passes(text), handsAway(text));

  queueRead.weak = false;
  if (asksBackup(text) || asksNext(text)) acts.add('backup');
  const weakQueueRead = queueRead.weak;

  const claims =
    lands(text, /\b(?:re-?)?claim(?:ed|ing)?\b/g, (m) => {
      if (reported(text, m) || /^\s+(?:rules|word|process|order|form|check)\b/.test(after(text, m))) return false;
      if (/^\s+(?:the\s+)?(?:second|2nd|backup|back up)\b/.test(after(text, m))) return false;
      // "I claimed it by mistake" explains a take back; the claiming is over.
      return !(/claimed$/.test(m[0]) && /\b(?:yesterday|earlier|before|by mistake|accidentally|wrong)\b/.test(text));
    }) ||
    lands(text, /\bsold\b/g, (m) => {
      if (reported(text, m) || /^\s+(?:out|yesterday|already)\b/.test(after(text, m))) return false;
      if (/^\s+to\s+(?!me\b)/.test(after(text, m))) return false;
      // "Lot 3 is sold" and "I sold mine" report a sale. A buyer claiming says "sold" on its own.
      return !/\b(?:is|was|are|were|been|already|got|gets|it|that|this|i|we|you|he|she|they)\s+$/.test(before(text, m));
    }) ||
    lands(text, /\bmine\b/g, (m) => !/^\s+(?:is|was|has|arrived|came|looks|died)\b/.test(after(text, m))) ||
    lands(text, /\bdibs\b/g, (m) => !/^\s+(?:on\s+)?(?:the\s+)?(?:second|2nd|backup|back up)\b/.test(after(text, m))) ||
    // A claim slot, not a roster: wanting, needing or taking the named lot, or being back in on it.
    FOR_SELF.test(text) ||
    lands(text, ACQUISITION, (m) =>
      !countedAfter(after(text, m), true) &&
      !/^\s*(?:to|if|when|whenever|before(?! (?:it|this|that|anyone|someone|somebody|anybody|they|he|she|you)\b)|by|shipped|delivered|sent|mailed|packed|held|set|set aside|bundled|combined|with (?:lot|#|the other)|and\s+(?:lots?|#)\b.*\b(?:shipped|together))\b/.test(after(text, m)) && !/\b(?:you|they|he|she|if|when|whenever|who|that|and)\s+(?:(?:can|could|may|might|should|will|would|must|do|does)\s+)?$/.test(before(text, m)) && !/\b(?:don't|dont|do not|didn't|did not|never|not|no longer|wouldn't|won't)\s+$/.test(before(text, m))) ||
    lands(text, /\bback\s+in\s+(?:(?:for|on)\s+)?(?:lots?\s*#?\s*\d+|#\s*\d+|this|it|that)\b/g) ||
    lands(text, /\b(?:i'?ll take|i will take|take it|want it)\b/g, (m) => !/\b(?:you|they|he|she)\s+$/.test(before(text, m)));
  if (claims) acts.add('claim');

  // A thing handed onward in the very clause that claims it is the plan for the thing, not a take back.
  const handoffOnly = !releases && letGo === 'handoff' && !claims && !acts.has('backup');
  // Governing context in one clause: an explicit claim governs an open pronoun or order tail beside it
  // ("claim lot 3 drop it whenever you ship"). A named claim, spot or lot, a reason, or a change of
  // mind is strong above and still takes the claim back.
  const governedOnly = !strongRelease && bound === 'weak' && letGo !== 'release';
  if ((releases && !(governedOnly && claims)) || letGo === 'release' || handoffOnly) acts.add('release');
  return { acts, handoffOnly, governedOnly: governedOnly && !claims, weakQueue: weakQueueRead };
}

/** What one clause does, or nothing when it asks a question or only talks. */
function clauseIntent(clause: Clause): { intent: Intent; handoffOnly: boolean; queueTalk: boolean; governedOnly: boolean } {
  let text = clause.text.trim();
  // A condition of its own performs nothing, apart from an act said after it with no comma:
  // "if shipping is free claim lot 3". Another buyer cancelling inside it is never this buyer's release.
  if (/^(?:if|unless)\b/.test(opening(text))) {
    const { acts } = actsOf(text);
    return { intent: acts.has('backup') ? 'backup' : acts.has('claim') ? 'claim' : null, handoffOnly: false, queueTalk: false, governedOnly: false };
  }
  // "Claim if they release it" and "next if they cancel": the act stands before the condition.
  const condition = text.match(/\b(?:if|unless)\b/)?.index ?? 0;
  // A backup kept for a payment that might fail is talk, so its condition is read before it is cut away.
  // A conditional queue word whose condition names no lot coming free is talk beside a claim, in this
  // clause or another one, and keeps its conditional reading only when nothing claims beside it.
  const queued = queueCondition(text);
  const weakQueue = queued !== null && !LOT_COMES_FREE.test(queued.condition);
  const paymentBackup = queued !== null && weakQueue && /^back ?up\b/.test(text.slice(queued.at)) && PAYMENT_TALK.test(queued.condition);
  if (paymentBackup) text = text.replace(/\bback ?up\b/, ' ');
  else if (queued !== null && weakQueue && actsOf(text.slice(0, queued.at)).acts.has('claim')) {
    text = text.slice(0, queued.at) + text.slice(queued.at).replace(/^(?:back ?up|next)\b/, ' ');
  }
  if (condition > 0 && actsOf(text.slice(0, condition)).acts.size) text = text.slice(0, condition);
  // The same for a queue condition said with "should" or "in case": another buyer backing out inside
  // it is never this buyer's release. A time clause behind any other act is left whole above.
  const queueAt = text.match(/\b(?:should|in case|in the event(?: that)?|provided(?: that)?|whenever|when|once|assuming)\b/)?.index ?? 0;
  if (queueAt > 0 && actsOf(text.slice(0, queueAt)).acts.has('backup')) text = text.slice(0, queueAt);
  const { acts, handoffOnly, governedOnly, weakQueue: weakFollow } = actsOf(text);
  const intent = acts.has('release') ? 'release' : acts.has('backup') ? 'backup' : acts.has('claim') ? 'claim' : null;
  return { intent, handoffOnly: handoffOnly && intent === 'release', queueTalk: (weakQueue || weakFollow) && intent === 'backup', governedOnly: governedOnly && intent === 'release' };
}

/**
 * Letters a phone recognizer swaps for each other, folded to one shape. "so1d", "soId" and "sold" all fold the
 * same, while "gold" does not fold to "sold", so a real word is not mistaken for a claim.
 */
function ocrFold(token: string): string {
  return token
    .toLowerCase()
    .replace(/rn/g, 'm')
    .replace(/[1|!i]/g, 'l')
    .replace(/[0q]/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/[^a-z]/g, '');
}

const FOLDED_INTENT: Record<string, Intent> = Object.fromEntries(
  [
    ['claim', 'claim'],
    ['claimed', 'claim'],
    ['sold', 'claim'],
    ['mine', 'claim'],
    ['dibs', 'claim'],
    ['next', 'backup'],
    ['backup', 'backup'],
  ].map(([w, i]) => [ocrFold(w), i as Intent]),
);

/** A short comment with one claim word the recognizer misread, like "so1d" or "dlbs". */
function misreadIntent(words: string): Intent {
  const tokens = words.split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 5) return null;
  for (const t of tokens) {
    const bare = t.replace(/^[^\w$|!]+|[^\w$|!]+$/g, '');
    // OCR is only a fallback for a damaged token. Never revive a literal
    // action that the grammar rejected (for example, a backup generator).
    if (bare.length < 4 || /^(?:claim(?:ed)?|sold|mine|dibs|next|backup)$/i.test(bare)) continue;
    const hit = FOLDED_INTENT[ocrFold(bare)];
    // OCR recovery cannot override an explicit negation.
    if (hit && !negatedAt(words, words.indexOf(t))) return hit;
  }
  return null;
}

// Normalize only sale vocabulary. Keep the original comment for display and timestamps.
const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const NUMBER_WORD = new RegExp(String.raw`\b(lots?\s+)(?:(${TENS.slice(2).join('|')})(?:[ -](${SMALL.slice(1,10).join('|')}))?|(${SMALL.join('|')}))\b`, 'gi');
const PURCHASE_HEAD = String.raw`(?:buying|choos(?:e|ing)|snatch(?:ing)?|taking home|reserve|bag|pack|ring up|stick|toss|mark)`;
const ACTION_HEAD = String.raw`(?:${PURCHASE_HEAD}|assign|handing|passing|${CLAIM_VERB}|claim(?:ing)?|sold|mine|dibs|buy|back ?up|next|alternate|second|nil|waiting list|wait ?list(?: me)?|release|cancel|withdraw|drop|scratch|pass|let|give up|remove|pull|knock|erase|queue(?: me)?|put me|keep me|add me|sign me up|wait in line)`;
const NEXT_FRAME = new RegExp(String.raw`(?:\s+(?:and|then)\s+|\s*[/|]\s*|(?<=\d)\s+(?=${ACTION_HEAD}\s+(?:(?:on|for) )?(?:lots? )?#?\d))(?=(?:(?:please|i|will|i'll|also|then|just)\s+)*${ACTION_HEAD}\b)`, 'gi');

function frameText(raw: string): string {
  return raw.replace(/’/g, "'")
    .replace(/(?![🙋✋🖐👋♀♂])\p{Extended_Pictographic}/gu, ' ')
    .replace(/\b(switch|change|move) (?:my )?claim from ((?:lot )?#?\d+) to ((?:lot )?#?\d+)/gi, 'correction $3 not $2')
    .replace(/^([\p{Lu}][\p{L}’'.-]+(?: [\p{Lu}][\p{L}’'.-]+){1,2}),\s+((?:[Ll]ot )?#?\d+ is yours)/u, '$2 $1')
    // Preserve a price marker as a boundary so neither OCR nor a bare act can borrow its digits.
    .replace(/[$£€]\s*\d+(?:[.,]\d+)*/g, '¤')
    .replace(NUMBER_WORD, (_, prefix, tens, unit, small) =>
      prefix + (small ? SMALL.indexOf(small.toLowerCase()) : TENS.indexOf(tens.toLowerCase()) * 10 + (unit ? SMALL.indexOf(unit.toLowerCase()) : 0)))
    .replace(/\b(?:c+l+a+i+m+|s+o+l+d+|m+i+n+e+)\b/gi, word => word.replace(/(.)\1+/gi, '$1'))
    .replace(/\b(claim|mine|sold|backup|next)!+\s*(?=(?:lots?\s*)?#?\d)/gi, '$1 ')
    .replace(/!+\s*(?=[🙋✋🖐])/gu, ' ')
    .replace(/(\d(?: please| pls)?)\s+(?=(?:not|instead of|rather than|in place of|ignore my)\s+(?:(?:lots?|number)\s*)?#?\d)/gi, '$1; ')
    .replace(/(\bis yours),\s+/gi, '$1 ')
    .replace(NEXT_FRAME, '; ');
}

// Inspect the subject and mood immediately before the action. An implied buyer
// ("claim 8") and a present first-person action can perform it. A modal suggestion,
// quoted action or another person's acquisition cannot, even through OCR fallback.
const PERFORMANCE = new RegExp(String.raw`\b(?:claim(?:ed|ing|s)?|re-?claim|sold|call(?:ing)?|buy(?:ing)?|take|taking|${QUICK_BUY}|releas\w*|back ?up|cancel\w*|mine|dibs|next|second|alternate|standby|nil|queue)\b`);
const SUGGESTION = /\b(?:could|should|would|might|ought to)(?: have| be| really| just| also| probably| totally| please| definitely)*$/;
const OTHER_ACTOR = /(?:^|\s)(?:(?:some|any)(?:one|body)(?: else)?|whoever|they|she|he|you|(?:my|our|your|his|her|their|the)(?: [a-z'-]+){1,3})(?: (?:can|will|did|has|is|please|just|already|also|wants? to|plans? to|is going to|needs? to))*$/;
function unreal(raw: string): boolean {
  const text = raw.trim();
  if (/^(?:next (?:sale|auction)|tomorrow's sale)\b/.test(text) ||
      /^(?:i|we) (?:might|may)\b/.test(text) ||
      /^if (?:i|we) (?:had|were|could)\b.*\bwould\b/.test(text)) return true;
  const act = PERFORMANCE.exec(text);
  if (!act) return false;
  const prefix = text.slice(0, act.index).trim();
  if (/\b(?:wish(?:ed)?|almost|nearly|if only|last (?:sale|auction|time|week|month|year))\b/.test(prefix)) return true;
  if (/\b(?:claimed|bought|sold|released|cancelled)\b.*\b(?:last|previous|prior) (?:sale|auction|time|week|month|year)\b/.test(text)) return true;
  // A queue condition or handoff describes another participant as part of the buyer's act.
  if (/^(?:if|when|once|unless)\b/.test(text) || /^(?:let|give|pass|hand|transfer)\b/.test(opening(text))) return false;
  if (/^take (?:the |a )?(?:second|next|backup)\b/.test(text.slice(act.index))) return false;
  if (SUGGESTION.test(prefix)) return true;
  if (position(prefix + ' ' + act[0])) return false;
  // A past-tense acquisition with an expressed subject reports someone else's
  // place unless the speaker is that subject. Bare "claimed" is sale shorthand.
  if (/^(?:claimed|claims)$/.test(act[0]) && prefix &&
      !/\b(?:i|we|i've|we've)(?: (?:have|already|just|also|actually))*$/.test(prefix) &&
      !/^(?:just|already|please|also|actually|yes|ok|okay|(?:lot )?#?\d+)$/.test(prefix)) return true;
  if (/\b(?:congrats|congratulations|congratulate|whoever|who)\b/.test(prefix) && /^claim/.test(act[0])) return true;
  // "my claim" and "the next buyer" can be objects of a removal or transfer.
  return /^(?:claim|buy|tak|grab|snag|nab|scoop|call|releas|cancel)/.test(act[0]) && OTHER_ACTOR.test(prefix);
}

// Replace the governed object with a marker so every frame has the same list and unit rules.
function objectSlot(text: string) {
  const match = /(?:\b(?:lots?|items?|number)\s*#?\s*|#\s*|(?<![\w.$]))(\d+)(?![\w%]|\.\d)/.exec(text);
  if (!match) return null;
  const end = match.index + match[0].length;
  if (countedAfter(text.slice(end), true) && !/^\s+(?:falls through|opens|becomes available|goes to|has|looks|frees up|comes back)\b/.test(text.slice(end))) return null;
  const rest = listRest(text, end);
  return {
    shape: text.slice(0, match.index) + '@' + text.slice(rest.end),
    lots: [Number(match[1]), ...rest.lots.map(l => l.lot)],
  };
}

// Complete first-person requests can omit their object only under a seller's lot.
const HAND = /(?:🙋|✋|🖐|👋)(?:[🏻-🏿])?(?:\u200d[♀♂])?\ufe0f?/gu;
// A request may carry an article, a preposition and courtesies independently of its object.
const SELF_HEAD = /^(?:me|yes|yep|yeah|my name|please and thank you|please|pls|plz|bin|buy it now|count me in|i(?: will|'ll) buy|(?:i am )?not passing|i(?: am|'m) in|i(?: will|'ll) have|(?:i )?call(?:ing)?(?: dibs)?)$/;
const COURTESY = String.raw`(?:please|pls|plz|ty|thanks|thank you|thank u|thx|kindly)`;
const LEADING_THANKS = new RegExp(String.raw`^(?:${COURTESY}|sorry)(?: and)?\s+`);
const TRAILING_THANKS = new RegExp(String.raw`\s+(?:and )?${COURTESY}$`);

function requestCore(shape: string): string {
  let core = shape.replace(HAND, ' me ').replace(/\s+/g, ' ').trim().replace(/\bme me\b/g, 'me');
  // A single name may follow a courtesy, but never consume a grammatical connector.
  core = core.replace(/\b(please|pls|thanks) (?!and|on|for|me|now|in|up|not)[a-z]+$/, '$1');
  for (;;) {
    const next = core.replace(LEADING_THANKS, '').replace(TRAILING_THANKS, '');
    if (core === next) return core;
    core = next;
  }
}

function selfHead(head: string): boolean {
  const request = requestCore(head.replace(/ (?:on|for|the)$/, '')).replace(/^(?:oh+|ok|okay|hey) /, '');
  return /^(?:yes|yep|yeah) (?:indeed|absolutely|definitely)$/.test(request) || SELF_HEAD.test(request) || /^(?:sign|write|put|add|mark|count|list|pencil|set) (?:me|my name)(?: up| down| in)?$/.test(request);
}

// A position can follow a placement verb or stand alone. The relation to the
// current holder is itself a position, with or without an explicit queue verb.
const PLACEMENT = /^(?:(?:just|please|also|i am|i'm|i will be|i'll be|(?:put|keep|add|place|list|count) me(?: down)?(?: as)?) )+/;
const POSITION_HEAD = /^(?:runner[ -]up|nil|next|second|2nd|third|alternate|back ?up|waiting list|wait ?list(?: me)?|stand ?by|queue(?: me)?|in (?:the )?line|waiting in the wings)(?: in (?:the )?line| up)?(?: spot| place| position| buyer| person)?$/;
const HOLDER_RELATION = /^(?:(?:queue me|next|second|in line) )?(?:behind|after|following) (?:whoever|the (?:person|buyer) who) (?:got|gets|claimed|claims|has|takes)$/;
function position(head: string): boolean {
  const rank = requestCore(head.replace(/ (?:on|for)$/, '')).replace(PLACEMENT, '')
    .replace(/^(?:right|just|directly|immediately|line me up|me|i want) /, '').replace(/ here$/, '');
  if (/^behind (?:them|her|him)$/.test(rank)) return true;
  return POSITION_HEAD.test(rank) || HOLDER_RELATION.test(rank) ||
    /^(?:(?:right|just|directly|immediately) )?(?:behind|after|following) (?:the )?(?:(?:first|current|winning) )?(?:winner|buyer|claim|claimant|bidder)$/.test(rank);
}

// A condition supplies a queue object only if it describes a place coming free.
const HOLDER = String.raw`(?:they|she|he|(?:the )?(?:winner|buyer|first person|first buyer|claimant))`;
const DEFAULTS = String.raw`(?:never pays?|drops?(?: out)?|(?:do(?:es)? not|don't|doesn't|fail(?:s)? to) (?:pay|respond|reply|show up)|ghosts?|pass(?:es)?|backs? out|cancels?|changes? (?:her|his|their) mind)`;
const AVAILABLE = String.raw`(?:frees? up|comes? back|falls? through|opens?(?: back)?(?: up)?|becomes? available)`;
const OPEN_SPOT = new RegExp(String.raw`^(?:if|when|once|in case|should) (?:${HOLDER} ${DEFAULTS}(?: (?:(?:on|of|for|about) )?@)?|(?:@|it) ${AVAILABLE}|(?:no payment|payment never (?:lands|arrives)) (?:on|for) @)(?: (.*))?$`);
function takesPlace(core: string): boolean {
  return position(core) || selfHead(core) ||
    /^(?:put me in|i(?: will|'ll)? (?:want|take|buy|have|claim) (?:it|that)|mine|sold|claim(?: it)?)$/.test(core);
}
function queueRequest(shape: string): boolean {
  const head = shape.split(/\s+(?:if|when|once|should|in case)\s+/)[0].replace(/ (?:right )?here$/, '');
  if (head.endsWith(' @') && position(head.slice(0, -2))) return true;
  if (position(head) && OPEN_SPOT.test(shape.slice(head.length + 1))) return true;
  const afterCondition = OPEN_SPOT.exec(shape)?.[1];
  return !!afterCondition && takesPlace(afterCondition);
}

// Resolve the direction of a change to a buyer's tab before "take" can acquire anything.
// A possessive source after a removal verb supplies direction, even for a
// seller-specific container name. A destination must be a buying instruction.
const OWN_CONTAINER = String.raw`(?:my|our) (?:tab|invoice|bill|box|order|list|basket|cart|pile|bundle|carton)`;
const REMOVE_OBJECT = new RegExp(String.raw`^(?:(?:i|we)(?: will|'ll) )?(?:(?:take|taking|remove|drop|scratch|cross|pull|strike|knock|erase|delete|${QUICK_BUY}) )?@ (?:off(?: of)?|from|out of) (?:(?:my|our) [a-z][\w'-]*|mine|ours|what (?:i|we) (?:owe|have|hold))\b`);
const ADD_OBJECT = new RegExp(String.raw`^(?:(?:put|add|tuck|place|include|stick|toss|pack|bag) )?@ (?:on|to|in|into|onto) ${OWN_CONTAINER}(?: for me)?$`);
function buyerDestination(shape: string): boolean {
  return ADD_OBJECT.test(shape) ||
    /^(?:put|add|tuck|include|place|pack|bag) @ (?:in )?with (?:my|our) (?:others|order|items|lots)$/.test(shape) ||
    /^(?:box up @|box @ up|set @ aside|set aside @) for (?:me|us)$/.test(shape) ||
    /^(?:that |this )?@ (?:is )?(?:coming|going) home with (?:me|us)$/.test(shape);
}
const RETURN_TO_ROOM = /^(?:@ (?:is )?(?:back )?up for grabs(?: from (?:me|us))?|(?:i am |i'm )?(?:(?:let(?:ting)?|put(?:ting)?) @ back(?: (?:in|into|to) (?:the )?(?:pool|queue|sale|line))?|back(?:ing)? out of @|free(?:ing)? (?:up @|@ up)(?: for (?:the )?next (?:person|buyer|bidder))?))$/;
const RELEASE_FRAME = /^(?:(?:i |i am )?(?:let(?:ting)? @ go|giv(?:e|ing) up @|(?:scratch|withdraw|release|cancel|drop) @|remove me from (?:(?:backup|the queue|the list) (?:on|for))?\s*@|(?:can't|cannot|can no longer|won't) (?:take|buy|keep|use) @))$/;
const RELEASE_CLOSE = new RegExp(String.raw`\s+${CLOSER.source.slice(1)}$`);
function removal(shape: string): boolean {
  let core = shape.replace(/^(?:i|we) (?:need|have|want) to /, '')
    .replace(/\s+(?:out there|for someone else)$/, '').replace(/\s+(?:because|since|due to)\s+.+$/, '');
  for (;;) {
    const next = requestCore(core.replace(/\s+for (?:me|us)$/, '').replace(RELEASE_CLOSE, ''));
    if (next === core) return /^(?:(?:i am|i'm) out on @|@ (?:is )?(?:available again from (?:me|us)|back to the (?:group|room|pool))|(?:do not|don't) (?:invoice|bill|charge) (?:me|us) for @)$/.test(core) ||
      REMOVE_OBJECT.test(core) || RETURN_TO_ROOM.test(core) || RELEASE_FRAME.test(core);
    core = next;
  }
}

// A first-person acquisition can be expressed by a verb, a destination
// or a buyer label. Packing and holding alone do not imply ownership.
const QUICK_HEAD = new RegExp('^' + QUICK_BUY + '$');
function acquisition(core: string): boolean {
  const [before, after] = core.split('@').map(part => part.trim());
  const head = before.replace(/^(?:i|we)(?: am| are| will|'ll|'m)? /, '').replace(/ the$/, '');
  const tail = after.replace(/^is /, '');
  if (QUICK_HEAD.test(head) && /^(?:before|after) /.test(tail)) return true;
  if (!head && /^(?:mine|sold to me|coming to my house|home with me)$/.test(tail)) return true;
  if (head === 'mark' && tail === 'sold to me') return true;
  if (!/^(?:|for (?:me|us)|home with (?:me|us))$/.test(tail)) return false;
  if (/^(?:reserve|bag|pack|ring up)$/.test(head)) return !!tail;
  return /^(?:buying|choos(?:e|ing)|snatch(?:ing)?|taking home|will have|have)$/.test(head) &&
    (head !== 'have' || /^(?:i|we)(?: will|'ll)/.test(before));
}

type BoundAct = { intent: Act; lots: number[] };

function requestFrame(clause: Clause, clauses: Clause[], index: number, section: boolean): BoundAct | undefined {
  const text = clause.text.trim();
  const slot = objectSlot(text);
  const core = requestCore(slot?.shape ?? text);
  const prior = clauses[index - 1];
  // Test the opening condition before question syntax ("when", "should").
  if (prior && !prior.asked && takesPlace(core)) {
    const source = objectSlot(prior.text.trim());
    const match = OPEN_SPOT.exec(source?.shape ?? prior.text.trim());
    if (match && !match[1]) {
      const ref = source ?? (index >= 2 && !isQuestion(clauses[index - 2]) ? objectSlot(clauses[index - 2].text) : null);
      if (ref) return { intent: 'backup', lots: ref.lots };
    }
  }
  const context = prior && !isQuestion(prior) && !unreal(prior.text) && !otherSale(prior.text)
    ? prior.text.trim() : '';
  const previous = objectSlot(context);
  const wait = OPEN_SPOT.exec(previous?.shape ?? context);
  const as = (intent: Act): BoundAct => ({ intent, lots: slot?.lots ?? [] });
  if (!slot) {
    if (clauses.length === 1 && section && selfHead(core)) return as('claim');
    return undefined;
  }
  if (removal(core)) return as('release');
  if (queueRequest(core)) return as('backup');
  const [head, tail] = core.split('@').map(s => s.trim());
  const direct = acquisition(core) || selfHead(head) && (!tail || tail === 'me') ||
    !head && /^(?:(?:for|to) )?(?:me|us)$/.test(tail) || buyerDestination(core);
  if (direct) return as(wait && !wait[1] ? 'backup' : 'claim');
  if (core === '@') {
    if (position(context)) return as('backup');
    if (/^(?:home with (?:me|us)|please and thank you)$/.test(context) ||
        /^(?:coming to my house|home with me)$/.test(requestCore(clauses[index + 1]?.text.trim() ?? ''))) return as('claim');
    if (clauses.length === 1 || (slot.shape !== core && clauses.slice(0, index).every(c => !stripCourtesy(c.text).trim())) || selfHead(context)) return as('claim');
  }
  return undefined;
}

// A recipient is an explicit full name, never a role, delivery destination or unnamed relative.
function transferRecipient(raw: string): string | undefined {
  const text = raw.trim().replace(/^please\s+|(?:\s+please)?[!.]*$/gi, '').trim();
  const slot = objectSlot(text.toLowerCase());
  if (!slot) return undefined;
  const start = slot.shape.indexOf('@');
  const end = start + text.length - slot.shape.length + 1;
  const shape = text.slice(0, start) + '@' + text.slice(end);
  const object = String.raw`(?:my )?(?:claim (?:on|for) )?@`;
  const name = String.raw`([\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){1,2})`;
  const to = new RegExp(`^(?:give|giving|transfer|transferring|move|moving|hand|handing|pass|passing|assign|assigning) ${object} (?:(?:over|across|along) )?to ${name}$`, 'iu');
  const subject = new RegExp(`^(?:let ${name}|${name} (?:can|may)) (?:have|take) ${object}$`, 'iu');
  const assignment = new RegExp(`^${object} (?:goes to|should go to|is for|is yours) ${name}$`, 'iu');
  const candidate = (to.exec(shape) ?? subject.exec(shape) ?? assignment.exec(shape))?.slice(1).find(Boolean);
  if (candidate && !logisticsTo('to ' + candidate.toLowerCase()) && candidate.split(/\s+/).every(w => /^\p{Lu}/u.test(w)) &&
      !/^(?:the|my|your|next|any|someone|anyone|whoever|ups|usps|fedex|dhl)\b/i.test(candidate)) return candidate;
  return undefined;
}

type Reading = BoundAct & { text: string; unbound?: boolean; recipient?: string; correctPrevious?: boolean };
type ParsedFrame = Reading & {
  handoffOnly: boolean;
  queueTalk: boolean;
  governedOnly: boolean;
};

// Read each object once, before applying the cross-clause rules. Explicit requests
// are complete acts. The longer prose grammar can also yield governed handling talk.
function parseFrame(words: string, clauses: Clause[], index: number, section: boolean): ParsedFrame | null {
  const clause = clauses[index];
  const text = clause.text.trim();
  if (isQuestion(clause) || unreal(text) || otherSale(text)) return null;
  const flags = { handoffOnly: false, queueTalk: false, governedOnly: false };
  const recipient = transferRecipient(words.slice(clause.at, clause.end));
  if (recipient) return { ...flags, recipient, intent: 'release', text, lots: objectSlot(text)?.lots ?? [] };
  // A condition describing the holder is not itself the speaker withdrawing.
  const conditional = objectSlot(text);
  const condition = conditional && OPEN_SPOT.exec(conditional.shape);
  if (condition && !condition[1]) return null;
  const request = requestFrame(clause, clauses, index, section);
  if (request) return { ...flags, ...request, text };
  const parsed = clauseIntent(clause);
  const intent = parsed.intent;
  if (!intent) return null;
  const lots = lotsIn(text, intent);
  // Retain the failed binding until validation so the active section cannot
  // silently replace an explicit number outside the app's exact integer range.
  if (!lots.length && conditional?.lots.some(n => !Number.isSafeInteger(n))) lots.push(...conditional.lots);
  return { ...parsed, intent, text, lots };
}

// Match the negated object to a replacement, independently of apologies or
// explanations. Keep other acts in the comment in their original positions.
function correctionFrames(clauses: Clause[]): Map<number, ParsedFrame> {
  const result = new Map<number, ParsedFrame>();
  if (!clauses.some(c => /\b(?:not|instead of|rather than|in place of|ignore|meant|correction|typo|wrong|typed|should be|should have been)\b/.test(c.text))) return result;
  const candidates = clauses.map((c, index) => {
    if (isQuestion(c) || unreal(c.text) || otherSale(c.text)) return null;
    const text = requestCore(c.text.trim()).replace(/^(?:(?:oops|sorry|typo|wrong number|correction)\s+)+/, '');
    const slot = objectSlot(text);
    if (!slot) return null;
    const frame = { index, text, lots: slot.lots, handoffOnly: false, queueTalk: false, governedOnly: false };
    if (/^(?:not|instead of|rather than|in place of|ignore(?: my)?|(?:i )?typed|release) @$/.test(slot.shape) || /^@ is wrong$/.test(slot.shape)) return { ...frame, intent: 'release' as const };
    if (/^(?:(?:i )?(?:meant(?: to claim)?|mean|wanted|claim|take|mine|sold|(?:that|it) should (?:be|have been)) )?@(?: is (?:right|the one(?: i meant)?))?$/.test(slot.shape)) return { ...frame, intent: 'claim' as const };
    return null;
  });
  for (const wrong of candidates) {
    if (wrong?.intent !== 'release') continue;
    const right = candidates.filter((c): c is NonNullable<typeof c> => c?.intent === 'claim' && !result.has(c.index))
      .sort((a, b) => Math.abs(a.index - wrong.index) - Math.abs(b.index - wrong.index))[0];
    if (!right) continue;
    result.set(Math.min(wrong.index, right.index), wrong);
    result.set(Math.max(wrong.index, right.index), right);
  }
  // An omitted old lot can only be resolved after sorting all events by time.
  for (const right of candidates) {
    if (right?.intent !== 'claim' || result.has(right.index)) continue;
    if (/\bis the one i meant$/.test(right.text) || /^(?:(?:i )?meant|(?:that|it) should be)\b/.test(right.text) ||
        /^(?:correction|typo|wrong number)\b/.test(clauses[right.index - 1]?.text.trim() ?? '')) {
      result.set(right.index, { ...right, correctPrevious: true });
    }
  }
  return result;
}

// An elliptical act owns the adjacent detached reference before it can
// inherit a different act's lot. A price, count, time or question never fills
// this slot. Keep the reference local even if there are several acts.
function detachedReference(c: Clause): number[] {
  if (isQuestion(c) || unreal(c.text) || otherSale(c.text)) return [];
  const core = requestCore(c.text.trim()).replace(RELEASE_CLOSE, '');
  // A definite article can introduce a described item ("the 219 plant").
  // Keep time, quantity, payment, shipping and other people's objects out.
  if (/^(?:she|he|they|you|my (?:friend|sister|brother|mom|dad))\b/.test(core)) return [];
  const described = core.replace(/^(the|that|this) (\d+) (?:plant|item|pot|cutting|box)$/, '$1 $2');
  const slot = objectSlot(described);
  if (!slot || /\d/.test(slot.shape)) return [];
  const labelled = /^(?:the|that|this) /.test(core) || /(?:lot |#)\d/.test(core);
  if (!labelled && /\b(?:at|by|until|around|pay|paid|owe|ship to|shipping to) @$/.test(slot.shape)) return [];
  if (/\b(?:zip|postal code|size|price|temperature)\b/.test(slot.shape)) return [];
  return slot.lots;
}

function bindAdjacent(clauses: Clause[], frames: (ParsedFrame | null)[]) {
  const used = new Set<number>();
  const single = frames.filter(Boolean).length === 1;
  const references = clauses.map((clause, i) => frames[i] ? [] : detachedReference(clause));
  for (const [i, frame] of frames.entries()) {
    if (!frame || frame.lots.length) continue;
    const choices = references.flatMap((lots, j) => lots.length && !used.has(j) ? [j] : []);
    const local = choices.filter(j => Math.abs(j - i) === 1);
    const candidates = single ? choices : local;
    if (candidates.length > 1) {
      frame.unbound = true;
    } else if (candidates.length) {
      const j = candidates[0];
      frame.lots = references[j];
      used.add(j);
    }
  }
}

// Preserve a failed instruction for review without creating a queue event.
// Only imperative or first-person heads qualify, after the ordinary talk gates.
const INSTRUCTION = new RegExp(String.raw`^(?:i(?: am| will|'ll|'m)? )?(?:${PURCHASE_HEAD}|claim|sold|mine|dibs|take|assign|release|transfer|back ?up|queue|correct(?:ion)?|switch)\b`);
function unresolved(clause: Clause): boolean {
  const text = opening(clause.text);
  if (/^back ?up /.test(text) && QUEUE_THING.test(text.replace(/^back ?up /, ''))) return false;
  if (/^(?:pack|bag) @ (?:in|with|using) /.test(objectSlot(text)?.shape ?? '')) return false;
  return INSTRUCTION.test(text) && !!objectSlot(text) && !isQuestion(clause) &&
    !unreal(text) && !otherSale(text) && !negatedAt(text, 0);
}

function readings(raw: string, section = false, onUnplaced?: () => void): Reading[] {
  const words = frameText(raw);
  if (/^c$/i.test(words.trim()) || isBareLotList(words)) return [{ intent: 'claim', text: words, lots: lotsIn(words, 'claim') }];
  const clauses = clausesOf(words);
  const corrected = correctionFrames(clauses);
  const frames = clauses.map((_, index) => corrected.get(index) ?? parseFrame(words, clauses, index, section));
  bindAdjacent(clauses, frames);
  const missing = clauses.filter((c, i) => !frames[i] && unresolved(c));
  const read = frames.filter((frame): frame is ParsedFrame => frame !== null);
  // "Claim lot 3, I will pass the box on" claims the box and says where it is going. Handing a thing
  // onward only releases when nothing else in the comment claims or queues for it.
  const unhanded = read.some((s) => s.intent !== 'release') ? read.filter((s) => !s.handoffOnly) : read;
  // Governing context across clauses: an explicit claim in the same comment governs pronoun handling,
  // delivery, packing and other order talk, whatever adverb or time word that talk carries. Only a
  // strong release above, naming the claim, spot or lot itself, a reason, or a change of mind, remains.
  const kept = unhanded.some((s) => s.intent === 'claim') ? unhanded.filter((s) => !s.governedOnly) : unhanded;
  const said = kept.some((s) => s.intent === 'claim') ? kept.filter((s) => !s.queueTalk) : kept;
  if (!said.length && !missing.length) {
    const eligible = clauses.filter((c) => !isQuestion(c) && !unreal(c.text) && !otherSale(c.text)).map((c) => c.text).join(' ');
    const intent = misreadIntent(eligible);
    return intent ? [{ intent, text: eligible, lots: lotsIn(eligible, intent) }] : [];
  }
  const result: Reading[] = [];
  let previous: (typeof said)[number] | undefined;
  for (const next of said) {
    const terse = (s: typeof next) => s.text.trim().split(/\s+/).length <= 5;
    const reversal = /\b(?:actually|wait|instead|scratch|changed my mind)\b/.test(next.text);
    if (previous?.intent === 'backup' && next.intent === 'claim' && terse(previous) && terse(next) && !reversal) {
      // A terse pair describes one position only when it shares an object.
      const queued = previous.lots;
      const claimed = next.lots;
      if (!queued.length || !claimed.length || claimed.every(lot => queued.includes(lot))) continue;
    }
    // A change of mind explains an explicit reclaim, but reverses a first claim.
    if (previous?.intent === 'claim' && /\b(?:again|re-?claim)\b/.test(previous.text) && next.text.trim() === 'changed my mind') continue;
    result.push(next);
    previous = next;
  }
  if (onUnplaced && missing.length) {
    const bound = new Set(result.flatMap(a => a.lots));
    if (missing.some(c => objectSlot(c.text)?.lots.some(l => !bound.has(l)))) onUnplaced();
  }
  return result;
}

/*
 * Lot numbers are read as lot lists only. A named list ("lot 3 and 4", "#3, 4 and 5") and a bare list
 * standing at its act word ("claim 3 and 7", "3 and 4 mine", a bare "3, 4") name lots. A number anywhere
 * else is a size, a price, a count or a time: "claim 3, will pay in 24 hours" is lot 3 alone, and so is
 * "claim 3, love a 2 inch pot". A list stops at the first word that is not part of it, and a number carrying
 * a unit ("24 hours", "2 inch", "5 leaves") is never a lot in a bare list.
 */

interface FoundLot {
  lot: number;
  at: number;
}

const UNIT_AFTER =
  /^(?:\s*(?:%|")|\s+(?:hours?|hrs?|minutes?|mins?|seconds?|secs?|days?|weeks?|months?|years?|inch(?:es)?|cm|mm|leaves|leaf|dollars?|bucks|percent|am|pm|stars?|plants?|items?|pots?|cuttings?|seeds?|pounds?|lbs?|ounces?|oz|grams?|kg|miles?|km|feet|foot|ft|yards?|photos?|pictures?|people|persons?|buyers?|watchers?|boxes|comments?|views?|likes?)\b)/i;
const LOT_NUMBER = String.raw`(\d+)(?![\d\w%]|\.\d)`;
/**
 * Words that may stand right behind a lot number joined only by a comma or a space: a courtesy, a connector, a
 * claim word, or the payment and pickup talk that closes a claim. Any other word there makes it a count of
 * something ("4 quart bowl", "4 pack would be great", "4 tonight works").
 */
const AFTER_LOT =
  /^(?:please|pls|plz|thanks|thank|thx|ty|and|also|plus|with|then|too|as|along|together|through|thru|for|on|mine|sold|claim|claimed|dibs|next|backup|back|pay|paying|paid|will|ill|i|ive|im|can|we|ship|shipping|send|venmo|paypal|zelle|cash|cashapp|if|or|but|so|ok|okay|yes|asap|total|same|both|each|all|pickup|pick|after|before|at|by|from|until|when|while|once|because|since)\b/i;
/** A measure after a number: a unit, a clock time, a counted plural, or a range of them ("4 to 5 inches"). */
const MEASURE_UNIT =
  /^(?:quarts?|gallons?|gal|liters?|litres?|pints?|cups?|inch(?:es)?|in\.|ft|oz|ml|packs?|tiers?|stems?|blooms?|leaf|leaves|tall|wide|long|deep|high)\b/i;
function measureAfter(text: string): boolean {
  // A dimension: "4 by 5 inches", "4 x 6".
  if (/^\s*(?:by|x|×)\s*\d/i.test(text)) return true;
  if (UNIT_AFTER.test(text) || /^\s+o'?clock\b/i.test(text)) return true;
  const range = text.match(/^\s*(?:-|–|—|to|through|thru)\s*\d+(?:\.\d+)?(.*)$/i);
  if (range && (UNIT_AFTER.test(range[1]) || MEASURE_UNIT.test(range[1].trim()) || measureAfter(range[1]))) return true;
  const word = text.match(/^\s+([a-z']+)/i)?.[1];
  if (word !== undefined && MEASURE_UNIT.test(word)) return true;
  const plural = text.match(/^\s+([a-z]{3,}s(?<![sui]s))\b/i)?.[1].toLowerCase();
  return plural !== undefined && !/^(?:thanks|dibs|this|yes|plus|always|unless|across|besides|lots)$/.test(plural);
}
/**
 * A number joined by a comma or a space is a lot only when the next word closes it. A number joined by an explicit
 * connector ("and", "plus", "also", "&") or standing right behind its act word is a lot unless a measure follows.
 */
function countedAfter(text: string, joined = false): boolean {
  if (measureAfter(text)) return true;
  if (joined) return false;
  const word = text.match(/^\s+([a-z']+)/i)?.[1];
  if (word === undefined) return false;
  // A number joined only by a comma or a space with a short closing run behind it ("4 hooray", "4 Dee", "4 love
  // them both") is a lot, because a count of something carries a noun and a sentence after it.
  const run = text.split(/[.!?;,\n]/)[0].trim().split(/\s+/).filter(Boolean);
  if (run.length <= 3 && !/^(?:tonight|today|tomorrow|now)$/i.test(word)) return false;
  // A time closes a list only when nothing follows it: "3 and 4 tonight" lists, "4 tonight works" counts.
  if (/^(?:tonight|today|tomorrow|now)$/i.test(word)) return !/^\s+[a-z']+\W*$/i.test(text);
  return !AFTER_LOT.test(word);
}
const LIST_NEXT = new RegExp(
  String.raw`^\s*(?:,\s*(?:(?:and|plus|then|also)(?:\s+(?:also|then))?\s+|&\s*(?:also\s+)?)?|(?:and|plus|also|with|then)(?:\s+(?:also|then))?\s+|as well as\s+|along with\s+|together with\s+|in addition to\s+|&\s*(?:also\s+)?|\+\s*|/\s*|\s+)(?:(?:lots?|items?|number)\s*#?\s*|#\s*)?` + LOT_NUMBER,
  'i',
);
const RANGE_NEXT = new RegExp(String.raw`^\s*(?:-|–|—|through|thru|to)\s*(?:(?:lots?|items?|number)\s*#?\s*|#\s*)?` + LOT_NUMBER, 'i');
/** True when the connector in front of a list number is explicit, so only a measure can refuse it. */
const EXPLICIT_JOIN = /(?:\band\b|&|\bplus\b|\balso\b|\bwith\b|\bthen\b|\+|as well as|along with|together with|in addition to)/i;

/** The rest of a lot list after its first number, and where the list ends. */
function listRest(text: string, from: number): { lots: FoundLot[]; end: number } {
  const lots: FoundLot[] = [];
  let at = from;
  // A range, "3-4" or "3 through 5", names every lot between its ends.
  const first = Number(text.slice(0, from).match(/(\d+)\s*$/)?.[1] ?? NaN);
  const range = text.slice(from).match(RANGE_NEXT);
  if (range && Number.isSafeInteger(first) && Number.isSafeInteger(Number(range[1]))) {
    const end = from + range[0].length;
    const last = Number(range[1]);
    if (!countedAfter(text.slice(end), true) && last > first && last - first <= 30) {
      for (let n = first + 1; n <= last; n += 1) lots.push({ lot: n, at: end - range[1].length });
      at = end;
    }
  }
  for (;;) {
    const m = text.slice(at).match(LIST_NEXT);
    if (!m) break;
    const end = at + m[0].length;
    if (countedAfter(text.slice(end), EXPLICIT_JOIN.test(m[0].replace(/\d+$/, '')))) break;
    lots.push({ lot: Number(m[1]), at: end - m[1].length });
    at = end;
  }
  return { lots, end: at };
}

const ACT_WORD = new RegExp(String.raw`\b(?:un ?claim(?:ed|ing)?|claim(?:ed|ing)?|sold|mine|dibs|next|back ?up|releasing|release[ds]?|never ?mind|nvm|cancel(?:led|ed|ing|ling)?|pass(?:ing)?|withdraw(?:ing)?|give|hand|i'?ll take|i will take|take it|want it|(?:don't|dont|do not|no longer)\s+want|wrong one|${CLAIM_VERB})\b`, 'gi');
const AT_ACT = new RegExp(String.raw`^\s*[:,!]?\s*(?:please\s+)?(?:(?:on|for)\s+)?(?:this\s+one\s+)?` + LOT_NUMBER, 'i');

/** The lot lists in one stretch of words. Bare lists count only when the stretch performs an act. */
function lotsIn(text: string, intent: Intent, maxLot?: number): number[] {
  const found: FoundLot[] = [];

  for (const m of text.matchAll(/\b(?:lots?|items?|number)\s*#?\s*(\d+)|#\s*(\d+)/gi)) {
    const digits = m[1] ?? m[2];
    const end = m.index + m[0].length;
    found.push({ lot: Number(digits), at: end - digits.length }, ...listRest(text, end).lots);
  }

  if (intent !== null) {
    if (isBareLotList(text)) {
      for (const m of text.matchAll(/\d+(?![\d\w%]|\.\d)/g)) found.push({ lot: Number(m[0]), at: m.index });
    } else {
      // A bare list standing after its act word: "claim 3 and 7", "pass on 3", "mine please 3".
      for (const m of text.matchAll(ACT_WORD)) {
        const rest = text.slice(m.index + m[0].length).match(AT_ACT);
        if (!rest) continue;
        const end = m.index + m[0].length + rest[0].length;
        if (countedAfter(text.slice(end), true)) continue;
        found.push({ lot: Number(rest[1]), at: end - rest[1].length }, ...listRest(text, end).lots);
      }
      // A bare list opening a clause, with its act word right after it: "3 and 4 mine".
      for (const m of text.matchAll(new RegExp(String.raw`(?:^|[.!?;:\n]\s*|,\s*)` + LOT_NUMBER, 'g'))) {
        const end = m.index + m[0].length;
        if (countedAfter(text.slice(end))) continue;
        const rest = listRest(text, end);
        if (!/^\s+(?:mine|sold|claim|next|dibs|please|backup|release|pass)\b/i.test(text.slice(rest.end))) continue;
        found.push({ lot: Number(m[1]), at: end - m[1].length }, ...rest.lots);
      }
      // A claim word the recognizer misread, like "so1d 3", still carries its bare lot.
      if (!found.length && misreadIntent(text)) {
        const m = text.match(new RegExp(String.raw`(?<![\w.])` + LOT_NUMBER));
        if (m && !countedAfter(text.slice(m.index! + m[0].length))) {
          found.push({ lot: Number(m[1]), at: m.index! + m[0].length - m[1].length }, ...listRest(text, m.index! + m[0].length).lots);
        }
      }
    }
  }

  const lots: number[] = [];
  for (const f of found.sort((a, b) => a.at - b.at)) {
    if (Number.isSafeInteger(f.lot) && f.lot >= 1 && (maxLot === undefined || f.lot <= maxLot) && !lots.includes(f.lot)) lots.push(f.lot);
  }
  return lots;
}

function questionLots(words: string, maxLot?: number): number[] {
  const parts = clausesOf(frameText(words));
  const lots = parts.flatMap((c, i) => {
    if (!isQuestion(c) && !(parts[i + 1] && isQuestion(parts[i + 1]) && objectSlot(c.text.trim())?.shape === '@')) return [];
    const explicit = lotsIn(c.text, null, maxLot);
    if (explicit.length) return explicit;
    return (objectSlot(c.text)?.lots ?? []).filter(n => Number.isSafeInteger(n) && n > 0 && (maxLot === undefined || n <= maxLot));
  });
  return [...new Set(lots)];
}

// Bind locally first. A subjectless follow-up can refer to a prior act. Explicit
// objects, even out-of-range ones, never borrow a different act's lots.
function bindActions(words: string, actions: Reading[], maxLot?: number, section = 0) {
  const local = actions.map(a => a.lots);
  let inherited: number[] = [];
  if (!local.some(l => l.length)) {
    const text = frameText(words);
    const background = clausesOf(text).filter(c => !isQuestion(c) && !unreal(c.text) && !otherSale(c.text));
    inherited = background.flatMap(c => lotsIn(c.text, null));
    if (!inherited.length) {
      const detached = background.map(detachedReference).filter(ref => ref.length);
      if (detached.length === 1) inherited = detached[0];
    }
    if (!inherited.length) inherited = questionLots(text);
    if (!inherited.length && section) inherited = [section];
  }
  return actions.map((action, i) => {
    if (local[i].length) inherited = local[i];
    const owned = action.unbound ? [] : inherited.length ? inherited : local.slice(i + 1).find(l => l.length) ?? [];
    const lots = owned.filter(n => Number.isSafeInteger(n) && n > 0 && (maxLot === undefined || n <= maxLot));
    return { ...action, lots };
  });
}

/** Lot numbers a buyer names in a comment. */
export function lotsNamed(body: string, maxLot?: number): number[] {
  const actions = readings(body);
  if (!actions.length) return [...new Set([...lotsIn(frameText(body), null, maxLot), ...questionLots(body, maxLot)])];
  return [...new Set(bindActions(body, actions, maxLot).flatMap(a => a.lots))];
}

/**
 * Facebook's copy puts the name of the person being replied to in front of the reply, so "Dee Bradshaw" over
 * "Phil Achleman sold please" is Dee saying "sold please". A name that is known comes off first. Failing
 * that, two or three capitalized words with no claim words in them, ahead of words that do claim, are a name.
 */
export function withoutReplyName(words: string, known: string[]): string {
  const lower = words.toLowerCase();
  if (unreal(lower)) return words;
  for (const n of known) {
    const k = n.trim().toLowerCase();
    if (k && lower.startsWith(`${k} `) && words.slice(k.length).trim()) return words.slice(k.length).trim();
  }
  const m = words.match(/^((?:[A-Z][A-Za-z'’.-]*\s+){1,2}[A-Z][A-Za-z'’.-]*)\s+(\S[\s\S]*)$/);
  if (!m) return words;
  const [, name, rest] = m;
  if (/\blot\b/i.test(name) || readings(name).length > 0 || readings(rest).length === 0) return words;
  return rest.trim();
}

export function trackClaims(text: string, options: ClaimOptions = {}): ClaimReport {
  return trackComments(parseThread(text, options.sellerName ?? ''), options);
}

/** The claim logic itself, for comments that are already split. Every way of bringing a thread in ends up here. */
export function trackComments(comments: ThreadComment[], options: ClaimOptions = {}): ClaimReport {
  const sellerKnown = comments.some((c) => c.fromSeller);
  const nested = comments.some((c) => c.parent !== null);
  const names = [...new Set(comments.map((c) => c.author))].sort((a, b) => b.length - a.length);

  const replyNames = options.sellerName ? [...names, options.sellerName] : names;

  const lotOfComment = new Map<number, number>();
  const labels = new Map<number, string>();
  const used = new Set<number>();
  // Numbers the sale already gave out stay theirs; unmatched lot comments count around them.
  const reserved = new Set(options.lots?.map((l) => l.number) ?? []);
  let auto = 0;

  // Which lot a seller comment opens: "Lot N", a sale lot named in it, or the next number
  // for a priced comment like "Hoya polyneura $15". Anything else is the seller chatting.
  const sellerLot = (c: ThreadComment): number | null => {
    const heading = lotHeading(c.body);
    if (heading !== null) return heading;
    if (!c.fromSeller || !PRICED.test(c.body) || c.body.length > 300) return null;
    const said = norm(c.body);
    const match = options.lots?.find((l) => norm(l.name) && said.includes(norm(l.name)) && !used.has(l.number));
    if (match) return match.number;
    do auto += 1;
    while (used.has(auto) || reserved.has(auto));
    return auto;
  };

  // One event per act per lot, settled in arrival order below. The place an event was read in
  // only separates events from the very same comment, which the arrival rule rightly calls one moment.
  const events: { claim: Claim; act: Act; recipient?: string; correctPrevious?: boolean; read: number }[] = [];
  const unplaced: ThreadComment[] = [];
  const others = new Map<number, ThreadComment[]>();
  let section = 0;

  for (const c of comments) {
    const isTop = c.parent === null;
    if (isTop && (c.fromSeller || !sellerKnown)) {
      const lot = sellerLot(c);
      if (lot !== null) {
        used.add(lot);
        lotOfComment.set(c.index, lot);
        labels.set(lot, c.body.split('\n')[0]);
        section = lot;
        continue;
      }
    }

    // Where this comment sits. With nesting in the paste we know; without it, a comment
    // after a lot's comment is read as sitting under that lot.
    const here = c.parent !== null ? lotOfComment.get(c.parent) ?? 0 : nested ? 0 : section;

    const body = spoken(c.body, names);
    const words = transferRecipient(body) ? body : withoutReplyName(body, replyNames);
    const actions = c.fromSeller ? [] : readings(words, here > 0, () => unplaced.push(c));
    const maxLot = options.maxLot ?? (used.size ? Math.max(...used) : undefined);
    const questions = c.fromSeller ? [] : questionLots(words, maxLot);
    const filed = actions.length || c.fromSeller ? questions : lotsNamed(words, maxLot);
    if (!actions.length && !filed.length && here > 0) filed.push(here);
    for (const lot of filed) others.set(lot, [...(others.get(lot) ?? []), c]);
    if (!actions.length) continue;

    const lastAct = new Map<number, Act>();
    for (const { intent, lots, recipient, correctPrevious } of bindActions(words, actions, maxLot, here)) {
      if (!lots.length && !unplaced.includes(c)) unplaced.push(c);
      for (const lot of lots) {
        // Repeated explanations of one withdrawal must not create an unmatched release.
        if (!recipient && lastAct.get(lot) === intent) continue;
        lastAct.set(lot, intent);
        const claim: Claim = {
          commentIndex: c.index,
          author: c.author,
          lot,
          kind: intent === 'backup' ? 'backup' : 'claim',
          timeHint: c.timeHint,
          section: here,
          text: words,
        };
        events.push({ claim, act: intent, recipient, correctPrevious: correctPrevious && lot === lots[0], read: events.length });
      }
    }
  }

  const byLot = new Map<number, LotClaims>();
  const entry = (lot: number) => {
    let e = byLot.get(lot);
    if (!e) {
      e = { lot, label: labels.get(lot) ?? null, queue: [], released: [], others: others.get(lot) ?? [] };
      byLot.set(lot, e);
    }
    return e;
  };
  for (const lot of used) entry(lot);
  for (const lot of others.keys()) entry(lot);

  // A single chronological pass makes the speaker's holdings at correction
  // time available across lots, including transfers and scrambled pastes.
  const byIndex = new Map(comments.map(c => [c.index, c]));
  const liveByLot = new Map<number, Map<string, Claim>>();
  for (const event of events.sort((a, b) => arrivedBefore(a.claim, b.claim) || a.read - b.read)) {
    const lot = event.claim.lot;
    const e = entry(lot);
    const live = liveByLot.get(lot) ?? new Map<string, Claim>();
    liveByLot.set(lot, live);
    const key = norm(event.claim.author);
    if (event.correctPrevious) {
      const candidates = [...liveByLot.values()].flatMap(queue => {
        const prior = queue.get(key);
        return prior?.kind === 'claim' && prior.commentIndex !== event.claim.commentIndex ? [prior] : [];
      });
      if (candidates.length === 1 && candidates[0].lot !== lot) {
        const old = candidates[0];
        liveByLot.get(old.lot)!.delete(key);
        entry(old.lot).released.push(old);
      } else if (candidates.length > 1) {
        const c = byIndex.get(event.claim.commentIndex);
        if (c && !unplaced.includes(c)) unplaced.push(c);
      }
    }
    const held = live.get(key);
    if (event.act === 'release') {
      if (held) {
        live.delete(key);
        e.released.push(held);
        // A transfer assigns the existing place. It cannot create a place for a non-holder.
        if (event.recipient) {
          const target = norm(event.recipient);
          const existing = live.get(target);
          if (!existing || (existing.kind === 'backup' && held.kind === 'claim') ||
              (existing.kind === held.kind && arrivedBefore(held, existing) < 0)) {
            live.set(target, { ...held, author: event.recipient, text: event.claim.text });
          }
        }
      } else {
        const c = byIndex.get(event.claim.commentIndex);
        if (c && !unplaced.includes(c)) unplaced.push(c);
      }
    } else if (!held || (held.kind === 'backup' && event.act === 'claim')) {
      live.set(key, event.claim);
    }
  }
  for (const [lot, live] of liveByLot) {
    entry(lot).queue = [...live.values()];
  }
  unplaced.sort((a, b) => a.index - b.index);

  for (const e of byLot.values()) {
    // A claim beats any "next" behind it. Each group runs in the order its claims arrived.
    const primary = e.queue.filter((q) => q.kind === 'claim').sort(arrivedBefore);
    e.queue = [...primary, ...e.queue.filter((q) => q.kind === 'backup').sort(arrivedBefore)];
  }

  const lots = [...byLot.values()].sort((a, b) => a.lot - b.lot);
  return { comments, lots, unplaced };
}
