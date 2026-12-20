import { board } from '../data/board';
import { proposeComputerTrade, type PendingTrade } from './trades';
import { canBuild, canMortgage, canSellBuilding, groupSpaces, ownsGroup } from './rules';
import {
  difficultyOf, heatOf, profileOf, reserveFor, setSituation, stationSpaces, unownedLots, worstRivalRent,
  type AiProfile,
} from './aiProfile';
import type { AuctionState, Card, Debt, GamePhase, Localized, Ownership, Player, Space, TradeDraft } from '../types/game';

/** `why` explains a notable choice to the people at the table; routine moves have none. */
export type AiAction = (
  | { type: 'roll' | 'pay-jail' | 'use-card' | 'buy' | 'auction' | 'dismiss-card' | 'settle' | 'bankrupt' | 'end' | 'finish-auction' }
  | { type: 'offer-trade'; draft: TradeDraft }
  | { type: 'bid' | 'pass'; playerId: string; amount?: number }
  | { type: 'mortgage' | 'sell-building' | 'build' | 'unmortgage'; spaceId: string }
) & { why?: Localized };

const why = (he: string, en: string): Localized => ({ he, en });
const nameOf = (players: Player[], id?: string) => players.find(p => p.id === id)?.name ?? '';

export interface AiSnapshot {
  phase: GamePhase;
  activePlayerIndex: number;
  players: Player[];
  ownership: Record<string, Ownership>;
  pendingSpaceId?: string;
  currentCard?: Card;
  debt?: Debt;
  auction?: AuctionState;
  pendingTrade?: PendingTrade;
  turnNumber?: number;
  tradeAttemptedTurn?: Record<string, number>;
  tradeCooldowns?: Record<string, number>;
}

const JAIL_FINE = 50;
const unmortgageCost = (space: Space) => Math.ceil((space.mortgage ?? 0) * 1.1);

/** How much more than face value a lot is worth to this player because of set progress. */
function groupImportance(space: Space, player: Player, state: AiSnapshot): number {
  if (space.type === 'station') {
    const owned = stationSpaces().filter(s => state.ownership[s.id]?.ownerId === player.id).length;
    return 1 + 0.12 * owned;
  }
  if (space.type !== 'property' || !space.group) return 1;
  const set = groupSpaces(space.group);
  const ours = set.filter(s => state.ownership[s.id]?.ownerId === player.id).length;
  const rivals = set.filter(s => state.ownership[s.id] && state.ownership[s.id].ownerId !== player.id).length;
  if (ours === set.length - 1 && rivals === 0) return 1.65;
  if (rivals === 0 && ours > 0) return 1.2;
  if (rivals > 0 && profileOf(player).blocksSets) return 0.87;
  return 1;
}

/** The most this bot will pay for a lot at auction. */
function maximumBid(player: Player, space: Space, state: AiSnapshot): number {
  const profile = profileOf(player);
  const price = space.price ?? 100;
  let value = price * profile.bidFactor * heatOf(space, profile);
  if (profile.strategic) value *= groupImportance(space, player, state);
  const situation = setSituation(space, player.id, state.ownership);
  const critical = (profile.blocksSets && situation.blocksRival) || (profile.strategic && situation.completesOwn);
  if (profile.blocksSets && situation.blocksRival) value = Math.max(value, price * (difficultyOf(player) === 'expert' ? 1.5 : 1.3));
  const reserve = reserveFor(player, state.players, state.ownership);
  const keep = critical ? Math.round(reserve * 0.3) : reserve;
  return Math.max(0, Math.min(player.money - keep, Math.round(value)));
}

function chooseAuctionAction(state: AiSnapshot): AiAction | null {
  const auction = state.auction;
  if (!auction) return null;
  const alive = state.players.filter(p => !p.bankrupt);
  const lot = board.find(space => space.id === auction.spaceId);
  const nextBot = alive.find(p => p.isComputer && p.id !== auction.highestBidderId && !auction.passed.includes(p.id));
  if (nextBot) {
    const minimum = auction.highestBid + 10;
    const cap = lot ? maximumBid(nextBot, lot, state) : 0;
    if (cap >= minimum) {
      const step = Math.max(10, profileOf(nextBot).bidStep);
      const bid: AiAction = { type: 'bid', playerId: nextBot.id, amount: Math.min(cap, auction.highestBid + step) };
      const situation = lot ? setSituation(lot, nextBot.id, state.ownership) : undefined;
      if (lot && situation?.blocksRival && profileOf(nextBot).blocksSets) {
        const rival = nameOf(state.players, situation.rivalId);
        bid.why = why(`מציע על ${lot.name.he} כדי לחסום את ${rival}`, `Bidding on ${lot.name.en} to block ${rival}'s set`);
      }
      return bid;
    }
    return { type: 'pass', playerId: nextBot.id };
  }
  const resolved = auction.highestBidderId
    ? alive.every(p => p.id === auction.highestBidderId || auction.passed.includes(p.id))
    : alive.every(p => auction.passed.includes(p.id));
  return resolved ? { type: 'finish-auction' } : null;
}

/** A board is dangerous once rivals can charge big rents; then sitting in Traffic is safer than moving. */
function boardIsDangerous(player: Player, state: AiSnapshot): boolean {
  return worstRivalRent(player.id, state.players, state.ownership) >= 150;
}

function chooseJailAction(player: Player, profile: AiProfile, state: AiSnapshot, reserve: number): AiAction {
  if (profile.jail === 'roll') {
    return player.getOutCards > 0 ? { type: 'use-card' } : { type: 'roll' };
  }
  if (profile.jail === 'pay-when-rich') {
    if (player.getOutCards > 0) return { type: 'use-card' };
    return player.money >= reserve + JAIL_FINE ? { type: 'pay-jail' } : { type: 'roll' };
  }
  // Smart: hurry out while there is still land to buy; stay put once the board is full of rent.
  const dangerous = boardIsDangerous(player, state);
  const wantsOut = unownedLots(state.ownership) >= 6 && !dangerous;
  if (!wantsOut) {
    return dangerous
      ? { type: 'roll', why: why('נשאר בפקק — הלוח מסוכן מדי כרגע', 'Staying in Traffic — the board is too dangerous right now') }
      : { type: 'roll' };
  }
  const leaving = why('יוצא מהפקק מהר כדי להמשיך לקנות נכסים', 'Leaving Traffic early to keep buying land');
  if (player.getOutCards > 0) return { type: 'use-card', why: leaving };
  return player.money >= reserve + JAIL_FINE ? { type: 'pay-jail', why: leaving } : { type: 'roll' };
}

function choosePurchase(player: Player, profile: AiProfile, state: AiSnapshot, reserve: number): AiAction {
  const space = board.find(sp => sp.id === state.pendingSpaceId);
  if (!space?.price) return { type: 'auction' };
  const situation = setSituation(space, player.id, state.ownership);
  let keep = reserve;
  let reason: Localized | undefined;
  if (profile.strategic && situation.completesOwn) {
    keep = Math.round(reserve * 0.3);
    reason = why(`קונה את ${space.name.he} ומשלים את הקבוצה`, `Buying ${space.name.en} to complete the set`);
  } else if (profile.blocksSets && situation.blocksRival) {
    keep = Math.round(reserve * 0.3);
    const rival = nameOf(state.players, situation.rivalId);
    reason = why(`קונה את ${space.name.he} כדי לחסום את ${rival}`, `Buying ${space.name.en} to stop ${rival} completing the set`);
  } else if (profile.strategic && groupImportance(space, player, state) > 1) {
    keep = Math.floor(reserve / 2);
  } else if (profile.landingAware && heatOf(space, profile) > 1.05) {
    keep = Math.round(reserve * 0.75);
    reason = why(`קונה את ${space.name.he} — נוחתים שם הרבה`, `Buying ${space.name.en} — players land there a lot`);
  }
  if (player.money < space.price + keep) return { type: 'auction' };
  return reason ? { type: 'buy', why: reason } : { type: 'buy' };
}

/** What a lot is worth keeping when the bot has to raise cash: low values are given up first. */
function keepValue(space: Space, player: Player, profile: AiProfile, state: AiSnapshot): number {
  let value = (space.price ?? 0) * 0.1 * heatOf(space, profile);
  if (space.group) {
    if (ownsGroup(player.id, space.group, state.ownership)) value += 1000;
    const ours = groupSpaces(space.group).filter(s => state.ownership[s.id]?.ownerId === player.id).length;
    value += ours * 40;
    // Holding the last lot a rival needs is worth a lot.
    if (setSituation(space, player.id, state.ownership).blocksRival) value += 150;
  }
  if (space.type === 'station') {
    value += stationSpaces().filter(s => state.ownership[s.id]?.ownerId === player.id).length * 30;
  }
  return value;
}

function chooseDebtAction(player: Player, profile: AiProfile, state: AiSnapshot, debt: Debt): AiAction {
  if (player.money >= debt.amount) return { type: 'settle' };
  const available = board.filter(sp => canMortgage(player.id, sp, state.ownership));

  if (!profile.smartDebt) {
    available.sort((a, b) => {
      const aScore = (a.mortgage ?? 0) - (ownsGroup(player.id, a.group, state.ownership) ? 1000 : 0);
      const bScore = (b.mortgage ?? 0) - (ownsGroup(player.id, b.group, state.ownership) ? 1000 : 0);
      return bScore - aScore;
    });
    if (available.length) return { type: 'mortgage', spaceId: available[0].id };
    const buildings = board.filter(sp => canSellBuilding(player.id, sp, state.ownership));
    buildings.sort((a, b) => (b.buildingCost ?? 0) - (a.buildingCost ?? 0));
    if (buildings.length) return { type: 'sell-building', spaceId: buildings[0].id };
    return { type: 'bankrupt' };
  }

  // Smart: give up the least useful asset, and when one asset alone covers the gap, pick the cheapest such asset.
  const shortfall = debt.amount - player.money;
  const scored = available
    .map(space => ({ space, value: keepValue(space, player, profile, state) }))
    .sort((a, b) => a.value - b.value);
  const loose = scored.filter(x => x.value < 1000);
  if (loose.length) {
    const pick = (loose.find(x => (x.space.mortgage ?? 0) >= shortfall) ?? loose[0]).space;
    return {
      type: 'mortgage', spaceId: pick.id,
      why: why(`ממשכן את ${pick.name.he}, הנכס הכי פחות חשוב לו`, `Mortgaging ${pick.name.en}, its least useful lot`),
    };
  }
  if (scored.length) return { type: 'mortgage', spaceId: scored[0].space.id };
  // Sell the house whose loss costs the least rent for each Zuz it brings back.
  const buildings = board.filter(sp => canSellBuilding(player.id, sp, state.ownership));
  const rentLossPerZuz = (sp: Space) => {
    const h = state.ownership[sp.id]?.houses ?? 0;
    const loss = (sp.rents?.[h] ?? 0) - (sp.rents?.[h - 1] ?? 0);
    return (loss * heatOf(sp, profile)) / Math.max(1, (sp.buildingCost ?? 0) / 2);
  };
  buildings.sort((a, b) => rentLossPerZuz(a) - rentLossPerZuz(b));
  if (buildings.length) return { type: 'sell-building', spaceId: buildings[0].id };
  return { type: 'bankrupt' };
}

function chooseBuild(player: Player, profile: AiProfile, state: AiSnapshot, reserve: number): Space | undefined {
  const eligible = board.filter(sp => sp.buildingCost && canBuild(player.id, sp, state.ownership)
    && player.money >= sp.buildingCost + reserve + profile.buildBuffer);
  if (!eligible.length) return;
  const housesOn = (sp: Space) => state.ownership[sp.id]?.houses ?? 0;
  const rentJumpPerZuz = (sp: Space) => {
    const h = housesOn(sp);
    return ((sp.rents?.[h + 1] ?? 0) - (sp.rents?.[h] ?? 0)) / (sp.buildingCost ?? 1);
  };

  if (profile.build === 'rich-only') {
    return [...eligible].sort((a, b) => (a.buildingCost ?? 0) - (b.buildingCost ?? 0))[0];
  }
  if (profile.build === 'yield') {
    return [...eligible].sort((a, b) => rentJumpPerZuz(b) - rentJumpPerZuz(a))[0];
  }
  // Three houses is where rent jumps most; go past it only with plenty of spare cash.
  const belowThree = eligible.filter(sp => housesOn(sp) < 3);
  const candidates = belowThree.length ? belowThree
    : eligible.filter(sp => player.money >= (sp.buildingCost ?? 0) + reserve + 250);
  const score = (sp: Space) => rentJumpPerZuz(sp) * heatOf(sp, profile);
  return candidates.sort((a, b) => score(b) - score(a))[0];
}

function chooseUnmortgage(player: Player, profile: AiProfile, state: AiSnapshot, reserve: number): Space | undefined {
  const mortgaged = board.filter(sp => state.ownership[sp.id]?.ownerId === player.id
    && state.ownership[sp.id].mortgaged && sp.mortgage
    && player.money > unmortgageCost(sp) + reserve);
  if (!profile.smartUnmortgage) return mortgaged[0];
  return mortgaged.sort((a, b) => keepValue(b, player, profile, state) - keepValue(a, player, profile, state))[0];
}

export function chooseAiAction(state: AiSnapshot): AiAction | null {
  if (state.pendingTrade) return null;
  if (state.phase === 'AUCTION') return chooseAuctionAction(state);
  const player = state.players[state.activePlayerIndex];
  if (!player?.isComputer || player.bankrupt || state.phase === 'GAME_OVER') return null;
  const profile = profileOf(player);
  const reserve = reserveFor(player, state.players, state.ownership);

  if (state.currentCard) return { type: 'dismiss-card' };

  if (state.phase === 'DEBT' && state.debt) return chooseDebtAction(player, profile, state, state.debt);

  if (state.phase === 'WAITING_FOR_ROLL') {
    return player.inJail ? chooseJailAction(player, profile, state, reserve) : { type: 'roll' };
  }

  if (state.phase === 'PROPERTY_DECISION') return choosePurchase(player, profile, state, reserve);

  if (state.phase === 'MANAGEMENT') {
    const unmortgage = chooseUnmortgage(player, profile, state, reserve);
    // A mortgaged lot inside a full set blocks building on the whole set, so smart bots free it first.
    if (unmortgage && profile.smartUnmortgage && ownsGroup(player.id, unmortgage.group, state.ownership)) {
      return {
        type: 'unmortgage', spaceId: unmortgage.id,
        why: why(`פודה את ${unmortgage.name.he} כדי לבנות על הקבוצה`, `Unmortgaging ${unmortgage.name.en} so it can build on the set`),
      };
    }
    const build = chooseBuild(player, profile, state, reserve);
    if (build) {
      const rushing = profile.build === 'three-houses' && (state.ownership[build.id]?.houses ?? 0) < 3;
      return rushing
        ? { type: 'build', spaceId: build.id, why: why(`בונה ב${build.name.he} — עד 3 בתים השכירות קופצת הכי הרבה`, `Building on ${build.name.en} — rent jumps most up to 3 houses`) }
        : { type: 'build', spaceId: build.id };
    }
    if (unmortgage && difficultyOf(player) !== 'easy') return { type: 'unmortgage', spaceId: unmortgage.id };
    if (state.tradeAttemptedTurn?.[player.id] !== (state.turnNumber ?? 1)) {
      const draft = proposeComputerTrade({ ...state, turnNumber: state.turnNumber ?? 1 }, player.id);
      if (draft) return { type: 'offer-trade', draft };
    }
    return { type: 'end' };
  }
  return null;
}
