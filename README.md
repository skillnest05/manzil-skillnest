# Manzil

A clickable prototype of a goal-first savings planner for first-time earners. You set a price and a date. It shows whether you can get there, what to change if you can't, and what to do when prices, markets or your job change.

Live: https://manzil-skillnest.vercel.app

Made by [SKILLNEST](https://skillnest-beige.vercel.app) for PMx 2027, Round 1.

## Try it

Open the live link, or open `index.html` in a browser. There is nothing to install.

- Pick one of four people, or type your own goal in English, Hindi or Hinglish.
- Answer a few questions about your pay and emergency fund, and watch the limits on your plan change.
- Pick a plan, then make something happen: a dip, a rally, a price rise, a rate cut, a job loss, a raise or a GST cut.
- Compare "On this plan" with "All in shares, on a tip" for the same market move.
- Paste a tip, such as "stay invested for more upside" or "just take a loan", and see what it would do to your goal if it's right, and if it's wrong.
- Press "Make the AI write a wrong number" and see it get blocked.

## The rules

1. Price the goal on its date.
2. Set a personal floor for savings: 10%, plus 10 points if pay varies, plus 20 with no emergency fund.
3. Use the least risk that works: all savings, then savings and debt funds. The plan must still work if debt funds earn 0.5 points less than expected.
4. If neither works, ask the user to pay more, wait or buy something cheaper. Never add risk to close a gap, and never move a date the user said is fixed.
5. Shares only if the user asks, inside a time limit and a "repair limit": what they could add back after a 40% fall.
6. Move everything to savings over the last three months. Nothing moves without approval.

## Files

Plain HTML, CSS and JavaScript. No framework, backend or database.

| File | What it does |
| --- | --- |
| `index.html` | The finished page. This is the only file you need to deploy |
| `src/engine.js` | The allocation rules and the month-by-month maths |
| `src/plans.js` | Plans, events, tip checks and the words shown to the user |
| `src/reader.js` | Reads a goal or a tip, and the number lock |
| `src/screens.js`, `src/app.css` | The phone screens and their styles |
| `src/page.html`, `src/app.js` | The page around the phone |
| `src/build.js` | Combines the files above into `index.html` |

After changing anything in `src`, run `node src/build.js`.

## Tests

```
node test/stress.test.js        # random goals, every event and screen, both languages
node test/reader.test.js -v     # 40 goal sentences, including ones the reader can't handle, plus dates and tips
node test/backtest.js           # Aarav's plan on real prices since 2007 (needs the internet)
```

The reader gets 28 of the 40 sentences fully right. It handles tidy English, Hinglish and Hindi, and none of the other languages or loose everyday speech. That is the part a language model would do in the real product.

The backtest uses fund prices published by AMFI (through mfapi.in) and Nifty 50 levels from Yahoo Finance. Start months overlap, dividends and taxes are left out, and past results don't predict future ones.

## Deploy

On Vercel or Netlify, import this repo. Leave the build command empty and use the repo root as the output folder.

## Good to know

- The engine, the reader and the number lock are real code and run in the browser. In this prototype a rule-based reader and pre-written drafts stand in for a language model. Prices, news and rate changes are examples.
- Voice input uses the browser's own speech service, where there is one.
- The loan tip assumes 12% interest a year. That is our own figure.
- Assumed returns are 3% a year for savings and 7% for debt funds. They are not forecasts, and nothing here is investment advice.
- This is a student concept. It is not an official Groww product.
