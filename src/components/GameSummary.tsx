import { useState } from "react";
import { board } from "../data/board";
import { gameScore } from "../engine/rules";
import { useGameStore } from "../store/gameStore";
import { emptyStats, type Lang, type Player, type PlayerStats } from "../types/game";
import { Money, ui } from "./ui";

const W = 560;
const H = 210;
const PAD = { top: 12, right: 92, bottom: 26, left: 46 };

function niceMax(value: number) {
  const step = value > 8000 ? 2000 : value > 3000 ? 1000 : 500;
  return Math.max(step, Math.ceil(value / step) * step);
}

/** Net worth of every player after each round, with a hover readout. */
function WorthChart({ players, history, lang }: { players: Player[]; history: Record<string, number>[]; lang: Lang }) {
  const [hover, setHover] = useState<number | null>(null);
  if (history.length < 2) return null;
  const max = niceMax(Math.max(...history.flatMap((row) => players.map((p) => row[p.id] ?? 0))));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / (history.length - 1)) * plotW;
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];

  // End labels: sort by final value and push apart so they never overlap.
  const ends = players
    .map((p) => ({ p, y: y(history[history.length - 1][p.id] ?? 0) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 14);

  const onMove = (event: React.MouseEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    setHover(Math.round(ratio * (history.length - 1)));
  };
  const hoverRow = hover === null ? undefined : history[hover];

  return (
    <figure className="worth-chart">
      <figcaption>{ui("שווי לאורך המשחק", "Net worth through the game", lang)}</figcaption>
      <div className="worth-legend">
        {players.map((p) => (
          <span key={p.id}><i style={{ background: p.color }} />{p.token} {p.name}</span>
        ))}
      </div>
      <div className="worth-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ui("גרף שווי השחקנים לפי סיבוב", "Players' net worth by round", lang)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="grid" />
              <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="axis">{t.toLocaleString()}</text>
            </g>
          ))}
          <text x={PAD.left} y={H - 6} className="axis">{ui("התחלה", "Start", lang)}</text>
          <text x={W - PAD.right} y={H - 6} textAnchor="end" className="axis">
            {ui(`סיבוב ${history.length - 1}`, `Round ${history.length - 1}`, lang)}
          </text>
          {players.map((p) => (
            <polyline
              key={p.id}
              fill="none"
              stroke={p.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={history.map((row, i) => `${x(i)},${y(row[p.id] ?? 0)}`).join(" ")}
            />
          ))}
          {ends.map(({ p, y: ly }) => (
            <text key={p.id} x={W - PAD.right + 8} y={ly + 4} className="end-label">
              {p.token} {p.name}
            </text>
          ))}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} className="crosshair" />
              {players.map((p) => (
                <circle key={p.id} cx={x(hover)} cy={y(hoverRow?.[p.id] ?? 0)} r={4} fill={p.color} stroke="#fffaf0" strokeWidth={2} />
              ))}
            </g>
          )}
          <rect
            x={PAD.left} y={PAD.top} width={plotW} height={plotH}
            fill="transparent" onMouseMove={onMove} onMouseLeave={() => setHover(null)}
          />
        </svg>
        {hover !== null && hoverRow && (
          <div className="worth-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
            <b>{hover === 0 ? ui("התחלה", "Start", lang) : ui(`סיבוב ${hover}`, `Round ${hover}`, lang)}</b>
            {[...players].sort((a, b) => (hoverRow[b.id] ?? 0) - (hoverRow[a.id] ?? 0)).map((p) => (
              <span key={p.id}><i style={{ background: p.color }} />{p.name} <Money value={hoverRow[p.id] ?? 0} /></span>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}

/** Awards, a net-worth graph and a table of everyone's numbers for the winner screen. */
export function GameSummary() {
  const s = useGameStore();
  const lang = s.lang;
  const statsOf = (id: string): PlayerStats => s.stats?.[id] ?? emptyStats();
  const finalWorth = (p: Player) => (p.bankrupt ? 0 : gameScore(p, s.ownership));
  const ranked = [...s.players].sort((a, b) => finalWorth(b) - finalWorth(a));
  const best = <K extends keyof PlayerStats>(key: K) => {
    const top = [...s.players].sort((a, b) => statsOf(b.id)[key] - statsOf(a.id)[key])[0];
    return top && statsOf(top.id)[key] > 0 ? top : undefined;
  };
  const bestLot = Object.entries(s.propertyRent ?? {}).sort((a, b) => b[1] - a[1])[0];
  const bestSpace = bestLot && board.find((sp) => sp.id === bestLot[0]);
  const landlord = best("rentCollected");
  const giver = best("tzedakah");
  const builder = best("housesBuilt");

  const awards = [
    bestSpace && { icon: "🏆", title: ui("הנכס הכי משתלם", "Best property", lang), who: ui(bestSpace.name.he, bestSpace.name.en, lang), value: bestLot![1] },
    landlord && { icon: "🔑", title: ui("בעל הבית של המשחק", "Top landlord", lang), who: landlord.name, value: statsOf(landlord.id).rentCollected },
    builder && { icon: "🏗", title: ui("הבנאי", "Top builder", lang), who: builder.name, count: `${statsOf(builder.id).housesBuilt} ${ui("בתים", "houses", lang)}` },
    giver && { icon: "💝", title: ui("לב הזהב", "Biggest heart", lang), who: giver.name, value: statsOf(giver.id).tzedakah, note: ui("צדקה", "tzedakah", lang) },
  ].filter(Boolean) as { icon: string; title: string; who: string; value?: number; count?: string; note?: string }[];

  const cols: { key: keyof PlayerStats; he: string; en: string; money?: boolean }[] = [
    { key: "rentCollected", he: "שכירות שנגבתה", en: "Rent in", money: true },
    { key: "rentPaid", he: "שכירות ששולמה", en: "Rent out", money: true },
    { key: "bought", he: "נכסים שנקנו", en: "Bought" },
    { key: "housesBuilt", he: "בתים", en: "Houses" },
    { key: "timesInTraffic", he: "פקקים", en: "Traffic" },
    { key: "tzedakah", he: "צדקה", en: "Tzedakah", money: true },
  ];

  return (
    <section className="game-summary">
      {awards.length > 0 && (
        <div className="awards">
          {awards.map((a) => (
            <div key={a.title} className="award">
              <span className="award-icon" aria-hidden="true">{a.icon}</span>
              <small>{a.title}</small>
              <b>{a.who}</b>
              {a.value !== undefined ? <span><Money value={a.value} />{a.note ? ` ${a.note}` : ""}</span> : <span>{a.count}</span>}
            </div>
          ))}
        </div>
      )}
      <WorthChart players={s.players} history={s.worthHistory ?? []} lang={lang} />
      <table className="summary-table">
        <thead>
          <tr>
            <th>{ui("שחקן", "Player", lang)}</th>
            <th>{ui("שווי", "Net worth", lang)}</th>
            {cols.map((c) => <th key={c.key}>{ui(c.he, c.en, lang)}</th>)}
          </tr>
        </thead>
        <tbody>
          {ranked.map((p) => (
            <tr key={p.id} className={p.id === s.winnerId ? "winner-row" : p.bankrupt ? "out-row" : ""}>
              <td><i style={{ background: p.color }} />{p.token} {p.name}</td>
              <td>{p.bankrupt ? ui("פשט רגל", "Bankrupt", lang) : <Money value={finalWorth(p)} />}</td>
              {cols.map((c) => (
                <td key={c.key}>{c.money ? <Money value={statsOf(p.id)[c.key]} /> : statsOf(p.id)[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
