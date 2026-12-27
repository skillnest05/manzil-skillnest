# Manzil

A clickable prototype of a goal-first savings planner for first-time earners. You set a price and a date, and it shows whether you can get there, what to change if you can't, and what to do when prices, markets or your job change.

Made by [SKILLNEST](https://skillnest-beige.vercel.app) for PMx 2027, Round 1.

## Try it

Open `index.html` in a browser. There is nothing to install.

- Type or edit a goal, then pick a plan.
- Set off an event, such as a market dip, a rally, a price rise or a job loss, and approve or refuse the change.
- Switch between English and Hindi on the main screens.
- "Who did what" shows which steps are AI, which are fixed rules and which are yours.

## How it's built

Plain HTML, CSS and JavaScript. No framework, backend or database.

| File | What it does |
| --- | --- |
| `index.html` | The finished page. This is the only file you need to deploy |
| `src/engine.js` | The allocation rules and the month-by-month maths |
| `src/manzil.js` | Plans, events and the messages shown to the user |
| `src/screens.js` | The phone screens |
| `src/app.css` | Phone styles |
| `src/page.html` | The page around the phone |
| `src/build.js` | Combines the files above into `index.html` |

After changing anything in `src`, run:

```
node src/build.js
```

## Deploy

On Vercel or Netlify, import this repo. Leave the build command empty and use the repo root as the output folder.

## Good to know

- The allocation engine is real code and runs in the browser. The AI steps (reading speech, prices and news) are scripted in this prototype.
- Assumed returns are 3% a year for savings and 7% for debt funds. They are not forecasts, and nothing here is investment advice.
- This is a student concept. It is not an official Groww product.
