# ארץ המצוות | Mitzvah Land

A polished local browser property-trading game for Jewish/Orthodox families and friends, themed around real Israeli places, mitzvot and familiar family-life humor. No account, server or database is required.

## Run
```bash
npm install
npm run dev
```
Open the local URL Vite prints in the terminal.

## Production build
```bash
npm run build
npm run preview
```

## Tests
```bash
npm test
```

## Stack
React + TypeScript + Vite + Zustand + Framer Motion + CSS/SVG. Game state is saved in localStorage under `mitzvah-land-save`.

## Included gameplay
- 40-space classic board structure
- 22 properties, 4 transport hubs, 2 utilities
- purchasing and auctions
- rent / complete group rent / houses / guest-house level
- mortgages and unmortgaging
- hot-seat player trades
- Traffic (jail), doubles and three-doubles rule
- 24 Mazal Tov + 24 Good Deeds cards, each with a short fact; mitzvot always earn, only everyday hassles cost
- house rules: starting cash, Start bonus, double on Start, jackpot, game length
- end-of-game awards, net-worth graph and stats
- debt resolution and bankruptcy
- last-player-standing winner screen
- Hebrew, English and bilingual modes
- local autosave
- game activity log and in-game rule guide

## Install as an app
`npm run build && npm run preview`, open it in Chrome or Edge, and click **Install as app** on the setup screen (or the install icon in the address bar). After the first visit the game works with no internet.

## Computer players
Each computer seat has one of four levels (set in `src/engine/aiProfile.ts`):

| Level | How it plays |
|---|---|
| Easy | Keeps a big cash cushion, bids low, never pays to leave Traffic, builds only when rich, accepts generous trades |
| Medium | Values set progress, builds where rent per Zuz is best, pays to leave Traffic when it has spare cash |
| Hard | Keeps cash for the worst rent on the board, buys/bids to block rival sets, knows orange and red are landed on most, rushes to 3 houses, stays in Traffic late in the game, raises debt money with the least damage |
| Expert | Everything Hard does, but bids harder, keeps a reserve that grows with board danger, trades for transport hubs, and offers deals that help the other side least |

During the game each bot shows its level next to its name, and explains notable moves under the dice (also saved in the game history), e.g. "Buying Mea Shearim to stop Dina completing the set". Bots send a human at most one trade offer every two rounds between them, and each bot waits about four rounds between offers. Hard and Expert are generous in trades with other bots but strict with human offers.

In a 960-game bot league on the current board the win rates were about Easy 6%, Medium 27%, Hard 33%, Expert 33%.

`npm run simulate` plays a league of Easy/Medium/Hard/Expert bots in every seating order and prints how often each level wins (`SIM_GAMES=960 npm run simulate` for more games).

## Architecture
- `src/data/` — board and card content
- `src/engine/` — pure rule calculations
- `src/store/` — game state machine / actions
- `src/components/` — board, setup, dialogs and game UI

See `CUSTOMIZATION.md` for editing properties, cards, currency, tokens and theme.

## Notes
The project deliberately has no remote image/font/sound dependency, so it can run fully offline after dependencies are installed. Sound effects are lightweight WebAudio cues. Visual landmarks are original CSS/SVG scenery rather than copied Monopoly artwork.
