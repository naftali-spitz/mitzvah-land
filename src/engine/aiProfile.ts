import { board } from '../data/board';
import { calculateRent, groupSpaces } from './rules';
import type { AiDifficulty, Group, Ownership, Player, Space } from '../types/game';

/** All computer levels, weakest first. */
export const AI_LEVELS: AiDifficulty[] = ['easy', 'medium', 'hard', 'expert'];

/** Names shown in the setup screen and next to each bot during the game. */
export const AI_LEVEL_LABELS: Record<AiDifficulty, { he: string; en: string }> = {
  easy: { he: 'קל', en: 'Easy' },
  medium: { he: 'בינוני', en: 'Medium' },
  hard: { he: 'קשה', en: 'Hard' },
  expert: { he: 'מומחה', en: 'Expert' },
};

export const difficultyOf = (p: Player): AiDifficulty => p.aiDifficulty ?? 'medium';

/**
 * Everything that makes one computer level play differently from another.
 * Each level only changes numbers and switches here, so the decision code stays shared.
 */
export interface AiProfile {
  /** Cash the bot always tries to keep after buying or building. */
  baseReserve: number;
  /** Share of the worst rival rent on the board added to the reserve (0 = ignores the board). */
  dangerShare: number;
  /** The most that board danger can add to the reserve. */
  dangerCap: number;
  /** Auction value as a share of the printed price. */
  bidFactor: number;
  /** How much the bot raises an auction by at a time. */
  bidStep: number;
  /** Values progress toward a full colour set when buying and bidding. */
  strategic: boolean;
  /** Buys or bids to stop a rival from completing a set. */
  blocksSets: boolean;
  /** Knows which spaces are landed on most (orange and red after Traffic). */
  landingAware: boolean;
  /** roll = never pays; pay-when-rich = pays when it has spare cash; smart = leaves early, stays in Traffic late. */
  jail: 'roll' | 'pay-when-rich' | 'smart';
  /** rich-only = builds cheap houses only when flush; yield = best rent per Zuz; three-houses = rushes to 3 houses first. */
  build: 'rich-only' | 'yield' | 'three-houses';
  /** Extra cash on top of the reserve required before building. */
  buildBuffer: number;
  /** In debt: raises only what it owes, giving up its least useful assets first. */
  smartDebt: boolean;
  /** Unmortgages the lot that matters most (one blocking a build first). */
  smartUnmortgage: boolean;
  tradeReserve: number;
  /** How far below an even deal the bot still accepts a trade (negative = generous). */
  tradeTolerance: number;
  /** Same as tradeTolerance, for offers from human players (stronger bots are hard to squeeze). */
  humanTradeTolerance: number;
  /** Least gain the bot needs before it proposes a trade. */
  tradeMinBenefit: number;
  /** Weight of partial set progress in trade valuation. */
  setProgress: number;
  /** Weight of a complete set in trade valuation. */
  setBonus: number;
  /** Penalty (share of set price) for handing a rival a complete set. */
  rivalSetPenalty: number;
  /** When choosing which deal to offer, how much the other side's gain counts against it (0 = ignores it). */
  tradeEnvy: number;
  /** Also trades for transport hubs. */
  tradesStations: boolean;
}

export const AI_PROFILES: Record<AiDifficulty, AiProfile> = {
  easy: {
    baseReserve: 500, dangerShare: 0, dangerCap: 0, bidFactor: 0.55, bidStep: 10,
    strategic: false, blocksSets: false, landingAware: false, jail: 'roll',
    build: 'rich-only', buildBuffer: 300, smartDebt: false, smartUnmortgage: false,
    tradeReserve: 450, tradeTolerance: -35, humanTradeTolerance: -35, tradeMinBenefit: 5,
    setProgress: 0.2, setBonus: 0.52, rivalSetPenalty: 0.05, tradeEnvy: 0, tradesStations: false,
  },
  medium: {
    baseReserve: 290, dangerShare: 0, dangerCap: 0, bidFactor: 0.9, bidStep: 10,
    strategic: true, blocksSets: false, landingAware: false, jail: 'pay-when-rich',
    build: 'yield', buildBuffer: 100, smartDebt: false, smartUnmortgage: false,
    tradeReserve: 280, tradeTolerance: 20, humanTradeTolerance: 0, tradeMinBenefit: 40,
    setProgress: 0.35, setBonus: 0.7, rivalSetPenalty: 0.12, tradeEnvy: 0, tradesStations: false,
  },
  hard: {
    baseReserve: 150, dangerShare: 0.4, dangerCap: 300, bidFactor: 1.15, bidStep: 20,
    strategic: true, blocksSets: true, landingAware: true, jail: 'smart',
    build: 'three-houses', buildBuffer: 50, smartDebt: true, smartUnmortgage: true,
    tradeReserve: 220, tradeTolerance: -15, humanTradeTolerance: 15, tradeMinBenefit: 5,
    setProgress: 0.38, setBonus: 0.95, rivalSetPenalty: 0.15, tradeEnvy: 0.25, tradesStations: false,
  },
  expert: {
    baseReserve: 100, dangerShare: 0.6, dangerCap: 450, bidFactor: 1.3, bidStep: 25,
    strategic: true, blocksSets: true, landingAware: true, jail: 'smart',
    build: 'three-houses', buildBuffer: 0, smartDebt: true, smartUnmortgage: true,
    tradeReserve: 200, tradeTolerance: -20, humanTradeTolerance: 25, tradeMinBenefit: 5,
    setProgress: 0.4, setBonus: 1.0, rivalSetPenalty: 0.12, tradeEnvy: 0.5, tradesStations: true,
  },
};

export const profileOf = (p: Player): AiProfile => AI_PROFILES[difficultyOf(p)] ?? AI_PROFILES.medium;

/**
 * How often a group is landed on compared with an average group.
 * Traffic sends many tokens to space 10, so the spaces 6–9 rolls after it (orange, red) are hit most.
 */
const GROUP_HEAT: Record<Group, number> = {
  brown: 0.85, lightblue: 0.95, pink: 1, orange: 1.15, red: 1.1, yellow: 1.03, green: 1, blue: 0.92,
};

export function heatOf(space: Space, profile: AiProfile): number {
  if (!profile.landingAware) return 1;
  if (space.group) return GROUP_HEAT[space.group] ?? 1;
  if (space.type === 'station') return 1.05;
  return 1;
}

export const stationSpaces = (): Space[] => board.filter(s => s.type === 'station');

/** The highest rent any active rival could charge this player right now. */
export function worstRivalRent(playerId: string, players: Player[], ownership: Record<string, Ownership>): number {
  let worst = 0;
  for (const space of board) {
    const o = ownership[space.id];
    if (!o || o.ownerId === playerId) continue;
    const owner = players.find(p => p.id === o.ownerId);
    if (!owner || owner.bankrupt) continue;
    worst = Math.max(worst, calculateRent(space, ownership, 7));
  }
  return worst;
}

/** Cash this bot wants to keep: its base reserve plus a share of the board's danger. */
export function reserveFor(player: Player, players: Player[], ownership: Record<string, Ownership>): number {
  const profile = profileOf(player);
  if (!profile.dangerShare) return profile.baseReserve;
  const danger = Math.round(worstRivalRent(player.id, players, ownership) * profile.dangerShare);
  return profile.baseReserve + Math.min(profile.dangerCap, danger);
}

export interface SetSituation {
  /** Buying this lot would give the player the whole colour set. */
  completesOwn: boolean;
  /** One rival owns every other lot of the set, so this lot is all that stops them. */
  blocksRival: boolean;
  /** The rival who would complete the set. */
  rivalId?: string;
}

export function setSituation(space: Space, playerId: string, ownership: Record<string, Ownership>): SetSituation {
  if (space.type !== 'property' || !space.group) return { completesOwn: false, blocksRival: false };
  const others = groupSpaces(space.group).filter(s => s.id !== space.id);
  const owners = others.map(s => ownership[s.id]?.ownerId);
  const completesOwn = owners.every(id => id === playerId);
  const rivalId = owners[0];
  const blocksRival = !!rivalId && rivalId !== playerId && owners.every(id => id === rivalId);
  return { completesOwn, blocksRival, rivalId: blocksRival ? rivalId : undefined };
}

/** Lots nobody has bought yet: a high number means it is still early in the game. */
export const unownedLots = (ownership: Record<string, Ownership>): number =>
  board.filter(s => s.price && !ownership[s.id]).length;
