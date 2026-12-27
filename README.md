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

With the live AI model on, you can type a goal or a tip in other Indian languages too. The page says whether it is on.

## The rules

1. Price the goal on its date.
2. Set a personal floor for savings: 10%, plus 10 points if pay varies, plus 20 with no emergency fund.
3. Use the least risk that works: all savings, then savings and debt funds. The plan must still work if debt funds earn 0.5 points less than expected.
4. If neither works, ask the user to pay more, wait or buy something cheaper. Never add risk to close a gap, and never move a date the user said is fixed.
5. Shares only if the user asks, inside a time limit and a "repair limit": what they could add back after a 40% fall.
6. Move everything to savings over the last three months. Nothing moves without approval.

## Files

Plain HTML, CSS and JavaScript, with one small server function for the AI model. No framework or database.

| File | What it does |
| --- | --- |
| `index.html` | The finished page. It works on its own, without the AI model |
| `api/ai.js` | The server function that calls the AI model |
| `src/engine.js` | The allocation rules and the month-by-month maths |
| `src/plans.js` | Plans, events, tip checks and the words shown to the user |
| `src/reader.js` | The number lock, and the backup rules that read a goal or a tip |
| `src/screens.js`, `src/app.css` | The phone screens and their styles |
| `src/page.html`, `src/app.js` | The page around the phone |
| `src/build.js` | Combines the files above into `index.html` |

After changing anything in `src`, run `node src/build.js`.

## The live AI model

The model has three jobs: read a goal, read a tip, and write the update after an event. It never picks a split, a date or an amount.

- **Reading.** For every value it finds, it must copy the words that value came from. If those words aren't in the message, or the value is out of range, the value is dropped and the user is asked.
- **Writing.** Numbers are swapped for names such as `{money1}` before the text is sent, so the model never sees them. The number lock then stops any draft that has a digit, a number in words, a missing name or an unknown name. The lock checks numbers. It can't tell whether the wording is good.
- **Backup.** If the model is off, slow, or its draft is blocked, fixed rules and pre-written messages take over.

The model is Google's Gemini. To turn it on, create a key in Google AI Studio, add it to the Vercel project as an environment variable named `GEMINI_API_KEY`, and redeploy. Never put the key in the code. `MANZIL_MODEL` changes the model. The default is `gemini-3.5-flash-lite`, a small, fast one.

**Privacy.** What people type is sent to Google to be read. This code doesn't store or log it, and asks Google not to store it. On Google's free tier, though, Google may use the text to improve its products and people may review it. So the free tier is for this demo with made-up details only. A real product needs the paid tier, where Google says content isn't used that way.

The function takes requests only from its own page, limits their length, and slows down heavy use. The free tier also has its own limits. When they run out, the backup rules take over.

## Tests

```
node test/api.test.js           # the server function and the number lock, with a stand-in model
node test/live.test.js https://manzil-skillnest.vercel.app goals   # the real model: goals, tips or write
node test/stress.test.js        # random goals, every event and screen, both languages
node test/reader.test.js -v     # 40 goal sentences, including ones the reader can't handle, plus dates and tips
node test/backtest.js           # Aarav's plan on real prices since 2007 (needs the internet)
```

The backup rules get 28 of the 40 sentences fully right. They handle tidy English, Hinglish and Hindi, and none of the other languages or loose everyday speech. That is the part the AI model is for.

On the live site on 27 December 2026, `gemini-3.5-flash-lite` got 37 of the same 40 fully right, including all 8 in other languages. It got two dates wrong ("next Diwali" and "next April") and missed one monthly amount. We wrote these sentences ourselves, so real users will be harder to read.

The backtest uses fund prices published by AMFI (through mfapi.in) and Nifty 50 levels from Yahoo Finance. Start months overlap, dividends and taxes are left out, and past results don't predict future ones.

## Deploy

On Vercel, import this repo. Leave the build command empty and use the repo root as the output folder. On other hosts the page works without the AI model.

## Good to know

- The engine, the backup reader and the number lock run in the browser. When the AI model is off, the backup rules and pre-written messages stand in for it. Prices, news and rate changes are examples.
- Voice input uses the browser's own speech service, where there is one.
- The loan tip assumes 12% interest a year. That is our own figure.
- Assumed returns are 3% a year for savings and 7% for debt funds. They are not forecasts, and nothing here is investment advice.
- This is a student concept. It is not an official Groww product.
