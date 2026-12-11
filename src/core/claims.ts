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

import { buyerKey } from './buyers';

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

const norm = buyerKey;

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

/* ---------- what a comment does, clause by clause ---------- */

type Intent = 'claim' | 'backup' | 'release' | null;

/**
 * A comment is read one clause at a time, and only the clause that is the act decides what the comment does.
 * "Claim lot 3, I can pay next Friday" claims lot 3: "next" sits in a different clause and is not the act.
 */
interface Clause {
  text: string;
  /** Ended in a question mark. A question never claims, backs up or releases. */
  question: boolean;
}

const CLAUSE_SPLIT = /([,;!?](?=\s|$)|\.(?=\s|$)|\n)|\s+(?:but|so)\s+|\s+and\s+(?=(?:is|are|does|do|did|can|could|will|would|how|what|when|where|which|who|any)\b)/i;
const ASKS = /^(?:is|are|was|were|does|did|how|what|when|where|which|who|why|any(?:one|body)?)\b/i;

function clausesOf(text: string): Clause[] {
  const parts = text.split(CLAUSE_SPLIT);
  const out: Clause[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const t = (parts[i] ?? '').trim();
    if (t) out.push({ text: t, question: parts[i + 1] === '?' });
  }
  return out;
}

const CLAIM_WORD = /\b(?:claim(?:ed|ing)?|sold|mine|dibs|i(?:'|’)?ll take(?: it)?|i will take|take it|want it)\b|^c$/i;
const NEGATED = /(?:\bnot\b|n['’]t\b|\bnever\b|\bno\b)\s+(?:\w+\s+){0,2}?(?:claim\w*|sold|mine|dibs|take|want)\b/i;
/** A clause that tells what was written earlier ("Wrote sold on the wrong one") is not itself an act. */
const REPORTING = /^(?:i\s+)?(?:wrote|written|said|typed|put|posted|commented|meant|mistakenly|accidentally)\b/i;
const LEAD = /^(?:(?:well|ok|okay|oh|sorry|please|actually|hi|hey|yes|yep|hello)\b[\s,!.]*)*/i;
const SUBJECT = /^(?:(?:i|we)(?:['’](?:ll|m|d|ve))?\s+(?:(?:will|am|would|have|need|want|like|going|got)\s+(?:to\s+)?)*)?/i;
const NOT_TIME_OR_THING =
  '(?!\\s+(?:day|days|week|weeks|month|months|year|years|time|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|morning|evening|night|summer|winter|spring|fall|sale|round|auction|payday|paycheck|to\\b))';
const BACKUP_ACT = new RegExp(`^(?:be\\s+|put me\\s+|add me\\s+|me\\s+|on\\s+)?(?:the\\s+)?(?:please\\s+)?(?:next|backup|back up)\\b${NOT_TIME_OR_THING}`, 'i');
const RELEASE_VERB = /^(?:please\s+)?(?:un ?claim(?:ed|ing)?|release[ds]?|releasing|cancel(?:led|ling)?|never ?mind|nvm|pass(?:ing)?|wrong one)\b(.*)$/i;
const RELEASE_DONT_WANT = /^(?:(?:i|we)\s+)?do(?:n['’]?t| not)\s+want\s+(?:it|this(?:\s+one)?|that(?:\s+one)?|lot\s*#?\d+|#\d+)(?:\s+anymore)?(?:\W.*)?$/i;

/** What one clause does, when it is the act. Release and backup words count only as the act of the clause. */
function clauseIntent(text: string): Intent {
  const lead = text.replace(LEAD, '').trim();
  if (!lead) return null;
  if (REPORTING.test(lead)) return null;
  if (RELEASE_DONT_WANT.test(lead)) return 'release';
  const body = lead.replace(SUBJECT, '').trim();
  const rel = RELEASE_VERB.exec(body);
  if (rel) {
    const rest = rel[1].trim();
    if (rest.split(/\s+/).filter(Boolean).length <= 4 && !/\b(?:up|miss|not|out)\b/i.test(rest)) return 'release';
  }
  if (BACKUP_ACT.test(body)) return 'backup';
  if (NEGATED.test(lead)) return null;
  if (CLAIM_WORD.test(lead)) return 'claim';
  return misreadIntent(lead);
}

function isBareLotList(body: string): boolean {
  return /^[\s#\d,&+]*(?:and[\s#\d,&+]*)*$/i.test(body) && /\d/.test(body);
}

const LIST_TAIL = '(?:\\s*(?:,|&|\\+|/|\\band\\b)\\s*(?:lots?\\s*)?#?\\s*\\d{1,4}\\b)*';
const EXPLICIT_LOTS = new RegExp(`(?:\\blots?\\s*#?\\s*|#\\s*)(\\d{1,4})\\b${LIST_TAIL}`, 'gi');
const VERB_LED_LOTS = new RegExp(
  `\\b(?:claim(?:ed|ing)?|mine|dibs|sold|take|want|next|backup|back up)\\s+(?:on\\s+)?(?:lots?\\s*)?#?\\s*(\\d{1,4})\\b${LIST_TAIL}`,
  'gi',
);

function lotsIn(clause: string, ok: (n: number) => boolean, explicitOnly = false): number[] {
  const text = clause.replace(/\$\s*\d[\d,]*(?:\.\d+)?/g, ' ');
  const found: number[] = [];
  const take = (re: RegExp) => {
    for (const m of text.matchAll(re)) for (const d of m[0].matchAll(/\d+/g)) if (ok(Number(d[0])) && !found.includes(Number(d[0]))) found.push(Number(d[0]));
  };
  take(EXPLICIT_LOTS);
  if (found.length === 0 && !explicitOnly) take(VERB_LED_LOTS);
  if (found.length === 0 && !explicitOnly) {
    for (const m of text.matchAll(/(?<![\w.])(\d{1,3})(?![\w.%])/g)) {
      const n = Number(m[1]);
      if (ok(n) && !found.includes(n)) found.push(n);
    }
  }
  return found;
}

export interface CommentReading {
  intent: Intent;
  lots: number[];
}

/** What one buyer comment does and which lots it names. The first clause that is an act decides. */
export function readComment(words: string, maxLot?: number): CommentReading {
  const ok = (n: number) => n >= 1 && (maxLot === undefined || n <= maxLot);
  if (isBareLotList(words)) return { intent: 'claim', lots: lotsIn(words, ok) };
  const clauses = clausesOf(words);
  const at = clauses.findIndex((c) => !c.question && !ASKS.test(c.text) && clauseIntent(c.text) !== null);
  if (at < 0) return { intent: null, lots: lotsIn(words, ok, true) };
  let lots = lotsIn(clauses[at].text, ok);
  if (lots.length === 0) lots = lotsIn(clauses.filter((_, i) => i !== at).map((c) => c.text).join(', '), ok, true);
  return { intent: clauseIntent(clauses[at].text), lots };
}

/** Lot numbers a buyer names in a comment. */
export function lotsNamed(body: string, maxLot?: number): number[] {
  return readComment(body, maxLot).lots;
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
const PLAIN_INTENT_WORDS = new Set(['claim', 'claimed', 'sold', 'mine', 'dibs', 'next', 'backup']);

/** A short comment with one claim word the recognizer misread, like "so1d" or "dlbs". A correctly spelled word is not a misreading. */
function misreadIntent(words: string): Intent {
  const tokens = words.split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 5) return null;
  for (const t of tokens) {
    const bare = t.replace(/^[^\w$|!]+|[^\w$|!]+$/g, '');
    if (bare.length < 4 || PLAIN_INTENT_WORDS.has(bare.toLowerCase())) continue;
    const hit = FOLDED_INTENT[ocrFold(bare)];
    if (hit) return hit;
  }
  return null;
}

function intentOf(words: string): Intent {
  return readComment(words).intent;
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

  const claims: Claim[] = [];
  const releases: Claim[] = [];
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
    const maxLot = options.maxLot ?? (used.size ? Math.max(...used) : undefined);
    const reading = c.fromSeller ? { intent: null as Intent, lots: [] as number[] } : readComment(words, maxLot);
    const intent = reading.intent;
    if (!intent) {
      // Talk sits under the lot it names when it names exactly one, like "Is lot 3 sold?", else under the lot it follows.
      const under = reading.lots.length === 1 && used.has(reading.lots[0]) ? reading.lots[0] : here;
      if (under > 0) others.set(under, [...(others.get(under) ?? []), c]);
      continue;
    }

    let lots = reading.lots;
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
      (intent === 'release' ? releases : claims).push(claim);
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

  // Every claim, backup and release for a lot, in the order they arrived, then applied in that order. A claim
  // taken back and made again counts again, a backup who then claims counts as a claim from the claim time, and a
  // duplicate keeps the earliest arrival whatever its place in the paste.
  const lotNumbers = new Set([...claims, ...releases].map((x) => x.lot));
  for (const lot of lotNumbers) {
    const e = entry(lot);
    const events = [...claims.filter((x) => x.lot === lot), ...releases.filter((x) => x.lot === lot)].sort(arrivedBefore);
    const live = new Map<string, Claim>();
    for (const ev of events) {
      const key = norm(ev.author);
      const held = live.get(key);
      if (releases.includes(ev)) {
        if (held) {
          e.released.push(held);
          live.delete(key);
        } else {
          const c = comments[ev.commentIndex];
          if (!unplaced.includes(c)) unplaced.push(c);
        }
      } else if (!held || (held.kind === 'backup' && ev.kind === 'claim')) {
        live.set(key, ev);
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
