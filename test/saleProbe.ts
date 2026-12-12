import { trackComments, type ThreadComment } from '../src/core/claims';

export type Post = [string, string, number];
export const ana = 'Ana Reed';
export const bea = 'Bea Hill';
export const claim = (lot: number, author = ana): Post => [author, 'Claim ' + lot, author === ana ? 0 : 30];

export function probe(posts: Post[], maxLot = 36, section = 0) {
  const seller = 'Jo West';
  const opening: Post = [seller, section ? 'Lot ' + section + ': oak chair' : 'Welcome everyone', -60];
  const comments: ThreadComment[] = [opening, ...posts].map(([author, body, seconds], index) => ({
    index, author, body, parent: section && index ? 0 : null, fromSeller: !index,
    timeHint: new Date(Date.UTC(2026, 11, 12, 10, 0, seconds)).toISOString(),
  }));
  const report = trackComments(comments, { sellerName: seller, maxLot });
  const queues = Object.fromEntries(report.lots.filter(l => l.queue.length).map(l =>
    [l.lot, l.queue.map(c => [c.author, c.kind === 'claim' ? 'C' : 'B'])]));
  return { ...report, queues };
}
