import { it } from 'vitest';
import { useGameStore } from '../src/store/gameStore';
import { chooseAiAction } from '../src/engine/ai';
import { netWorth } from '../src/engine/rules';
import type { AiDifficulty } from '../src/types/game';
import { AI_PROFILES } from '../src/engine/aiProfile';
// Optional: SIM_OVERRIDE='{"expert":{"bidFactor":1.2}}' tries profile changes without editing code.
const overrides: Partial<Record<AiDifficulty, object>> = JSON.parse(process.env.SIM_OVERRIDE ?? '{}');
for (const [level, values] of Object.entries(overrides)) Object.assign(AI_PROFILES[level as AiDifficulty], values);

const LEVELS: AiDifficulty[] = ['easy', 'medium', 'hard', 'expert'];
const GAMES = Number(process.env.SIM_GAMES ?? 240);
// Only runs through `npm run simulate` (or with SIM_GAMES set), never as part of `npm test`.
const enabled = process.env.npm_lifecycle_event === 'simulate' || !!process.env.SIM_GAMES;
const MAX_TURNS = 600;
const PERMS: AiDifficulty[][] = [];
const perm = (rest: AiDifficulty[], acc: AiDifficulty[]) => { if (!rest.length) PERMS.push(acc); rest.forEach((x, i) => perm(rest.filter((_, j) => j !== i), [...acc, x])); };
perm(LEVELS, []);

/**
 * Bot league: plays full games between one Easy, Medium, Hard and Expert bot,
 * cycling through every seating order, and reports how often each level wins.
 */
it.skipIf(!enabled)('bot league', async () => {
  const wins: Record<string, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  const firstOut: Record<string, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  let finished = 0, turnsTotal = 0;
  for (let g = 0; g < GAMES; g++) {
    localStorage.clear();
    const order = PERMS[g % PERMS.length];
    const st = useGameStore.getState();
    st.resetGame();
    st.newGame(order.map((lvl, i) => ({ name: lvl, token: ['🍞','🍷','🍎','🫒'][i], color: '#000', isComputer: true, aiDifficulty: lvl })));
    let steps = 0; let out: string | undefined;
    while (steps++ < 200000) {
      const s = useGameStore.getState();
      if (s.transactionQueue.length) s.dismissTransaction();
      if (s.phase === 'GAME_OVER' || s.turnNumber > MAX_TURNS) break;
      if (!out) { const b = s.players.find(p => p.bankrupt); if (b) out = b.aiDifficulty; }
      if (s.phase === 'MOVING') { s.stepMove(true); continue; }
      if (s.phase === 'RESOLVING') { s.resolveCurrentSpace(); continue; }
      if (s.pendingTrade) { s.respondToTrade(false); continue; }
      const a = chooseAiAction(s);
      if (!a) throw new Error('stuck in ' + s.phase);
      switch (a.type) {
        case 'roll': s.rollDice(); break;
        case 'pay-jail': s.payJailFine(); break;
        case 'use-card': s.useGetOutCard(); break;
        case 'buy': s.buyPendingProperty(); break;
        case 'auction': s.startAuction(); break;
        case 'bid': s.bidAuction(a.playerId, a.amount ?? 0); break;
        case 'pass': s.passAuction(a.playerId); break;
        case 'finish-auction': s.finishAuction(); break;
        case 'dismiss-card': s.dismissCard(); break;
        case 'settle': s.settleDebt(); break;
        case 'bankrupt': s.declareBankruptcy(); break;
        case 'mortgage': s.mortgage(a.spaceId); break;
        case 'sell-building': s.sellBuilding(a.spaceId); break;
        case 'build': s.build(a.spaceId); break;
        case 'unmortgage': s.unmortgage(a.spaceId); break;
        case 'offer-trade': s.proposeTrade(a.draft); break;
        case 'end': s.endTurn(); break;
      }
    }
    const s = useGameStore.getState();
    turnsTotal += s.turnNumber;
    let winner = s.players.find(p => p.id === s.winnerId);
    if (winner) finished++;
    else winner = [...s.players].filter(p => !p.bankrupt).sort((a, b) => netWorth(b, s.ownership) - netWorth(a, s.ownership))[0];
    wins[winner!.aiDifficulty!]++;
    if (out) firstOut[out]++;
  }
  const summary = { games: GAMES, finished, avgTurns: Math.round(turnsTotal / GAMES), wins, firstOut };
  const lines = LEVELS.map(l => `${l.padEnd(7)} wins ${String(wins[l]).padStart(4)} (${Math.round(wins[l] / GAMES * 100)}%)   first bankrupt ${firstOut[l]}`);
  const report = `\nBot league: ${GAMES} games, ${finished} played to the end, ~${summary.avgTurns} turns each\n${lines.join('\n')}\n`;
  process.stdout.write(report);
  if (process.env.SIM_OUT) (await import('node:fs')).appendFileSync(process.env.SIM_OUT, (process.env.SIM_TAG ?? '') + ' ' + JSON.stringify(summary) + '\n');
}, 3_000_000);
