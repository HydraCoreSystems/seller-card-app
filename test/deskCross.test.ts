import { expect, it } from 'vitest';
import { trackClaims } from '../src/core/claims';

// Reconstruct log-only cross probes with the named buyers and chronological claims.
function queue(n:number, ...comments:string[]) {
  const [first,second]=n===7?['Ola Reed','Bram King']:['Marla Lee','Bo Hill'];
  const text=['Dee Lane','Author','Lot '+n+': Oak stool','2h','Like','Reply',
    ...comments.flatMap((body,i)=>[i===1?second:first,body,9-i+'m','Like','Reply'])].join('\n');
  return trackClaims(text,{sellerName:'Dee Lane'}).lots.find(l=>l.lot===n)!.queue.map(c=>c.author+' '+c.kind);
}
it('local order',()=>expect(queue(3,'claim lot 3','claim lot 3','cancel my order with a local grower, lot 3')).toEqual(['Marla Lee claim','Bo Hill claim']));
it.each(['can I join the line for lot 3','put me on standby for lot 3'])('%s',s=>expect(queue(3,s,'claim lot 3')).toEqual(['Bo Hill claim','Marla Lee backup']));
it.skipIf(!process.env.PROBE_SCOPE).each(['could I be backup for lot 3','may I join the queue for lot 3','could I get a backup spot for lot 3','may I be next for lot 3 please','would you put me behind Bo for lot 3'])('%s',s=>expect(queue(3,s,'claim lot 3')).toEqual(['Bo Hill claim','Marla Lee backup']));
const app='claim lot 3, cancel the order I placed on the marketplace app';
const garden='claim lot 3, cancel the order I put in with the garden centre';
it.each([app,garden,app,garden,'claim lot 3, cancel the order I made at the hardware store'])('%# %s',s=>expect(queue(3,s,'claim lot 3')).toEqual(['Marla Lee claim','Bo Hill claim']));
it.each(['claim lot 7, cancel the order I placed at the boot sale','claim lot 7, cancel the order I made with the barn co-op','claim lot 7, cancel the order I put in at the timber merchant'])('%s',s=>expect(queue(7,s,'claim lot 7')).toEqual(['Ola Reed claim','Bram King claim']));
it.each(['cancel the order I placed at the boot sale, lot 7','cancel the order I made with the barn co-op, lot 7'])('%s',s=>expect(queue(7,'claim lot 7','claim lot 7',s)).toEqual(['Ola Reed claim','Bram King claim']));
it.each(['leave off, the school fees are due, lot 7','leave off, ta very much, lot 7','leave off, the shop cut my hours, lot 7'])('%s',s=>expect(queue(7,'claim lot 7','claim lot 7',s)).toEqual(['Bram King claim']));
it('reversal',()=>expect(queue(7,'claim lot 7, on second thought, forget it','claim lot 7')).toEqual(['Bram King claim']));
it('reclaim (log supplies title only)',()=>expect(queue(7,'claim lot 7','claim lot 7','leave off, ta very much, lot 7','claim lot 7 again')).toEqual(['Bram King claim','Ola Reed claim']));
