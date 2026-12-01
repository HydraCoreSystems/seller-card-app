import { photosOf } from './photos';
import type { Lot, Plant, Sale } from './types';

export function lotFromPlant(plant: Plant, number: number): Lot {
  return {
    number,
    plantId: plant.id,
    name: plant.name,
    noid: plant.noid,
    price: plant.price,
    description: plant.notes,
    photoUri: plant.photoUri,
    photoUris: photosOf(plant),
  };
}

/** Numbers the lots in the order the plants were picked, starting at 1. */
export function numberLots(plants: Plant[], startAt = 1): Lot[] {
  return plants.map((p, i) => lotFromPlant(p, startAt + i));
}

export function nextLotNumber(sale: Pick<Sale, 'lots' | 'lastLotNumber'>): number {
  return Math.max(sale.lastLotNumber ?? 0, ...sale.lots.map((l) => l.number)) + 1;
}

/** Lot numbers stay fixed once given, so a posted lot never changes number. */
export function appendLot(sale: Sale, lot: Omit<Lot, 'number'>): Sale {
  const number = nextLotNumber(sale);
  return { ...sale, lastLotNumber: number, lots: [...sale.lots, { ...lot, number }] };
}

/** Plants that can still join this sale: not sold, and not already a lot on it. */
export function plantsToAdd(plants: Plant[], sale: Pick<Sale, 'lots'>): Plant[] {
  const on = new Set(sale.lots.map((l) => l.plantId).filter(Boolean));
  return plants.filter((p) => !p.sold && !on.has(p.id));
}

/**
 * Adds plants to a sale that already exists, in the order given. They take the next numbers after the highest
 * ever given. Nothing else on the sale changes: no lot is renumbered, and claims, notes and times stay as they are.
 */
export function addPlantsToSale(sale: Sale, plants: Plant[]): Sale {
  if (!plants.length) return sale;
  const start = nextLotNumber(sale);
  const added = numberLots(plants, start);
  return { ...sale, lastLotNumber: start + added.length - 1, lots: [...sale.lots, ...added] };
}

/** The words of the add plants screen. Plain words, US spelling, no dashes. */
export const ADD_PLANTS_COPY = {
  button: 'Add plants',
  title: 'Add plants',
  intro: 'Pick plants from your list to add to this showcase. They get the next lot numbers. Lots already here keep their numbers, and claims already recorded stay as they are.',
  empty: 'Every plant on your list is already here or sold. Type a new one below.',
  typeNew: 'Type a new plant instead',
  confirm: (n: number, first: number) => (n === 1 ? `Add 1 plant as lot ${first}` : `Add ${n} plants as lots ${first} to ${first + n - 1}`),
  noPrice: 'No price yet',
  closed: 'This showcase is closed, so no plants can be added to it.',
  after: 'Added. The announcement and the lot list now include the new lots. Post them in your group the same way as the first ones.',
};
