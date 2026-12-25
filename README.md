# Deluxe Simulator

**Play: https://darshitgadhiya26.github.io/deluxe-simulator/** (for adults, 18+)

A realistic first-person Kathiawadi paan shop for the browser, on phone and computer. Three.js, TypeScript and Vite; no server is needed.

## The two branches
- `main`: the source code
- `gh-pages`: the finished game that GitHub Pages serves. Do not edit it by hand

To publish a change: `npm install`, then `npm run pages`, then put the content of `pages/` on the `gh-pages` branch.

First-person paan-mava shop game set in Kanakiya. Three.js + TypeScript + Vite. Two editions from one source.

    npm install
    npm run dev            # full (18+) edition, http://localhost:5173
    npm run dev:family     # no tobacco
    npm test               # rules, age law, dialogue, settings and Hindi checks
    npm run build          # dist-full/
    npm run build:family   # dist-family/ (stops if any tobacco word is left)

## Change without touching code
- `src/data/dialogue.json`: every Kathiawadi line with Hindi and English subtitles
- `src/data/customers.json`: who comes, patience, what they order (`orders`, and `extra` now and then), how they pay (cash, MojPay, fake screenshot)
- `src/data/config.json`, `basket`: how many different things and how many pieces people buy; `talk`: how often greetings and thanks are said; `visit`: prices in the three shops across the road
- `src/data/products.json`, `src/data/stock.json`: what is sold, prices, wholesale packs; `level` is the shop level that unlocks it
- `src/data/levels.json`: the four shops: cost, respect (આબરૂ) needed, rent, customers a day, extra on a good paan or mavo
- `src/data/config.json`: scoring, starting till, power cuts, Chhotu's pay, how often MojPay is late, how respect rises and falls, how often each way of asking for credit back works
- `src/data/hi.json`: Hindi for the interface
- `src/data/config.json` also holds the bank's loans, how often people call from outside, and `link`: the address that is sent to friends
- `src/core/settings.ts`: starting names for the village, the villages nearby, shops, the advert and the big banner (players change them in Settings, also with a picture of their own)

## Sharing
`src/game/share.ts` makes the pictures, the marksheet and the 12-second film on the player's own device. On a site of your own the phone's share
sheet opens with the picture; inside claude.ai the browser does not allow that, so players press and hold the picture or copy it. A link that ends
in `#exam-87` shows a friend's marks. `node tools/thumb.mjs <url>` makes `public/thumb.jpg`, the picture for the link itself. On your own site also
add `<meta property="og:image" content="https://your-site/thumb.jpg">` to `index.html`.

## Voices
`public/voice/<speaker>.json` holds one short MP3 per sentence. After changing a line, list the sentences with
`tools/voice-list.ts`, make the sound files, and pack them with `tools/voice-pack.py`. A line without a voice stays as a subtitle.
To use your own recordings, replace the matching MP3 before packing.

## Test by playing
    node tools/play.mjs <url> 1280 720 every     # makes and sells every product
    node tools/play.mjs <url> 1280 720 big       # long orders with several pieces
    node tools/play.mjs <url> 844 390 edge       # mistakes, helper, old saves
    node tools/play.mjs <url> 844 390 out        # walking outside, deliveries, the cow, the three shops, the bank, sharing, the exam
    node tools/play.mjs <url> 844 390 grow       # the red book, asking for money back, the wedding, all four shops
    node tools/play.mjs <url> 844 390 moj        # every way a MojPay payment can go
    node tools/play.mjs <url> 390 844 days 4     # four whole days
Add `#dev` to the address for the test hooks, `#all` to start in the AC shop with every product.

## Folders
`core` renderer, sound, music, settings, edition flag · `world` the four shops, street, bank, the three shops across the road (`rooms.ts`), wedding, sky, signs · `people` characters, hands, clothes, animation ·
`game` mava, paan, gathiya, nimbu soda, fire, customers, rules, walking outside, bank visit, shop visits, exam, sharing · `ui` everything drawn over the 3D view · `tools` asset scripts and the auto-player
