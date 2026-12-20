import { board } from '../data/board';
import { groupSpaces } from './rules';
import { heatOf, profileOf, stationSpaces } from './aiProfile';
import type { Ownership, Player, Space, TradeDraft } from '../types/game';

export interface TradeSnapshot {
  players: Player[];
  ownership: Record<string, Ownership>;
  turnNumber: number;
  tradeCooldowns?: Record<string, number>;
}

export interface PendingTrade {
  initiatorId: string;
  draft: TradeDraft;
}

const reserve = (player: Player): number => profileOf(player).tradeReserve;
/** Extra value of owning 0–4 transport hubs together. */
const STATION_SYNERGY = [0, 0, 30, 90, 180];

export function tradableSpace(id: string | undefined, ownerId: string, own: Record<string, Ownership>): Space | undefined {
  if (!id) return undefined;
  const space = board.find(s => s.id === id);
  const o = own[id];
  if (!space || !space.price || !o || o.ownerId !== ownerId || o.mortgaged || o.houses > 0) return;
  // A color set cannot be traded while ANY lot in that set has buildings.
  if (space.type === 'property' && space.group &&
      groupSpaces(space.group).some(s => (own[s.id]?.houses ?? 0) > 0)) return;
  return space;
}

export function validateTrade(s: TradeSnapshot, fromId: string, d: TradeDraft): string | undefined {
  const from = s.players.find(p => p.id === fromId && !p.bankrupt);
  const to = s.players.find(p => p.id === d.targetId && !p.bankrupt);
  if (!from || !to || from.id === to.id) return 'Invalid trade partner';
  if (![d.offerCash, d.requestCash].every(n => Number.isSafeInteger(n) && n >= 0)) return 'Invalid cash amount';
  if (d.offerCash > from.money || d.requestCash > to.money) return 'Not enough cash';
  if (!d.offerPropertyId && !d.requestPropertyId && !d.offerCash && !d.requestCash) return 'Empty trade';
  if (d.offerPropertyId && !tradableSpace(d.offerPropertyId, from.id, s.ownership)) return 'Offered property cannot be traded';
  if (d.requestPropertyId && !tradableSpace(d.requestPropertyId, to.id, s.ownership)) return 'Requested property cannot be traded';
  if (d.offerPropertyId && d.offerPropertyId === d.requestPropertyId) return 'Invalid property exchange';
  return;
}

export function afterTradeOwnership(s: TradeSnapshot, fromId: string, d: TradeDraft): Record<string, Ownership> {
  const result = { ...s.ownership };
  if (d.offerPropertyId) result[d.offerPropertyId] = { ...result[d.offerPropertyId], ownerId: d.targetId };
  if (d.requestPropertyId) result[d.requestPropertyId] = { ...result[d.requestPropertyId], ownerId: fromId };
  return result;
}

function portfolio(player: Player, own: Record<string, Ownership>): number {
  const profile = profileOf(player);
  let total = 0;
  for (const space of board) {
    const o = own[space.id];
    if (o?.ownerId === player.id) total += (space.price ?? 0) * heatOf(space, profile);
  }
  const groups = new Set(board.filter(s => s.group).map(s => s.group!));
  for (const group of groups) {
    const properties = groupSpaces(group);
    const count = properties.filter(s => own[s.id]?.ownerId === player.id).length;
    const price = properties.reduce((sum, sp) => sum + (sp.price ?? 0), 0);
    if (count) total += price * profile.setProgress * (count / properties.length) ** 2;
    if (count === properties.length) total += price * profile.setBonus * heatOf(properties[0], profile);
  }
  const stations = stationSpaces().filter(s => own[s.id]?.ownerId === player.id).length;
  total += STATION_SYNERGY[stations] * (profile.landingAware ? 1 : 0.6);
  return total;
}

export function tradeBenefit(s: TradeSnapshot, fromId: string, d: TradeDraft, playerId: string): number {
  const player = s.players.find(p => p.id === playerId);
  if (!player) return -Infinity;
  const after = afterTradeOwnership(s, fromId, d);
  const cash = playerId === fromId
    ? d.requestCash - d.offerCash
    : d.offerCash - d.requestCash;
  let benefit = portfolio(player, after) - portfolio(player, s.ownership) + cash;
  const otherId = playerId === fromId ? d.targetId : fromId;
  const other = s.players.find(p => p.id === otherId);
  // Difficult opponents account for the threat of creating a rival monopoly.
  if (other) {
    const groups = new Set(board.filter(sp => sp.group).map(sp => sp.group!));
    for (const group of groups) {
      const spaces = groupSpaces(group);
      const before = spaces.every(sp => s.ownership[sp.id]?.ownerId === otherId);
      const now = spaces.every(sp => after[sp.id]?.ownerId === otherId);
      if (!before && now) {
        const price = spaces.reduce((sum, sp) => sum + (sp.price ?? 0), 0);
        benefit -= price * profileOf(player).rivalSetPenalty;
      }
    }
  }
  return benefit;
}

export function computerAcceptsTrade(s: TradeSnapshot, fromId: string, d: TradeDraft): boolean {
  if (validateTrade(s, fromId, d)) return false;
  const computer = s.players.find(p => p.id === d.targetId);
  if (!computer?.isComputer) return false;
  const benefit = tradeBenefit(s, fromId, d, computer.id);
  const profile = profileOf(computer);
  const fromBot = s.players.find(p => p.id === fromId)?.isComputer;
  return benefit >= (fromBot ? profile.tradeTolerance : profile.humanTradeTolerance) && computer.money - d.requestCash + d.offerCash >= 0;
}

/** Cooldown keys that stop bots from flooding a human with trade offers. */
export const offerPairKey = (botId: string, humanId: string) => `offer:${botId}:${humanId}`;
export const offerToKey = (humanId: string) => `offer-to:${humanId}`;

/** True when a bot may send a trade offer to this human now. */
export function mayOfferToHuman(s: TradeSnapshot, botId: string, humanId: string): boolean {
  const cooldown = s.tradeCooldowns ?? {};
  const alive = s.players.filter(p => !p.bankrupt).length;
  const sinceThisBot = s.turnNumber - (cooldown[offerPairKey(botId, humanId)] ?? -1000);
  const sinceAnyBot = s.turnNumber - (cooldown[offerToKey(humanId)] ?? -1000);
  // Each bot waits about four rounds; all bots together send at most one offer every two rounds.
  return sinceThisBot >= alive * 4 && sinceAnyBot >= alive * 2;
}

export function tradeKey(fromId: string, d: TradeDraft): string {
  return [fromId, d.targetId, d.requestPropertyId ?? '', d.offerPropertyId ?? ''].join(':');
}

export function proposeComputerTrade(s: TradeSnapshot, botId: string): TradeDraft | undefined {
  const bot = s.players.find(p => p.id === botId && p.isComputer && !p.bankrupt);
  if (!bot) return;
  const ownProperties = board.filter(sp => tradableSpace(sp.id, botId, s.ownership));
  const profile = profileOf(bot);
  const sets: Space[][] = [...new Set(ownProperties.filter(sp => sp.group).map(sp => sp.group!))].map(g => groupSpaces(g));
  // Expert bots also collect transport hubs, which pay more the more of them you own.
  if (profile.tradesStations && stationSpaces().some(sp => s.ownership[sp.id]?.ownerId === botId)) sets.push(stationSpaces());
  const candidates: { draft: TradeDraft; score: number }[] = [];
  const cooldown = s.tradeCooldowns ?? {};
  const otherPlayers = s.players.filter(p => !p.bankrupt && p.id !== botId);
  for (const spaces of sets) {
    const ownedCount = spaces.filter(sp => s.ownership[sp.id]?.ownerId === botId).length;
    if (!ownedCount || ownedCount === spaces.length) continue;
    for (const requested of spaces) {
      const target = otherPlayers.find(p => s.ownership[requested.id]?.ownerId === p.id);
      if (!target || !tradableSpace(requested.id, target.id, s.ownership)) continue;
      if (!target.isComputer && !mayOfferToHuman(s, botId, target.id)) continue;
      const choices: (Space | undefined)[] = [undefined, ...ownProperties.filter(sp => !spaces.some(x => x.id === sp.id))];
      for (const offer of choices) {
        // Cash offers and exchanges are both considered; preserve money for building.
        const price = requested.price ?? 0;
        const cashAmounts = offer ? [0, Math.round(price * .3), Math.round(price * .65)]
          : [Math.round(price * 1.05), Math.round(price * 1.25), Math.round(price * 1.55), Math.round(price * 1.85)];
        for (const rawCash of cashAmounts) {
          const cash = Math.ceil(rawCash / 10) * 10;
          if (cash + reserve(bot) > bot.money) continue;
          const draft: TradeDraft = { targetId: target.id, offerPropertyId: offer?.id, requestPropertyId: requested.id, offerCash: cash, requestCash: 0 };
          if (validateTrade(s, botId, draft)) continue;
          if (s.turnNumber - (cooldown[tradeKey(botId, draft)] ?? -1000) < otherPlayers.length * 3) continue;
          const benefit = tradeBenefit(s, botId, draft, bot.id);
          if (benefit < profile.tradeMinBenefit) continue;
          if (target.isComputer && !computerAcceptsTrade(s, botId, draft)) continue;
          // Prefer deals that complete a set, then smaller payments, while still helping the seller.
          const finishesSet = ownedCount === spaces.length - 1 ? 110 : 0;
          // Stronger bots prefer deals that help the other side least.
          const partnerGain = profile.tradeEnvy ? Math.max(0, tradeBenefit(s, botId, draft, target.id)) : 0;
          const score = benefit + finishesSet + (target.isComputer ? 35 : 0) - cash * 0.02 - profile.tradeEnvy * partnerGain;
          candidates.push({ draft, score });
        }
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.draft;
}
