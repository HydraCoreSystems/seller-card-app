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
  return Number(m[1] ?? m[2] ?? m[3]);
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
 * "Sold, if you have at least insulation! Maybe a heat pack?" The last genuine act in a comment is its act,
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
  const t = opening(clause.text);
  if (/^(?:do not|don't|dont|have to|had to)\b/.test(t)) return false;
  return (
    /^(?:is|are|was|were|does|did|has|have|had|who|when|where|why)\b/.test(t) ||
    /^(?:can|could|would|will|do)\s+(?:i|you|we|it|this|that|he|she|they|there|someone|anyone|anybody)\b/.test(t) ||
    /^(?:what|how)\s+(?:is|are|was|were|do|does|did|can|could|would|much|many|about|long)\b/.test(t) ||
    /^any\s+(?:more|chance|left|of)\b/.test(t)
  );
}

/**
 * True when any clause of a comment asks a question, by the same clause logic that keeps a
 * question from claiming. The claims screen uses it to set questions waiting for an answer
 * apart from other talk; a comment that claimed as well is in the queue, never in that talk.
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

/**
 * What may ride behind a bound act: a courtesy, or a reason for letting go. "Drop it thanks", "drop it for
 * now", "cancel my order because my hours got cut". A place or a time ("drop it Friday", "on the porch") is
 * never in this list, so it stays talk about the thing.
 */
const COURTESY_TAIL = /^\s*(?:(?:please|sorry|thanks|thank you|today|now|for now|after all|this time|anyway)\s*)*$/;
const REASON_TAIL = /^\s*(?:(?:please|sorry|thanks|thank you)\s+)?(?:because|due to|since|to save|to be fair|to avoid|to cut|to keep|to stay|to pay)\b/;
/** Words a tail can open with when it is talk about the thing and not a reason for letting go. */
const TALK_OPEN =
  /^\s*(?:(?:please|sorry|thanks|thank you)\s+)*(?:(?:on|at|by|from|with|in|into|onto|off|out|up|down|over|around|along|near|inside|outside|under|behind|beside|through|across|towards?)\b|to\s+(?:the|a|an|my|your|his|her|their|our|me|us|him|them|someone|somebody)\b|for\s+(?:\d|this|that|these|those|pick ?up|delivery|shipping|mailing|the|a|an|my|your|her|his|our|them|him|us|someone)\b|(?:before|after|while|when|until|once|if|unless|and|then|plus|also|but|or)\b|so\s+(?!i\b|much\b|very\b|sorry\b)|as\s+(?:soon|i|you|we|she|he|they|a|an|well|long|much)\b|(?:carefully|gently|quietly|slowly|quickly|neatly|properly|safely|first|later|again|too|instead|tomorrow|tonight|here|there|back)\b)/i;
/** A day, a date or a clock time anywhere in the tail makes it talk about when the thing moves. */
const TALK_TIME =
  /\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\b|\b(?:tomorrow|tonight|noon|midnight|weekend|morning|afternoon|evening|january|february|march|april|may|june|july|august|september|october|november|december)\b|\b\d{1,2}(?::\d{2})?\s*(?:am|pm|o'?clock)\b/i;
/**
 * The act is already bound by its verb and its object, so it stands unless the words after it are talk about
 * the thing: a day, a place, a delivery, another object, packing. Courtesies and reasons are never listed:
 * "thanks so much", "right now", "to cover rent" and "as money is tight" all leave the release standing.
 */
/** Courtesy phrases that open with a word a talk tail also opens with ("and", "with", "for the"). */
const COURTESY_PHRASE =
  /\b(?:and\s+)?(?:thank you|thanks)(?:\s+so\s+much)?\b|\bwith\s+(?:regret|a\s+heavy\s+heart|apologies|my\s+apologies|sadness)\b|\b(?:sorry\s+)?for\s+the\s+(?:trouble|inconvenience|confusion|mix ?up|hassle|delay)\b/gi;
const letGoTail = (raw: string) => {
  const tail = raw.replace(COURTESY_PHRASE, ' ');
  return !TALK_OPEN.test(tail) && !TALK_TIME.test(tail) && !/^\s*to\s+\w+\s*$/.test(tail);
};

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
    const rest = after(text, m);
    const head = before(text, m);
    if (NEXT_THING.test(rest)) return false;
    // "claim the next lot" names the lot after this one. "next lot 3" asks to be next on lot 3.
    if (/\bthe\s+$/.test(head) && /^\s+(?:lot|item|plant|one)\b(?!\s*#?\s*\d)/.test(rest)) return false;
    if (/\b(?:pay|paid|ship|shipping|see|talk|send)\s+(?:you\s+|it\s+)?$/.test(head) && !rest.trim()) return false;
    // Opening the clause, "next" asks to be next only when what follows is bare, a courtesy, a place in line,
    // a lot, a claim word or a condition. Any other noun ("next paycheck", "next invoice") is talk.
    if (!opening(head)) {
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
  /\bto\s+(?:save|be|pay|keep|stay|make|avoid|cut|fix|feed|buy|cover|afford|stick|remain|leave|go|get|have|do|let|help|reduce|limit|watch|protect|focus|wait|try|budget|spend|use|put|take|hold|free|clear|meet|catch|finish|start|stop|skip|sit|stand|look|see|think|figure|sort|deal|handle|manage|prioritise|prioritize|not|never|just|really|actually)\b/;
/** The queue named as the receiver, which is a release however it is said. */
const QUEUE_TO = /\bto\s+(?:the\s+)?(?:next|someone|somebody|anyone|anybody|whoever|another|other|first)\b/;
/** The lot, the claim or the place in line named outright. */
const NAMES_THE_LOT = /\b(?:lots?\s*#?\s*\d|#\s*\d|claim|spot|place in line|turn|dibs)\b/;

const stronger = (a: LetGo, b: LetGo): LetGo => (a === 'release' || b === 'release' ? 'release' : (a ?? b));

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
    const said =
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
  for (const m of text.matchAll(/\b(?:give|giving|gave|hand|handing|transfer(?:ring)?|surrender(?:ing)?|relinquish(?:ing)?)\b/g)) {
    if (negatedAt(text, m.index)) continue;
    const rest = after(text, m);
    if (/^\s+(?:me|us|you|thanks|thank|a\s+(?:minute|moment|second|sec|bit|shout|look))\b/.test(rest)) continue;
    if (/\bto\s+(?:me|us)\b/.test(rest)) continue;
    if (!/^\s+(?:up|over|on|lot|#|\d|it|this|that|the|a|an|my|your|our|back)\b/.test(rest)) continue;
    if (NAMES_THE_LOT.test(rest) || QUEUE_TO.test(rest) || /^\s+(?:up|back)\b/.test(rest)) {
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
function boundTakeBack(text: string, m: RegExpExecArray): boolean {
  const head = before(text, m);
  const rest = after(text, m);
  if (/\b(?:a|an|the|new|press|latest|official|first|next)\s+$/.test(head) && /^release/.test(m[0])) return false;
  if (/\b(?:is|was|are|were|been|got|gets|be)\s+$/.test(head)) {
    return /\b(?:lots?\s*#?\s*\d|#\s*\d|claim|spot|dibs)(?:\s+\w+){0,3}\s*$/.test(head);
  }
  if (/^\s*(?:please|sorry|thanks|thank you|today|now|for now|this time|after all)?\s*$/.test(rest)) return true;
  if (/^\s+(?:please|sorry)\s+(?:lot|#|\d|this|it)\b/.test(rest)) return true;
  if (/^\s+(?:because|due to|for now|today|this time)\b/.test(rest)) return true;
  if (/^withdr/.test(m[0]) ? /^\s+to\s+(?:save|be|avoid|cut|keep|stay|stick|watch|make room)\b/.test(rest) : /^\s+to\b/.test(rest)) return true;
  // A bare number after withdraw is money ("withdraw 20 dollars"), never a lot; the lot is named outright.
  if (/^\s+(?:lots?\s*#?\s*\d|#\s*\d|claim|spot|dibs|bid|it)\b/.test(rest)) return true;
  if (!/^withdr/.test(m[0]) && /^\s+\d(?!\d*\s*(?:dollars?|bucks|%))/.test(rest)) return true;
  if (/^\s+(?:this|that)(?:\s+one)?(?:\s+(?:please|sorry|today|for now|to|because|due|on|lot|#)\b.*)?\s*$/.test(rest)) return true;
  if (/^\s+(?:my|our|your|the)\s+(?:claim|spot|dibs|bid|lot|one|item)\b/.test(rest)) return true;
  // An order or a purchase is the lot's only when the lot or the sale is named, or nothing else follows:
  // "cancel my order with the other shop" is another shop's order.
  const thing = rest.match(/^\s+(?:my|our|your|the)\s+(?:order|purchase)\b(.*)$/);
  if (thing) {
    // Bare at the end of the clause, or bound to the lot, the sale or the item named in full. A bare digit,
    // "this" or "that" is not enough: "cancel my order on that other site" is some other order.
    // The lot named in full binds the act, so any tail keeps it. The sale or the item named in full takes a
    // courtesy or a reason after it. Bare takes the same.
    return (
      letGoTail(thing[1]) ||
      /^\s+(?:for|on|of|in)\s+(?:lots?\s*#?\s*\d+|#\s*\d+)\b/.test(thing[1]) ||
      (() => {
        const named = thing[1].match(/^\s+(?:for|on|of|in)\s+the\s+(?:lot|sale|item)\b(.*)$/);
        return named !== null && letGoTail(named[1]);
      })()
    );
  }
  if (/^\s+(?:on|for|from|off)\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|the\s+(?:lot|item|one)|my\s+(?:claim|spot))\b/.test(rest)) return true;
  return /^\s+me(?:\s+(?:from|off|out)\b.*)?\s*$/.test(rest);
}

function letsGo(text: string): boolean {
  return (
    lands(text, /\b(?:withdraw(?:ing|n|s)?|withdrew)\b/g, (m) => boundTakeBack(text, m)) ||
    // "I am out on lot 3" and a bare "I am out" let go. Out of town, out shopping, out with friends do not.
    lands(text, /\b(?:i am|i'm|im|count me|i will be|i'll be)\s+out\b/g, (m) => {
      const rest = after(text, m);
      return (
        /^\s*(?:please|sorry|thanks|thank you|today|now|for now|this time)?\s*$/.test(rest) ||
        /^\s+(?:on|for|of)\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|the\s+(?:lot|item|one))\b/.test(rest) ||
        /^\s+(?:because|due to|to save)\b/.test(rest)
      );
    }) ||
    lands(text, /\blet\b/g, (m) => {
      const rest = after(text, m);
      if (/^\s+(?:me|us)\b/.test(rest)) return false;
      if (/^\s+(?:it|this|that|the\s+\w+|lot\s*#?\s*\d|#\s*\d|my\s+(?:claim|spot))\s+go\b/.test(rest)) return true;
      return (
        /^\s+(?:the\s+)?(?:next|someone|somebody|anyone|anybody|whoever|another|other)(?:\s+(?:person|buyer|bidder|one|else|in line))?\s+have\s+(?:it|this|that|lot|#|\d|the|my)\b/.test(rest) ||
        /^\s+\w+\s+have\s+(?:it|this|that|lot|#|\d|my\s+(?:claim|spot))\b/.test(rest)
      );
    }) ||
    // Backing out of the lot lets go. Backing out of a driveway or a parking spot does not.
    lands(text, /\bback(?:ing|s|ed)?\s+out\b/g, (m) => {
      const rest = after(text, m);
      return (
        /^\s*(?:please|sorry|today|now|for now|this time)?\s*$/.test(rest) ||
        /^\s+(?:of|on|for)\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|the\s+(?:lot|item|one|sale)|my\s+(?:claim|spot))\b/.test(rest) ||
        /^\s+(?:because|due to|to save|to be fair)\b/.test(rest)
      );
    }) ||
    lands(text, /\b(?:drop|dropping|remove|removing|take back|taking back|retract(?:ing)?)\b/g, (m) => {
      const rest = after(text, m);
      // With a pronoun for the object, it lets go only bare at the end of the clause (please or sorry allowed),
      // or with the lot, the claim or the spot named. Any other words after it are thing talk:
      // "drop it Friday", "drop it off", "remove it carefully from the shelf".
      const pronoun = rest.match(/^\s+(?:it|this|that|them|this one)\b(.*)$/);
      if (pronoun) {
        return (
          letGoTail(pronoun[1]) ||
          /^\s+(?:please\s+)?(?:from|on|for|off)\s+(?:lots?\s*#?\s*\d+|#\s*\d+|the\s+(?:lot|line|queue)|my\s+(?:claim|spot))\b/.test(pronoun[1])
        );
      }
      return /^\s+(?:(?:my|the|this|that)?\s*(?:claim|spot|lot|#|\d)|me\s+(?:from|off)\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|the\s+(?:lot|line|queue|list for)))\b/.test(rest);
    }
    ) ||
    /\b(?:changed my mind|scratch that)\b/.test(text) ||
    lands(text, /\btake me off\b/g, (m) =>
      /^\s*(?:please|sorry)?\s*$/.test(after(text, m)) ||
      /^\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|this|it|that|the\s+(?:lot|line|queue))\b/.test(after(text, m)),
    )
  );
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
  const m = text.match(/\b(?:back ?up|next)\s+(?:if|when|in case|unless|should)\b/);
  return m ? { at: m.index!, condition: text.slice(m.index! + m[0].length) } : null;
}
/**
 * What may follow a queue word, whether it is "backup" or a placed "second". One set for both, so the two can
 * never drift apart: a lot, a place in line, a person to queue behind, or a noun naming the place itself
 * (spot, buyer, claim, dibs) with nothing but a courtesy after it.
 */
function followsQueueWord(rest: string): boolean {
  if (/^\s*(?:(?:please|thanks|thank you|sorry)\s*)*$/.test(rest)) return true;
  if (/^\s+(?:(?:please|thanks|thank you)\s+)?(?:in\s+(?:line|queue|the\s+(?:line|queue))|behind\b|after\b|lot\s*#?\s*\d|#\s*\d|\d|(?:for|on)\s+(?:lot|#|\d|this|it|that|the\s+(?:lot|item|one)))/.test(rest)) return true;
  return /^\s+(?:(?:please|thanks|thank you)\s+)?(?:here|today|just|only|too|buyer|bidder|spot|position|place|claim|claimed|sold|mine|dibs)(?:\s+(?:here|today|too|please|thanks|thank you|buyer|bidder|spot|position|place|claim|claimed|dibs|mine|sold))*(?:\s*$|\s+(?:for\s+|on\s+)?(?:lot\s*#?\s*\d|#\s*\d))/.test(rest);
}
function asksBackup(text: string): boolean {
  // "Second please" and "put me second for lot 3" queue behind the winner. A second bowl does not.
  const second = lands(text, /\bsecond\b/g, (m) => {
    const rest = after(text, m);
    // A place in line is asked for structurally: "second" opens its clause (filler allowed), or a person is put
    // there, "put me second", "I am second". Any determiner, number or describing word in front of it in the
    // same phrase makes it a second of time: "one more second", "a quick second", "one little second".
    if (!/^\s*(?:(?:ok|okay|so|and|then|sorry|please|yes|yep|hi|hello|also|actually)\s+)*(?:(?:put|count|list|add|make)\s+me(?:\s+(?:down|in|as|at))?\s+|(?:i(?:'m|\s*am|'ll\s+be|\s+will\s+be)|me)\s+(?:the\s+)?(?:in\s+)?|(?:i\s+)?(?:want|need|would\s+like|i'd\s+like|will\s+take|'ll\s+take|take)\s+(?:to\s+be\s+)?(?:the\s+)?)?$/.test(before(text, m))) return false;
    return followsQueueWord(rest);
  });
  if (second) return true;
  return lands(text, /\bback ?up\b/g, (m) => {
    const rest = after(text, m);
    if (/^\s*(?:please|sorry|thanks|thank you)?\s*$/.test(rest)) return true;
    if (/^\s+(?:in case|if|when|should|unless)\b/.test(rest)) return LOT_COMES_FREE.test(rest) || !PAYMENT_TALK.test(rest);
    if (/^\s+(?:on|for)\s+(?:lot|#|\d|this|it|that|the\s+(?:lot|item|one))\b/.test(rest)) return true;
    return followsQueueWord(rest);
  });
}

/** Every act one clause performs, with the words that only look like acts already set aside. */
interface ClauseActs {
  acts: Set<Act>;
  /** The only release in the clause was handing a thing onward, which a claim beside it overrules. */
  handoffOnly: boolean;
}

function actsOf(text: string): ClauseActs {
  const acts = new Set<Act>();

  const releases =
    lands(text, /\bwrong one\b/g) ||
    lands(text, /\b(?:un ?claim(?:ed|ing)?|releasing|release[ds]?|cancel(?:led|ed|ing|ling|s)?)\b/g, (m) =>
      boundTakeBack(text, m),
    ) ||
    // Bare or bound to the lot. "Never mind my question" and "never mind the shipping" take nothing back.
    lands(text, /\b(?:never ?mind|nvm)\b/g, (m) => {
      const rest = after(text, m);
      return (
        /^\s*(?:please|sorry|thanks|thank you|today|for now)?\s*$/.test(rest) ||
        /^\s+(?:lots?\s*#?\s*\d|#\s*\d|\d|it|this|that|my\s+(?:claim|spot)|on\s+(?:lot|#|\d|this))\b/.test(rest)
      );
    }) ||
    // "Do not want this one" takes a claim back. "Do not want to miss it" is a buyer hurrying to claim.
    /\b(?:don't|dont|do not|no longer)\s+want\s+(?:it|this|that|them|these|those|any|the\s+(?:lot|item|plant|one)|lot|#|\d|anymore)\b/.test(text) ||
    /\b(?:don't|dont|do not)\s+want\s*$/.test(text.trim()) ||
    letsGo(text);
  const letGo = stronger(passes(text), handsAway(text));

  if (asksBackup(text) || asksNext(text)) acts.add('backup');

  const claims =
    lands(text, /\bclaim(?:ed|ing)?\b/g, (m) => {
      if (reported(text, m) || /^\s+(?:rules|word|process|order|form|check)\b/.test(after(text, m))) return false;
      // "I claimed it by mistake" explains a take back; the claiming is over.
      return !(m[0] === 'claimed' && /\b(?:yesterday|earlier|before|by mistake|accidentally|wrong)\b/.test(text));
    }) ||
    lands(text, /\bsold\b/g, (m) => {
      if (reported(text, m) || /^\s+(?:out|yesterday|already)\b/.test(after(text, m))) return false;
      if (/^\s+to\s+(?!me\b)/.test(after(text, m))) return false;
      // "Lot 3 is sold" and "I sold mine" report a sale. A buyer claiming says "sold" on its own.
      return !/\b(?:is|was|are|were|been|already|got|gets|it|that|this|i|we|you|he|she|they)\s+$/.test(before(text, m));
    }) ||
    lands(text, /\bmine\b/g, (m) => !/^\s+(?:is|was|has|arrived|came|looks|died)\b/.test(after(text, m))) ||
    lands(text, /\bdibs\b/g) ||
    lands(text, /\b(?:i'?ll take|i will take|take it|want it)\b/g, (m) => !/\b(?:you|they|he|she)\s+$/.test(before(text, m)));
  if (claims) acts.add('claim');

  // A thing handed onward in the very clause that claims it is the plan for the thing, not a take back.
  const handoffOnly = !releases && letGo === 'handoff' && !claims && !acts.has('backup');
  if (releases || letGo === 'release' || handoffOnly) acts.add('release');
  return { acts, handoffOnly };
}

/** What one clause does, or nothing when it asks a question or only talks. */
function clauseIntent(clause: Clause): { intent: Intent; handoffOnly: boolean; queueTalk: boolean } {
  if (isQuestion(clause)) return { intent: null, handoffOnly: false, queueTalk: false };
  let text = clause.text.trim();
  // A condition of its own performs nothing, apart from an act said after it with no comma:
  // "if shipping is free claim lot 3". Another buyer cancelling inside it is never this buyer's release.
  if (/^(?:if|unless)\b/.test(opening(text))) {
    const { acts } = actsOf(text);
    return { intent: acts.has('backup') ? 'backup' : acts.has('claim') ? 'claim' : null, handoffOnly: false, queueTalk: false };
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
  const { acts, handoffOnly } = actsOf(text);
  const intent = acts.has('release') ? 'release' : acts.has('backup') ? 'backup' : acts.has('claim') ? 'claim' : null;
  return { intent, handoffOnly: handoffOnly && intent === 'release', queueTalk: weakQueue && intent === 'backup' };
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
    if (bare.length < 4) continue;
    const hit = FOLDED_INTENT[ocrFold(bare)];
    if (hit) return hit;
  }
  return null;
}

function intentOf(words: string): Intent {
  if (/^c$/i.test(words.trim()) || isBareLotList(words)) return 'claim';
  const clauses = clausesOf(words);
  const read = clauses
    .map((clause) => ({ clause, ...clauseIntent(clause) }))
    .filter((s): s is { clause: Clause; intent: Act; handoffOnly: boolean; queueTalk: boolean } => s.intent !== null);
  // "Claim lot 3, I will pass the box on" claims the box and says where it is going. Handing a thing
  // onward only releases when nothing else in the comment claims or queues for it.
  const kept = read.some((s) => s.intent !== 'release') ? read.filter((s) => !s.handoffOnly) : read;
  const said = kept.some((s) => s.intent === 'claim') ? kept.filter((s) => !s.queueTalk) : kept;
  if (!said.length) return misreadIntent(clauses.filter((c) => !isQuestion(c)).map((c) => c.text).join(' '));
  let act = said[0];
  for (const next of said.slice(1)) {
    // "Next, sold lot 3" is one backup said in two short breaths, the same as "next sold". A buyer who
    // changes their mind says so: "next, actually claim lot 3" claims.
    const terse = (s: typeof act) => s.clause.text.trim().split(/\s+/).length <= 5;
    const reversal = /\b(?:actually|wait|instead|scratch|changed my mind)\b/.test(next.clause.text);
    if (act.intent === 'backup' && next.intent === 'claim' && terse(act) && terse(next) && !reversal) continue;
    act = next;
  }
  return act.intent;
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
  /^(?:\s*(?:%|")|\s+(?:hours?|hrs?|minutes?|mins?|seconds?|secs?|days?|weeks?|months?|years?|inch(?:es)?|cm|mm|leaves|leaf|dollars?|bucks|percent|am|pm|stars?|plants?|items?|pots?|cuttings?|seeds?)\b)/i;
const LOT_NUMBER = String.raw`(\d{1,3})(?![\d\w%]|\.\d)`;
const LIST_NEXT = new RegExp(
  String.raw`^\s*(?:,\s*(?:and\s+|&\s*)?|and\s+|&\s*|\+\s*|\s+)(?:(?:lots?|items?|number)\s*#?\s*|#\s*)?` + LOT_NUMBER,
  'i',
);

/** The rest of a lot list after its first number, and where the list ends. */
function listRest(text: string, from: number): { lots: FoundLot[]; end: number } {
  const lots: FoundLot[] = [];
  let at = from;
  for (;;) {
    const m = text.slice(at).match(LIST_NEXT);
    if (!m) break;
    const end = at + m[0].length;
    if (UNIT_AFTER.test(text.slice(end))) break;
    lots.push({ lot: Number(m[1]), at: end - m[1].length });
    at = end;
  }
  return { lots, end: at };
}

const ACT_WORD =
  /\b(?:un ?claim(?:ed|ing)?|claim(?:ed|ing)?|sold|mine|dibs|next|back ?up|releasing|release[ds]?|never ?mind|nvm|cancel(?:led|ed|ing|ling)?|pass(?:ing)?|withdraw(?:ing)?|give|hand|i'?ll take|i will take|take it|want it|(?:don't|dont|do not|no longer)\s+want|wrong one)\b/gi;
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
      for (const m of text.matchAll(/\d{1,3}(?![\d\w%]|\.\d)/g)) found.push({ lot: Number(m[0]), at: m.index });
    } else {
      // A bare list standing after its act word: "claim 3 and 7", "pass on 3", "mine please 3".
      for (const m of text.matchAll(ACT_WORD)) {
        const rest = text.slice(m.index + m[0].length).match(AT_ACT);
        if (!rest) continue;
        const end = m.index + m[0].length + rest[0].length;
        if (UNIT_AFTER.test(text.slice(end))) continue;
        found.push({ lot: Number(rest[1]), at: end - rest[1].length }, ...listRest(text, end).lots);
      }
      // A bare list opening a clause, with its act word right after it: "3 and 4 mine".
      for (const m of text.matchAll(new RegExp(String.raw`(?:^|[.!?;:\n]\s*|,\s*)` + LOT_NUMBER, 'g'))) {
        const end = m.index + m[0].length;
        if (UNIT_AFTER.test(text.slice(end))) continue;
        const rest = listRest(text, end);
        if (!/^\s+(?:mine|sold|claim|next|dibs|please|backup|release|pass)\b/i.test(text.slice(rest.end))) continue;
        found.push({ lot: Number(m[1]), at: end - m[1].length }, ...rest.lots);
      }
      // A claim word the recognizer misread, like "so1d 3", still carries its bare lot.
      if (!found.length && misreadIntent(text)) {
        const m = text.match(new RegExp(String.raw`(?<![\w.])` + LOT_NUMBER));
        if (m && !UNIT_AFTER.test(text.slice(m.index! + m[0].length))) {
          found.push({ lot: Number(m[1]), at: m.index! + m[0].length - m[1].length }, ...listRest(text, m.index! + m[0].length).lots);
        }
      }
    }
  }

  const lots: number[] = [];
  for (const f of found.sort((a, b) => a.at - b.at)) {
    if (f.lot >= 1 && (maxLot === undefined || f.lot <= maxLot) && !lots.includes(f.lot)) lots.push(f.lot);
  }
  return lots;
}

/** Lot numbers a buyer names in a comment. */
export function lotsNamed(body: string, maxLot?: number): number[] {
  const text = body.replace(/’/g, "'").replace(/\$\s*\d+(?:\.\d+)?/g, (m) => ' '.repeat(m.length));
  const intent = intentOf(text);
  if (intent === null) return lotsIn(text, null, maxLot);
  // A lot only asked about is not claimed beside the lot that is: "Is lot 3 sold? Claim lot 4" is lot 4
  // alone. When the act names no lot of its own, the lot in the question is the one meant: "Is lot 3
  // sold? Claim" claims lot 3.
  let spoken = text;
  for (const clause of clausesOf(text)) {
    if (isQuestion(clause)) spoken = spoken.slice(0, clause.at) + ' '.repeat(clause.end - clause.at) + spoken.slice(clause.end);
  }
  const lots = lotsIn(spoken, intent, maxLot);
  return lots.length ? lots : lotsIn(text, intent, maxLot);
}

/**
 * Facebook's copy puts the name of the person being replied to in front of the reply, so "Dee Bradshaw" over
 * "Phil Achleman sold please" is Dee saying "sold please". A name that is known comes off first. Failing
 * that, two or three capitalized words with no claim words in them, ahead of words that do claim, are a name.
 */
export function withoutReplyName(words: string, known: string[]): string {
  const lower = words.toLowerCase();
  for (const n of known) {
    const k = n.trim().toLowerCase();
    if (k && lower.startsWith(`${k} `) && words.slice(k.length).trim()) return words.slice(k.length).trim();
  }
  const m = words.match(/^((?:[A-Z][A-Za-z'’.-]*\s+){1,2}[A-Z][A-Za-z'’.-]*)\s+(\S[\s\S]*)$/);
  if (!m) return words;
  const [, name, rest] = m;
  if (/\blot\b/i.test(name) || intentOf(name) !== null || intentOf(rest) === null) return words;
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

  // One event per act per lot, settled lot by lot in arrival order below. The place an event was read in
  // only separates events from the very same comment, which the arrival rule rightly calls one moment.
  const events: { claim: Claim; act: Act; read: number }[] = [];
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

    const words = withoutReplyName(spoken(c.body, names), replyNames);
    const intent = c.fromSeller ? null : intentOf(words);
    const maxLot = options.maxLot ?? (used.size ? Math.max(...used) : undefined);
    if (!intent) {
      // Talk and questions wait where the seller can read them. A buyer who names a lot is read under that
      // lot even standing in the open thread, so "Is lot 3 sold?" waits under lot 3 and claims nothing.
      const named = c.fromSeller ? [] : lotsNamed(words, maxLot);
      for (const lot of named.length ? named : here > 0 ? [here] : []) {
        others.set(lot, [...(others.get(lot) ?? []), c]);
      }
      continue;
    }

    let lots = lotsNamed(words, maxLot);
    if (lots.length === 0 && here > 0) lots = [here];
    if (lots.length === 0) {
      unplaced.push(c);
      continue;
    }
    for (const lot of lots) {
      const claim: Claim = {
        commentIndex: c.index,
        author: c.author,
        lot,
        kind: intent === 'backup' ? 'backup' : 'claim',
        timeHint: c.timeHint,
        section: here,
        text: words,
      };
      events.push({ claim, act: intent, read: events.length });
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

  /*
   * One event list per lot, in arrival order, then claim, backup, release and reclaim applied in that
   * order. The comparator and the no tie rule are the ones above, exactly: the first claim to arrive wins
   * because the clock says so, and nothing here is a judgment call. Settling time first is what lets a
   * duplicate keep its earliest arrival rather than its first paste position, a release timed after a
   * claim take it back even pasted before it, a reclaim after a release count from the reclaim, and a
   * backup who then claims count as a claim from the claim time. A claim already live is never demoted by
   * a later "next" from the same buyer, and a release with nothing live to take back is shown unplaced
   * instead of guessed at.
   */
  const byIndex = new Map(comments.map((c) => [c.index, c]));
  const lotsOfEvents = new Map<number, typeof events>();
  for (const event of events) {
    lotsOfEvents.set(event.claim.lot, [...(lotsOfEvents.get(event.claim.lot) ?? []), event]);
  }
  for (const [lot, lotEvents] of lotsOfEvents) {
    const e = entry(lot);
    const live = new Map<string, Claim>();
    for (const event of lotEvents.sort((a, b) => arrivedBefore(a.claim, b.claim) || a.read - b.read)) {
      const key = norm(event.claim.author);
      const held = live.get(key);
      if (event.act === 'release') {
        if (held) {
          live.delete(key);
          e.released.push(held);
        } else {
          const c = byIndex.get(event.claim.commentIndex);
          if (c && !unplaced.includes(c)) unplaced.push(c);
        }
      } else if (!held || (held.kind === 'backup' && event.act === 'claim')) {
        live.set(key, event.claim);
      }
    }
    e.queue = [...live.values()];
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
