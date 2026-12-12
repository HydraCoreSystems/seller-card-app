import { expect, it } from 'vitest';
import { probe, type Post } from './saleProbe';

// Single releases need a live holding to show whether the next buyer advances.
const rows: [string, Post[], Record<number, string[][]>, number?][] = [
  ["A S27", [["Maya Ortiz", "$35 for 198, sold", 0]], {"198": [["Maya Ortiz", "C"]]}],
  ["A S39", [["Maya Ortiz", "Please and thank you, lot 161", 0]], {"161": [["Maya Ortiz", "C"]]}],
  ["A S41", [["Maya Ortiz", "Ohhh yes, 134 is mine", 0]], {"134": [["Maya Ortiz", "C"]]}],
  ["A S48", [["Maya Ortiz", "I will have the 175 please", 0]], {"175": [["Maya Ortiz", "C"]]}],
  ["A S65", [["Maya Ortiz", "Reserve 193 for me please, sold", 0]], {"193": [["Maya Ortiz", "C"]]}],
  ["A S66", [["Maya Ortiz", "Hold 194 for me, sold", 0]], {"194": [["Maya Ortiz", "C"]]}],
  ["A S67", [["Maya Ortiz", "🌿 195 mine 🌿", 0]], {"195": [["Maya Ortiz", "C"]]}],
  ["A S74", [["Maya Ortiz", "Been hunting 206 for months, sold", 0]], {"206": [["Maya Ortiz", "C"]]}],
  ["A S75", [["Maya Ortiz", "207 is gorgeous, dibs", 0]], {"207": [["Maya Ortiz", "C"]]}],
  ["A S76", [["Maya Ortiz", "Oh 208, mine please", 0]], {"208": [["Maya Ortiz", "C"]]}],
  ["A S77", [["Maya Ortiz", "Not missing 209, mine", 0]], {"209": [["Maya Ortiz", "C"]]}],
  ["A S78", [["Maya Ortiz", "Cannot let 216 get away, claim it", 0]], {"216": [["Maya Ortiz", "C"]]}],
  ["A S79", [["Maya Ortiz", "I do not want to lose 217, sold", 0]], {"217": [["Maya Ortiz", "C"]]}],
  ["A S80", [["Maya Ortiz", "That 218 has my name on it, claim", 0]], {"218": [["Maya Ortiz", "C"]]}],
  ["A S83", [["Maya Ortiz", "I have been eyeing 222 all day, mine", 0]], {"222": [["Maya Ortiz", "C"]]}],
  ["A S120", [["Maya Ortiz", "Right behind whoever claimed 94", 0]], {"94": [["Maya Ortiz", "B"]]}],
  ["A S128", [["Maya Ortiz", "If 103 becomes available, I want it", 0]], {"103": [["Maya Ortiz", "B"]]}],
  ["A S156", [["Maya Ortiz", "Next sale I might claim 107", 0]], {}],
  ["A Q16", [["Maya Ortiz", "Claim 99", 0], ["Jon Bell", "Claim 99", 30], ["Maya Ortiz", "Sorry, I need to let 99 go", 60]], {"99": [["Jon Bell", "C"]]}],
  ["A Q20", [["Maya Ortiz", "Claim 103", 0], ["Jon Bell", "Claim 103", 30], ["Maya Ortiz", "I am out on 103, sorry", 60]], {"103": [["Jon Bell", "C"]]}],
  ["A Q25", [["Maya Ortiz", "Claim 168", 0], ["Jon Bell", "Claim 168", 30], ["Maya Ortiz", "Wrong digits, I wanted 169 not 168", 60]], {"168": [["Jon Bell", "C"]], "169": [["Maya Ortiz", "C"]]}],
  ["A Q27", [["Maya Ortiz", "Claim 174", 0], ["Jon Bell", "Claim 174", 30], ["Maya Ortiz", "That should have been 175 rather than 174", 60]], {"174": [["Jon Bell", "C"]], "175": [["Maya Ortiz", "C"]]}],
  ["A Q29", [["Maya Ortiz", "Claim 180", 0], ["Jon Bell", "Claim 180", 30], ["Maya Ortiz", "My bad, claim 181 in place of 180", 60]], {"180": [["Jon Bell", "C"]], "181": [["Maya Ortiz", "C"]]}],
  ["A Q31", [["Maya Ortiz", "Claim 184", 0], ["Jon Bell", "Claim 184", 30], ["Maya Ortiz", "Correction 185, release 184", 60]], {"184": [["Jon Bell", "C"]], "185": [["Maya Ortiz", "C"]]}],
  ["A Q32", [["Maya Ortiz", "Claim 186", 0], ["Jon Bell", "Claim 186", 30], ["Maya Ortiz", "Fat fingers again, 187 is the one, not 186", 60]], {"186": [["Jon Bell", "C"]], "187": [["Maya Ortiz", "C"]]}],
  ["A Q33", [["Maya Ortiz", "Claim 172", 0], ["Maya Ortiz", "Sorry correction, lot 173 is the one I meant", 60]], {"173": [["Maya Ortiz", "C"]]}],
  ["B 7", [["Ana Reed", "I will pay for 176 right away, sold please", 2]], {"176": [["Ana Reed", "C"]]}],
  ["B 9", [["Ana Reed", "Buying lot 134, next paycheck covers it", 2]], {"134": [["Ana Reed", "C"]]}],
  ["B 11", [["Ana Reed", "That glossy one at 143, claim", 2]], {"143": [["Ana Reed", "C"]]}],
  ["B 13", [["Ana Reed", "I keep coming back to 201, mine", 2]], {"201": [["Ana Reed", "C"]]}],
  ["B 15", [["Ana Reed", "155 in the blue pot, sold to me", 2]], {"155": [["Ana Reed", "C"]]}],
  ["B 17", [["Ana Reed", "Sold, the one marked 97", 2]], {"97": [["Ana Reed", "C"]]}],
  ["B 19", [["Ana Reed", "The 219 plant, dibs", 2]], {"219": [["Ana Reed", "C"]]}],
  ["B 22", [["Ana Reed", "Oh that 192, claim please", 2]], {"192": [["Ana Reed", "C"]]}],
  ["B 23", [["Ana Reed", "61 is the one, sold", 2]], {"61": [["Ana Reed", "C"]]}],
  ["B 25", [["Ana Reed", "Reserve lot 85 for me please", 2]], {"85": [["Ana Reed", "C"]]}],
  ["B 26", [["Ana Reed", "Hold 139 for me, sold", 2]], {"139": [["Ana Reed", "C"]]}],
  ["B 27", [["Ana Reed", "Bag lot 204 for me", 2]], {"204": [["Ana Reed", "C"]]}],
  ["B 28", [["Ana Reed", "Pack 57 with my order", 2]], {"57": [["Ana Reed", "C"]]}],
  ["B 31", [["Ana Reed", "Stick 211 in my box", 2]], {"211": [["Ana Reed", "C"]]}],
  ["B 32", [["Ana Reed", "Toss lot 70 in my carton please", 2]], {"70": [["Ana Reed", "C"]]}],
  ["B 33", [["Ana Reed", "Ring up 128 for me", 2]], {"128": [["Ana Reed", "C"]]}],
  ["B 34", [["Ana Reed", "Mark 82 sold to me", 2]], {"82": [["Ana Reed", "C"]]}],
  ["B 35", [["Ana Reed", "I choose lot 196", 2]], {"196": [["Ana Reed", "C"]]}],
  ["B 36", [["Ana Reed", "Choosing 111 please", 2]], {"111": [["Ana Reed", "C"]]}],
  ["B 38", [["Ana Reed", "Snatch lot 79 for me", 2]], {"79": [["Ana Reed", "C"]]}],
  ["B 42", [["Ana Reed", "Lot 54, coming to my house", 2]], {"54": [["Ana Reed", "C"]]}],
  ["B 44", [["Ana Reed", "My name for 116 please", 2]], {"116": [["Ana Reed", "C"]]}],
  ["B 47", [["Ana Reed", "I am taking home 151", 2]], {"151": [["Ana Reed", "C"]]}],
  ["B 48", [["Ana Reed", "Home with me, lot 98", 2]], {"98": [["Ana Reed", "C"]]}],
  ["B 53", [["Ana Reed", "Please and thank you, lot 178", 2]], {"178": [["Ana Reed", "C"]]}],
  ["B 64", [["Ana Reed", "Yep lot 190", 2]], {"190": [["Ana Reed", "C"]]}],
  ["B 68", [["Ana Reed", "Runner up on 208 please", 2]], {"208": [["Ana Reed", "B"]]}],
  ["B 69", [["Ana Reed", "If 64 frees up, me next", 2]], {"64": [["Ana Reed", "B"]]}],
  ["B 70", [["Ana Reed", "Should the buyer pass on 176, I will take it", 2]], {"176": [["Ana Reed", "B"]]}],
  ["B 71", [["Ana Reed", "If she never pays for 91, put me in", 2]], {"91": [["Ana Reed", "B"]]}],
  ["B 73", [["Ana Reed", "When 77 comes back, I am next", 2]], {"77": [["Ana Reed", "B"]]}],
  ["B 75", [["Ana Reed", "Line me up behind them on 88", 2]], {"88": [["Ana Reed", "B"]]}],
  ["B 79", [["Ana Reed", "If the first person drops 172, me", 2]], {"172": [["Ana Reed", "B"]]}],
  ["B 80", [["Ana Reed", "If they change their mind about 97, I want next", 2]], {"97": [["Ana Reed", "B"]]}],
  ["B 81", [["Ana Reed", "Backup buyer here for 184", 2]], {"184": [["Ana Reed", "B"]]}],
  ["B 82", [["Ana Reed", "Next in line if 123 opens", 2]], {"123": [["Ana Reed", "B"]]}],
  ["B 84", [["Ana Reed", "If no payment on 108, I am in", 2]], {"108": [["Ana Reed", "B"]]}],
  ["B 96", [["Ana Reed", "Claim 196", 0], ["Ben Cole", "Claim 196", 1], ["Ana Reed", "I need to let 196 go", 2]], {"196": [["Ben Cole", "C"]]}],
  ["B 97", [["Ana Reed", "Claim 111", 0], ["Ben Cole", "Claim 111", 1], ["Ana Reed", "111 is available again from me", 2]], {"111": [["Ben Cole", "C"]]}],
  ["B 98", [["Ana Reed", "Claim 163", 0], ["Ben Cole", "Claim 163", 1], ["Ana Reed", "Putting 163 back out there", 2]], {"163": [["Ben Cole", "C"]]}],
  ["B 100", [["Ana Reed", "Claim 227", 0], ["Ben Cole", "Claim 227", 1], ["Ana Reed", "Free 227 up for someone else", 2]], {"227": [["Ben Cole", "C"]]}],
  ["B 103", [["Ana Reed", "Claim 54", 0], ["Ben Cole", "Claim 54", 1], ["Ana Reed", "Sorry, 54 back to the group", 2]], {"54": [["Ben Cole", "C"]]}],
  ["B 104", [["Ana Reed", "Claim 187", 0], ["Ben Cole", "Claim 187", 1], ["Ana Reed", "Take 187 off what I owe", 2]], {"187": [["Ben Cole", "C"]]}],
  ["B 107", [["Ana Reed", "Claim 69", 0], ["Ben Cole", "Claim 69", 1], ["Ana Reed", "69 off my invoice please", 2]], {"69": [["Ben Cole", "C"]]}],
  ["B 108", [["Ana Reed", "Claim 151", 0], ["Ben Cole", "Claim 151", 1], ["Ana Reed", "Invoice change, 151 off mine", 2]], {"151": [["Ben Cole", "C"]]}],
  ["B 109", [["Ana Reed", "Claim 98", 0], ["Ben Cole", "Claim 98", 1], ["Ana Reed", "Please do not invoice me for 98", 2]], {"98": [["Ben Cole", "C"]]}],
  ["B 115", [["Ana Reed", "105, is that the variegated one?", 2]], {}, 105],
  ["B 124", [["Ana Reed", "If I had room I would take 75", 2]], {}],
  ["B 169", [["Ana Reed", "Claim 64", 0], ["Ben Cole", "Claim 64", 1], ["Ana Reed", "I typed 64, meant 46", 2]], {"46": [["Ana Reed", "C"]], "64": [["Ben Cole", "C"]]}],
  ["B 170", [["Ana Reed", "Claim 167", 0], ["Ben Cole", "Claim 167", 1], ["Ana Reed", "Fat thumb, 176 is right, 167 is wrong", 2]], {"167": [["Ben Cole", "C"]], "176": [["Ana Reed", "C"]]}],
  ["B 171", [["Ana Reed", "Claim 91", 0], ["Ben Cole", "Claim 91", 1], ["Ana Reed", "Switch my claim from 91 to 19", 2]], {"19": [["Ana Reed", "C"]], "91": [["Ben Cole", "C"]]}],
  ["B 174", [["Ana Reed", "Claim 134", 0], ["Ben Cole", "Claim 134", 1], ["Ana Reed", "My mistake, claim 143 rather than 134", 2]], {"134": [["Ben Cole", "C"]], "143": [["Ana Reed", "C"]]}],
  ["B detached claim contested", [["Ana Reed", "That silver one at 122, claim", 0], ["Ben Cole", "Claim 122", 1]], {"122": [["Ana Reed", "C"], ["Ben Cole", "C"]]}],
  ["B detached backup promotes", [["Ben Cole", "Claim 127", 0], ["Ana Reed", "Lot 127, if it opens, me please", 1], ["Ben Cole", "Release 127", 2]], {"127": [["Ana Reed", "B"]]}],
  ["B transfer hand over", [["Rosa Diaz", "Hi there", -1], ["Ana Reed", "Claim 153", 0], ["Ana Reed", "Handing 153 across to Rosa Diaz", 1]], {"153": [["Rosa Diaz", "C"]]}],
  ["B transfer goes to", [["Rosa Diaz", "Hey everyone", -1], ["Ana Reed", "Claim 168", 0], ["Ana Reed", "168 should go to Rosa Diaz", 1]], {"168": [["Rosa Diaz", "C"]]}],
  ["B transfer yours", [["Rosa Diaz", "Good evening", -1], ["Ana Reed", "Claim 172", 0], ["Ana Reed", "Rosa Diaz, 172 is yours", 1]], {"172": [["Rosa Diaz", "C"]]}],
  ["B transfer assign", [["Rosa Diaz", "Hello", -1], ["Ana Reed", "Claim 177", 0], ["Ana Reed", "Assign lot 177 to Rosa Diaz please", 1]], {"177": [["Rosa Diaz", "C"]]}],
  ["B transfer pass along", [["Rosa Diaz", "Hi", -1], ["Ana Reed", "Claim 182", 0], ["Ana Reed", "Passing lot 182 along to Rosa Diaz", 1]], {"182": [["Rosa Diaz", "C"]]}],
  ["B nonpayment backup promotes", [["Ben Cole", "Claim 213", 0], ["Ana Reed", "If payment never lands for 213, I am next", 1], ["Ben Cole", "Release 213", 2]], {"213": [["Ana Reed", "B"]]}],
];
it.each(rows)('%s %j', (_, posts, queues, waiting) => {
  const result = probe(posts, 250);
  expect(result.queues).toEqual(queues);
  if (waiting) expect(result.lots.find(l => l.lot === waiting)?.others.map(c => c.body)).toContain(posts[0][1]);
});

it('B 169 displaces only the typed lot among two holdings', () => {
  expect(probe([['Ana Reed', 'Claim 64 and 83', 0], ['Ana Reed', 'I typed 64, meant 46', 2]], 250).queues)
    .toEqual({ 83: [['Ana Reed', 'C']], 46: [['Ana Reed', 'C']] });
});

it.each(['That red one at 71, sold, that blue one at 72', 'Assign 71 to the person in front',
  'Reserve 71 beside the lamp'])('unresolved instruction stays visible %s', body => {
  const result = probe([['Ana Reed', body, 0]], 250, 99);
  expect(result.queues).toEqual({});
  expect(result.unplaced.map(c => c.body)).toEqual([body]);
});

it('an incomplete named handoff leaves the original queue intact', () => {
  const body = 'Assign lot 71 to Rosa';
  const result = probe([['Ana Reed', 'Claim 71', 0], ['Ana Reed', body, 10]], 250);
  expect(result.queues).toEqual({ 71: [['Ana Reed', 'C']] });
  expect(result.unplaced.map(c => c.body)).toEqual([body]);
});

it.each(['She likes 78, sold', 'Pay 78, sold', 'Shipping to 78, mine', 'The 78 inch, dibs',
  'The 78 hours, sold', 'I will pick up at 7, claim'])('detached non-lot %s', body => {
  const result = probe([['Ana Reed', body, 0]], 250);
  expect(result.queues).toEqual({});
  expect(result.unplaced.map(c => c.body)).toEqual([body]);
});
