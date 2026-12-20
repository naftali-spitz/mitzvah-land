import { describe, expect, it } from 'vitest';
import { board } from './board';
import { goodCards, mazalCards } from './cards';

describe('educational card facts', () => {
  const cards = [...goodCards, ...mazalCards];

  it('includes all 48 cards with a non-empty Hebrew and English fact', () => {
    expect(goodCards).toHaveLength(24);
    expect(mazalCards).toHaveLength(24);
    const missingFacts = cards.filter(card => !card.fact?.he.trim() || !card.fact?.en.trim());
    expect(missingFacts.map(card => card.id)).toEqual([]);
  });

  it('uses the matching destination fact on movement cards', () => {
    for (const card of cards) {
      if (card.effect.type !== 'move' || card.effect.to === 0) continue;
      const destination = card.effect.to;
      const tile = board.find(space => space.index === destination);
      expect(tile?.fact, card.id).toBeDefined();
      expect(card.fact, card.id).toEqual(tile?.fact);
    }
  });
});
