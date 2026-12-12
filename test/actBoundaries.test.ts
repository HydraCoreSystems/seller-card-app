import { expect, it } from 'vitest';
import { ana, bea, claim, probe } from './saleProbe';

it.each(['Give my lot 29 to Lane Wood?', 'Lane Wood can have my lot 29?', 'please transfer 29 to Lane Wood?'])('no transfer for %s', body => {
  const r = probe([claim(29), [ana, body, 20]]);
  expect(r.queues).toEqual({29:[[ana,'C']]});
});
it('a non-holder cannot assign a place', () => {
  const r = probe([claim(29, bea), [ana, 'transfer 29 to Lane Wood', 40]]);
  expect(r.queues).toEqual({29:[[bea,'C']]});
  expect(r.unplaced.map(c => c.author)).toEqual([ana]);
});
it('a transferred position retains the original clock across a scrambled paste', () => {
  const r = probe([[ana,'Transfer my lot 29 to Lane Wood',90],claim(29,bea),claim(29)]);
  const lot = r.lots.find(l=>l.lot===29)!;
  expect(lot.queue.map(c=>[c.author,c.timeHint])).toEqual([['Lane Wood',r.comments[3].timeHint],[bea,r.comments[2].timeHint]]);
  expect(lot.released.map(c=>c.author)).toEqual([ana]);
});
it('leaves out of range acts unplaced instead of donating them to a section', () => {
  const r = probe([[ana, 'claim 29, backup 80 and 81', 0]],36,30);
  expect(r.queues).toEqual({29:[[ana,'C']]});
  expect(r.unplaced.map(c=>c.author)).toEqual([ana]);
});
it('the alternate must still promote after a coordinated switch', () => {
  const r = probe([claim(29),claim(29,bea),[ana,'Release 29 / claim 12 and 18',60]]);
  expect(r.queues).toEqual({29:[[bea,'C']],12:[[ana,'C']],18:[[ana,'C']]});
});
it.each(['I wish I could claim 29, sold 31','nearly claimed 29, claim 31','I claimed one last sale, mine 31'])('present act survives %s', body => {
  expect(probe([[ana,body,40]]).queues).toEqual({31:[[ana,'C']]});
});
it.each(['claim 31, do not claim 29','claim 31, backup payment in 29 days','claim 31, backup 29 inches of fabric'])('no donation from %s', body => {
  expect(probe([[ana,body,40]]).queues).toEqual({31:[[ana,'C']]});
});
it.each(['claim $29','claim $ 29','claim 29 dollars','backup in 29 minutes','claim 29 cm frame'])('money and measures never supply an object in %s', body => {
  expect(probe([[ana,body,40]]).queues).toEqual({});
});
it.each(['Do not claim 29, mine 31','someone else claim 29, I want 31','she almost claimed 29, sold 31'])('only the speaker acts in %s', body => {
  expect(probe([[ana,body,40]]).queues).toEqual({31:[[ana,'C']]});
});
it('a bare question beside a claim does not act even without a question mark', () => {
  const r = probe([[ana,'claim 12, is 28 still available',40]]);
  expect(r.queues).toEqual({12:[[ana,'C']]});
  expect(r.lots.find(l=>l.lot===28)?.others.map(c=>c.author)).toEqual([ana]);
});
