export type Lang = "he" | "en" | "bi";
export type Group =
  | "brown"
  | "lightblue"
  | "pink"
  | "orange"
  | "red"
  | "yellow"
  | "green"
  | "blue";
export type SpaceType =
  | "start"
  | "property"
  | "station"
  | "utility"
  | "mazal"
  | "good"
  | "tax"
  | "bonus"
  | "simcha"
  | "jail"
  | "free"
  | "go-jail";
export type GamePhase =
  | "SETUP"
  | "WAITING_FOR_ROLL"
  | "ROLLING"
  | "MOVING"
  | "RESOLVING"
  | "PROPERTY_DECISION"
  | "AUCTION"
  | "DEBT"
  | "MANAGEMENT"
  | "GAME_OVER";

export interface Localized {
  he: string;
  en: string;
}
export interface Space {
  id: string;
  index: number;
  type: SpaceType;
  name: Localized;
  subtitle?: Localized;
  group?: Group;
  price?: number;
  rents?: number[];
  mortgage?: number;
  buildingCost?: number;
  tax?: number;
  /** Paid to the player who lands on a "bonus" square. */
  bonus?: number;
  /** Paid to the lander by each other player on a "simcha" square. */
  gift?: number;
  /** A short fact about the place, shown on its card. */
  fact?: Localized;
}
export type AiDifficulty = 'easy' | 'medium' | 'hard' | 'expert';
export interface Player {
  isComputer?: boolean;
  aiDifficulty?: AiDifficulty;
  id: string;
  name: string;
  token: string;
  color: string;
  money: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  bankrupt: boolean;
  getOutCards: number;
}
export interface Ownership {
  ownerId: string;
  mortgaged: boolean;
  houses: number;
}
export type CardEffect =
  | { type: "money"; amount: number }
  | { type: "each"; amount: number }
  | { type: "move"; to: number; collectStart?: boolean }
  | { type: "back"; spaces: number }
  | { type: "jail" }
  | { type: "getout" }
  | { type: "repairs"; house: number; hotel: number }
  /** Giving tzedakah: the money goes to the Free Parking jackpot, or to the player with the least money. */
  | { type: "tzedakah"; amount: number };
export interface Card {
  id: string;
  deck: "mazal" | "good";
  text: Localized;
  effect: CardEffect;
  /** A short fact about the mitzvah or idea on the card. */
  fact?: Localized;
}
export interface LogEntry {
  id: string;
  text: string; // Legacy save compatibility
  he?: string;
  en?: string;
}
export type TransactionParty = string | "BANK";
export interface Transaction {
  id: string;
  from: TransactionParty;
  to: TransactionParty;
  amount: number;
  reason: Localized;
  propertyId?: string;
}
export interface Debt {
  amount: number;
  creditorId?: string;
  reason: string;
}
export interface AuctionState {
  spaceId: string;
  highestBid: number;
  highestBidderId?: string;
  passed: string[];
}
export interface TradeDraft {
  targetId: string;
  offerPropertyId?: string;
  requestPropertyId?: string;
  offerCash: number;
  requestCash: number;
}

/** Running totals for the end-of-game summary. */
export interface PlayerStats {
  rentCollected: number;
  rentPaid: number;
  bought: number;
  housesBuilt: number;
  timesInTraffic: number;
  cardsDrawn: number;
  laps: number;
  tzedakah: number;
}
export const emptyStats = (): PlayerStats => ({
  rentCollected: 0, rentPaid: 0, bought: 0, housesBuilt: 0,
  timesInTraffic: 0, cardsDrawn: 0, laps: 0, tzedakah: 0,
});
