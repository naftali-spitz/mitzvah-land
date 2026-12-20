import { useEffect } from "react";
import { playSfx, setSfxVolume, type SfxName } from "../audio/sfx";
import { board } from "../data/board";
import { UX } from "../data/ux";
import { useGameStore } from "../store/gameStore";
import type { Transaction } from "../types/game";

/** Which effect a money transfer should make, if any. */
export function soundForTransaction(t: Transaction): SfxName | undefined {
  const en = t.reason.en;
  if (en === UX.goSalary.en) return "passStart";
  if (en === UX.jackpot.en) return "jackpot";
  if (en.startsWith("Auction win")) return "gavel";
  if (en.startsWith("Property purchase")) return "purchase";
  if (en.startsWith("Mortgage")) return "mortgage";
  const space = t.propertyId ? board.find((s) => s.id === t.propertyId) : undefined;
  if (space && t.from !== "BANK" && t.to !== "BANK" && space.type !== "simcha") return "coin";
  if (en === board.find((s) => s.type === "bonus")?.name.en) return "shabbat";
  if (en === board.find((s) => s.type === "simcha")?.name.en) return "simcha";
  if (/tzedakah/i.test(en)) return "tzedakah";
  return undefined;
}

/** Listens to the game and plays a sound for each notable event. Renders nothing. */
export function SoundDirector() {
  const volume = useGameStore((s) => s.settings.volume);
  useEffect(() => setSfxVolume(volume ?? 0.8), [volume]);

  useEffect(
    () =>
      useGameStore.subscribe((s, prev) => {
        const on = s.settings.sound;
        if (!on || !s.started) return;
        const play = (name: SfxName) => playSfx(name, on);

        if (s.phase === "GAME_OVER" && prev.phase !== "GAME_OVER") {
          play("victory");
          return;
        }

        const seen = new Set(prev.transactionQueue.map((t) => t.id));
        for (const t of s.transactionQueue) {
          if (seen.has(t.id)) continue;
          const sound = soundForTransaction(t);
          if (sound) play(sound);
        }

        for (const p of s.players) {
          const old = prev.players.find((x) => x.id === p.id);
          if (!old) continue;
          if (p.bankrupt && !old.bankrupt) play("bankrupt");
          else if (p.inJail && !old.inJail) play("traffic");
        }

        if (s.auction && prev.auction && s.auction.highestBid > prev.auction.highestBid) play("bid");
        if (s.pendingTrade && !prev.pendingTrade) play("tradeOffer");

        const active = s.players[s.activePlayerIndex];
        if (
          s.activePlayerIndex !== prev.activePlayerIndex &&
          active && !active.isComputer && s.phase === "WAITING_FOR_ROLL"
        ) play("yourTurn");
      }),
    [],
  );
  return null;
}
