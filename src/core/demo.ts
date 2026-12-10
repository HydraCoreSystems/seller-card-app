import { toDay } from './text';
import type { Lot, Plant, Profile, Sale, SaleRecord } from './types';

/**
 * The sample showcase a new tester can open in one tap: an invented seller, invented buyers, a
 * sale that ran last night, with mixed lots, a few claims, one lot paid, one waiting, two leftovers,
 * and a little history so the record, totals, buyer memory and price memory have something to say.
 * Every name here is made up. None of it is ever written to the phone.
 */
export interface SampleData {
  profile: Profile;
  plants: Plant[];
  sales: Sale[];
  records: SaleRecord[];
  buyerNotes: Record<string, string>;
  leftoversDone: string[];
}

export const SAMPLE_SELLER = 'Rowan Ellery';
export const SAMPLE_SALE_ID = 'sample-showcase';

const SAMPLE_PLANTS: [id: string, name: string, noid: boolean, price: number, notes: string, sold: boolean][] = [
  ['sample-1', 'Blue Pyrex mixing bowl', false, 25, 'Chip free, 8 inch', true],
  ['sample-2', 'Hand knit wool scarf', false, 18, 'Gray, about 60 inches', true],
  ['sample-3', 'Brass candlestick pair', false, 12, 'Light patina, 7 inches tall', false],
  ['sample-4', 'Cast iron skillet', false, 15, 'Number 8, seasoned', false],
  ['sample-5', 'Enamel pin set', false, 20, 'Six pins, mint on the card', false],
  ['sample-6', 'Blue Pyrex mixing bowl', false, 28, 'Second bowl, same pattern, one small chip', false],
  ['sample-7', 'Hoya linearis hanging basket', false, 35, 'Long strands. Plants sell here too.', false],
];

/** The comment thread as it copies off Facebook, so the claim tracker reads it like a real one. */
export function sampleThread(): string {
  return [
    'Most relevant',
    SAMPLE_SELLER, 'Author', 'Lot 1: Blue Pyrex mixing bowl', '$25', 'Chip free, 8 inch', '2d', 'Like', 'Reply',
    'Jada Winslow', 'Top fan', 'claim', '2d', 'Like', 'Reply',
    'Marcus Bell', 'claim', '2d', 'Like', 'Reply',
    SAMPLE_SELLER, 'Author', 'Lot 2: Hand knit wool scarf', '$18', 'Gray, about 60 inches', '2d', 'Like', 'Reply',
    'Marcus Bell', 'Claim!!', '2d', 'Like', 'Reply',
    'Theo Marsh', 'claim', '2d', 'Like', 'Reply',
    SAMPLE_SELLER, 'Author', 'Lot 3: Brass candlestick pair', '$12', 'Light patina, 7 inches tall', '2d', 'Like', 'Reply',
    'Priya Lund', 'so pretty, are they the same height?', '2d', 'Like', 'Reply',
    SAMPLE_SELLER, 'Author', 'Lot 4: Cast iron skillet', '$15', 'Number 8, seasoned', '2d', 'Like', 'Reply',
  ].join('\n');
}

const lotOf = (p: Plant, number: number): Lot => ({
  number, plantId: p.id, name: p.name, noid: p.noid, price: p.price, description: p.notes, photoUri: null,
});

export function sampleData(now = new Date()): SampleData {
  const day = (back: number) => toDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back));
  // Closed a day and a half ago, past the 24 hour pay window, so the unpaid lot shows Second Chance.
  const closedMs = now.getTime() - 30 * 3_600_000;
  const closed = toDay(new Date(closedMs));
  const plants: Plant[] = SAMPLE_PLANTS.map(([id, name, noid, price, notes, sold]) => ({
    id, name, noid, price, notes, sold, kind: 'sale', photoUri: null, createdAt: day(9),
  }));
  const lots = plants.slice(0, 4).map((p, i) => lotOf(p, i + 1));
  const sale: Sale = {
    id: SAMPLE_SALE_ID,
    formatId: 'generic',
    kind: 'sale',
    opens: { day: day(2), time: '19:00' },
    closes: null,
    closeCall: '',
    claimRules: 'First clear claim wins. Pay within 24 hours.',
    crossListing: '',
    lots,
    claimText: sampleThread(),
    closedAt: closed,
    closedMs,
    leftovers: lots.slice(2),
    shippingCharge: 10,
    claimOrder: { 1: ['Jada Winslow', 'Marcus Bell'], 2: ['Marcus Bell', 'Theo Marsh'] },
    createdAt: day(3),
  };
  const record = (id: string, r: Omit<SaleRecord, 'id'>): SaleRecord => ({ id, ...r });
  const records: SaleRecord[] = [
    record('sample-r1', { saleId: SAMPLE_SALE_ID, lotNumber: 1, plantName: lots[0].name, buyer: 'Jada Winslow', price: 25, date: closed, payment: 'paid', paidDate: closed }),
    record('sample-r2', { saleId: SAMPLE_SALE_ID, lotNumber: 2, plantName: lots[1].name, buyer: 'Marcus Bell', price: 18, date: closed }),
    // A little history from earlier showcases, entered by hand.
    record('sample-r3', { saleId: null, lotNumber: null, plantName: 'Blue Pyrex mixing bowl', buyer: 'Jada Winslow', price: 22, date: day(30), payment: 'paid', paidDate: day(30) }),
    record('sample-r4', { saleId: null, lotNumber: null, plantName: 'Vintage quilt', buyer: 'Theo Marsh', price: 16, date: day(30), payment: 'paid', paidDate: day(29) }),
    record('sample-r5', { saleId: null, lotNumber: null, plantName: 'Wooden step stool', buyer: 'Priya Lund', price: 19, date: day(45), payment: 'paid', paidDate: day(45) }),
  ];
  return {
    profile: {
      sellerName: SAMPLE_SELLER,
      sellerNumber: '27',
      shipping: 'USPS Priority, $10 flat',
      shippingDays: [1, 3],
      payment: 'PayPal Goods and Services, Venmo @RowanEllery',
      timeZone: 'Central',
      claimRules: 'First clear claim wins. Pay within 24 hours.',
      defaultFormat: 'generic',
      payWindowHours: 24,
    },
    plants,
    sales: [sale],
    records,
    buyerNotes: { jadawinslow: 'Pays the same night. Likes vintage kitchenware.' },
    leftoversDone: [],
  };
}
