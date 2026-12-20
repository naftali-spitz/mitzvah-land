import { describe, expect, it } from 'vitest';
import { chooseAiAction, type AiSnapshot } from './ai';
import type { AiDifficulty, Player } from '../types/game';

const bot = (level: AiDifficulty, money = 1500): Player => ({
  id: 'p1', name: 'Bot', token: '🤖', color: '#333', money, position: 0,
  inJail: false, jailTurns: 0, bankrupt: false, getOutCards: 0,
  isComputer: true, aiDifficulty: level,
});
const human: Player = { ...bot('medium'), id: 'p2', name: 'Human', isComputer: false };
const snapshot = (level: AiDifficulty, phase: AiSnapshot['phase']): AiSnapshot => ({
  phase, players: [bot(level), human], activePlayerIndex: 0, ownership: {},
});

describe('computer opponents', () => {
  it('does not play a human turn', () => {
    const game = snapshot('hard', 'WAITING_FOR_ROLL');
    game.activePlayerIndex = 1;
    expect(chooseAiAction(game)).toBeNull();
  });
  it('rolls on its turn', () => {
    expect(chooseAiAction(snapshot('medium', 'WAITING_FOR_ROLL'))).toEqual({ type: 'roll' });
  });
  it('avoids purchases that would leave an easy bot without reserves', () => {
    const game = snapshot('easy', 'PROPERTY_DECISION');
    game.players[0].money = 400;
    game.pendingSpaceId = 'bnei-brak';
    expect(chooseAiAction(game)).toEqual({ type: 'auction' });
  });
  it('can exit an auction when nobody bids', () => {
    const game = snapshot('medium', 'AUCTION');
    game.auction = { spaceId: 'bnei-brak', highestBid: 0, passed: ['p1', 'p2'] };
    expect(chooseAiAction(game)).toEqual({ type: 'finish-auction' });
  });
  it('raises money by mortgaging a free asset before going bankrupt', () => {
    const game = snapshot('medium', 'DEBT');
    game.players[0].money = 20;
    game.debt = { amount: 200, reason: 'Rent' };
    game.ownership = { 'bnei-brak': { ownerId: 'p1', houses: 0, mortgaged: false } };
    expect(chooseAiAction(game)).toEqual({ type: 'mortgage', spaceId: 'bnei-brak' });
  });
});

describe('difficulty levels', () => {
  const own = (ownerId: string, houses = 0, mortgaged = false) => ({ ownerId, houses, mortgaged });

  it('offers four levels, weakest first', async () => {
    const { AI_LEVELS } = await import('./aiProfile');
    expect(AI_LEVELS).toEqual(['easy', 'medium', 'hard', 'expert']);
  });

  it('hard and expert buy a lot to stop a rival completing a set; medium does not', () => {
    for (const [level, expected] of [['medium', 'auction'], ['hard', 'buy'], ['expert', 'buy']] as const) {
      const game = snapshot(level as 'medium', 'PROPERTY_DECISION');
      game.players[0] = { ...bot(level as 'medium'), aiDifficulty: level, money: 300 };
      game.pendingSpaceId = 'mea-shearim';
      game.ownership = { 'bnei-brak': own('p2') };
      expect(chooseAiAction(game)).toMatchObject({ type: expected });
    }
  });

  it('expert bids more than easy for the same lot', () => {
    const bidFor = (level: 'easy' | 'expert') => {
      const game = snapshot('easy', 'AUCTION');
      game.players[0] = { ...bot('easy'), aiDifficulty: level, money: 1500 };
      game.auction = { spaceId: 'caesarea', highestBid: 100, highestBidderId: 'p2', passed: [] };
      return chooseAiAction(game);
    };
    expect(bidFor('easy')).toEqual({ type: 'bid', playerId: 'p1', amount: 110 });
    expect(bidFor('expert')).toEqual({ type: 'bid', playerId: 'p1', amount: 125 });
  });

  it('smart bots stay in Traffic once the board is dangerous, but leave early in the game', () => {
    const early = snapshot('hard', 'WAITING_FOR_ROLL');
    early.players[0] = { ...early.players[0], inJail: true };
    expect(chooseAiAction(early)).toMatchObject({ type: 'pay-jail' });

    const late = snapshot('hard', 'WAITING_FOR_ROLL');
    late.players[0] = { ...late.players[0], inJail: true };
    late.ownership = { 'old-city': own('p2', 3) };
    expect(chooseAiAction(late)).toMatchObject({ type: 'roll', why: { en: expect.stringContaining('Staying in Traffic') } });
  });

  it('easy never pays to leave Traffic', () => {
    const game = snapshot('easy', 'WAITING_FOR_ROLL');
    game.players[0] = { ...game.players[0], inJail: true, money: 1500 };
    expect(chooseAiAction(game)).toEqual({ type: 'roll' });
  });

  it('smart debt mortgages the cheapest lot that covers the gap and keeps lots that block a rival', () => {
    const game = snapshot('expert', 'DEBT');
    game.players[0] = { ...bot('expert'), aiDifficulty: 'expert', money: 0 };
    game.debt = { amount: 60, reason: 'Rent' };
    game.ownership = {
      'mea-shearim': own('p1'),      // blocks p2's brown set
      'bnei-brak': own('p2'),
      'caesarea': own('p1'),         // mortgage 100
      'tiberias': own('p1'),         // mortgage 50, does not cover 60
      'ashdod': own('p1'),           // mortgage 70, covers 60
    };
    expect(chooseAiAction(game)).toMatchObject({ type: 'mortgage', spaceId: 'ashdod' });
  });

  it('expert builds up to three houses before going further', () => {
    const game = snapshot('expert', 'MANAGEMENT');
    game.players[0] = { ...bot('expert'), aiDifficulty: 'expert', money: 700 };
    game.ownership = {
      'tiberias': own('p1', 3), 'meron': own('p1', 3), 'tzfat': own('p1', 3),
      'akko': own('p1', 0), 'kinneret': own('p1', 0), 'caesarea': own('p1', 0),
    };
    const action = chooseAiAction(game);
    expect(action?.type).toBe('build');
    expect(['akko', 'kinneret', 'caesarea']).toContain((action as { spaceId: string }).spaceId);
  });
});

describe('explaining bot moves', () => {
  it('names the rival when a bot buys to block a set', () => {
    const game = snapshot('expert', 'PROPERTY_DECISION');
    game.pendingSpaceId = 'mea-shearim';
    game.ownership = { 'bnei-brak': { ownerId: 'p2', houses: 0, mortgaged: false } };
    expect(chooseAiAction(game)).toMatchObject({ type: 'buy', why: { en: 'Buying Mea Shearim to stop Human completing the set' } });
  });
  it('gives no reason for routine moves', () => {
    expect(chooseAiAction(snapshot('expert', 'WAITING_FOR_ROLL'))).toEqual({ type: 'roll' });
  });
});
