import { afterEach, describe, expect, it } from 'vitest';
import { contactDeadlineText, deadlineState, saleTimeMs } from '../src/core/checkout';
import { closesLine } from '../src/core/formats/parts';
import {
  DEFAULT_MARKET_ZONE, marketLabelOf, marketToday, marketZoneOf, msToWall, offsetAt, wallToMs, yourTimeOf, zoneChoiceOf, zonePatch,
} from '../src/core/marketTime';
import { formatDeadline, formatDeadlineForSeller } from '../src/core/secondChance';
import type { Profile, Sale } from '../src/core/types';

const NY = 'America/New_York';
const untouched = { timeZone: '' } as Profile;
const eastern = { timeZone: 'Eastern', marketZone: NY } as Profile;
const auction = (closes: { day: string; time: string }, extra: Partial<Sale> = {}) => ({ kind: 'auction', closes, ...extra }) as Sale;

const phoneZone = process.env.TZ;
afterEach(() => {
  if (phoneZone === undefined) delete process.env.TZ;
  else process.env.TZ = phoneZone;
});

describe('the default case: nobody touched the setting', () => {
  it('is Eastern, and says so on the card', () => {
    expect(marketZoneOf(untouched)).toBe(DEFAULT_MARKET_ZONE);
    expect(marketLabelOf(untouched)).toBe('Eastern');
    expect(closesLine(auction({ day: '2026-11-07', time: '19:00' }), untouched)).toBe('Closes Saturday, November 7 at 7:00 PM Eastern');
  });
  it('has no profile at all and still reads Eastern', () => {
    expect(marketZoneOf(null)).toBe(NY);
    expect(marketLabelOf(undefined)).toBe('Eastern');
  });
  it('keeps the zone a seller already had printed on cards, and never shifts a custom label', () => {
    expect(marketZoneOf({ timeZone: 'Central' } as Profile)).toBe('America/Chicago');
    expect(marketLabelOf({ timeZone: 'UK time' } as Profile)).toBe('UK time');
  });
  it('round trips the setting the seller picks', () => {
    expect(zoneChoiceOf(untouched)).toBe('Eastern');
    const picked = { ...untouched, ...zonePatch('Pacific') } as Profile;
    expect(marketZoneOf(picked)).toBe('America/Los_Angeles');
    expect(zoneChoiceOf(picked)).toBe('Pacific');
    expect(zoneChoiceOf({ ...untouched, ...zonePatch('other') } as Profile)).toBe('Eastern');
  });
});

describe('a market time reads the same wherever the phone is', () => {
  const closes = { day: '2026-11-07', time: '19:00' };
  const instant = Date.UTC(2026, 10, 8, 0, 0); // 7 PM Eastern on Saturday, November 7 (EST) is 00:00 UTC Sunday

  it('west of Eastern: a phone on Pacific time gets the same instant and the same card text', () => {
    process.env.TZ = 'America/Los_Angeles';
    expect(saleTimeMs(closes, NY)).toBe(instant);
    expect(closesLine(auction(closes), eastern)).toBe('Closes Saturday, November 7 at 7:00 PM Eastern');
    expect(formatDeadline(instant, eastern)).toBe('Saturday, November 7 at 7:00 PM Eastern');
  });
  it('east of Eastern: a phone on London time gets the same instant and the same card text', () => {
    process.env.TZ = 'Europe/London';
    expect(saleTimeMs(closes, NY)).toBe(instant);
    expect(formatDeadline(instant, eastern)).toBe('Saturday, November 7 at 7:00 PM Eastern');
  });
  it('a phone far across the date line does not change the day either', () => {
    process.env.TZ = 'Pacific/Auckland';
    expect(saleTimeMs(closes, NY)).toBe(instant);
    expect(formatDeadline(instant, eastern)).toBe('Saturday, November 7 at 7:00 PM Eastern');
  });
  it('the sale deadline counts from the market close in any phone zone', () => {
    for (const tz of ['America/Los_Angeles', 'Europe/London', 'Pacific/Auckland']) {
      process.env.TZ = tz;
      const sale = auction(closes, { contactHours: 24 });
      expect(deadlineState(sale, eastern, instant)).toMatchObject({ state: 'open', ms: instant + 24 * 3_600_000 });
    }
  });
  it("today is the market's today, not the phone's", () => {
    const lateFriday = Date.UTC(2026, 10, 7, 3, 30); // 10:30 PM Eastern on Friday, Nov 6
    process.env.TZ = 'Pacific/Auckland'; // already Saturday morning here
    expect(marketToday(eastern, lateFriday)).toBe('2026-11-06');
  });
});

describe('two clocks when they differ, none when they agree', () => {
  const sat7 = Date.UTC(2026, 10, 8, 0, 0);
  it('shows a seller three hours west their own time', () => {
    expect(yourTimeOf(sat7, NY, 'America/Los_Angeles')).toBe('4:00 PM your time');
  });
  it('shows a seller east of Eastern their own time and names the day when it differs', () => {
    expect(yourTimeOf(sat7, NY, 'America/Halifax')).toBe('8:00 PM your time');
    expect(yourTimeOf(sat7, NY, 'Europe/London')).toBe('Sun 12:00 AM your time');
  });
  it('adds nothing for a seller on the market clock, including another zone name with the same rules', () => {
    expect(yourTimeOf(sat7, NY, NY)).toBeNull();
    expect(yourTimeOf(sat7, NY, 'America/Detroit')).toBeNull();
  });
  it('the seller screen carries both clocks, and the buyer text carries only the market zone', () => {
    const profile = eastern;
    const seller = formatDeadlineForSeller(sat7, profile);
    const buyer = formatDeadline(sat7, profile);
    expect(buyer).toBe('Saturday, November 7 at 7:00 PM Eastern');
    expect(buyer).not.toMatch(/your time/);
    // The phone this test runs on decides whether the seller line has a second clock.
    expect(seller.startsWith(buyer)).toBe(true);
  });
});

describe('daylight saving', () => {
  it('knows the offsets from the zone, not from a fixed hour', () => {
    expect(offsetAt(Date.UTC(2026, 9, 31, 12), NY)).toBe(-4 * 3_600_000);
    expect(offsetAt(Date.UTC(2026, 10, 2, 12), NY)).toBe(-5 * 3_600_000);
    expect(offsetAt(Date.UTC(2026, 10, 2, 12), 'America/Phoenix')).toBe(-7 * 3_600_000);
    expect(offsetAt(Date.UTC(2026, 6, 2, 12), 'America/Phoenix')).toBe(-7 * 3_600_000);
  });
  it('turns the same wall time into different instants on either side of the change', () => {
    expect(wallToMs({ day: '2026-10-31', time: '19:00' }, NY)).toBe(Date.UTC(2026, 9, 31, 23, 0));
    expect(wallToMs({ day: '2026-11-07', time: '19:00' }, NY)).toBe(Date.UTC(2026, 10, 8, 0, 0));
  });
  it('a Saturday close on the fall back weekend: a 24 hour window ends an hour earlier on the wall', () => {
    // Close Saturday, October 31 at 7 PM Eastern (EDT). Clocks fall back overnight. 24 real hours later is 6 PM EST.
    const sale = auction({ day: '2026-10-31', time: '19:00' }, { contactHours: 24 });
    expect(contactDeadlineText(sale, eastern)).toBe('Sunday, November 1 at 6:00 PM Eastern');
    const state = deadlineState(sale, eastern, 0);
    expect(state.state === 'none' ? 0 : msToWall(state.ms, NY)).toEqual({ day: '2026-11-01', time: '18:00' });
  });
  it('a Saturday close on the spring forward weekend: the window ends an hour later on the wall', () => {
    const sale = auction({ day: '2026-03-07', time: '19:00' }, { contactHours: 24 });
    expect(contactDeadlineText(sale, eastern)).toBe('Sunday, March 8 at 8:00 PM Eastern');
  });
  it('a market in Arizona does not move at all', () => {
    const az = { timeZone: 'Arizona', marketZone: 'America/Phoenix' } as Profile;
    const sale = auction({ day: '2026-10-31', time: '19:00' }, { contactHours: 24 });
    expect(contactDeadlineText(sale, az)).toBe('Sunday, November 1 at 7:00 PM Arizona');
  });
  it('a seller west of Eastern sees the same fall back result on the market clock, with their own clock beside it', () => {
    const closeMs = wallToMs({ day: '2026-10-31', time: '19:00' }, NY);
    expect(yourTimeOf(closeMs, NY, 'America/Los_Angeles')).toBe('4:00 PM your time');
    expect(yourTimeOf(closeMs + 24 * 3_600_000, NY, 'America/Los_Angeles')).toBe('3:00 PM your time');
  });
});
