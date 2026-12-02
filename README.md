# Premier Lowball

A private, browser-based Premier League rare-answer duel for two players. This is an independent game, not an official Lowball clone or Premier League product.

## Get a public link (recommended)

1. Create a new repository on GitHub (private is fine if you authorize Render). Upload all the contents of this folder, including the `public` directory. Do not upload just the ZIP file.
2. Open https://dashboard.render.com/web/new and connect the repository. Choose Node as the runtime, **Free** as the instance type if available, `npm install` as the build command and `npm start` as the start command. The included `render.yaml` also supports a Render Blueprint deployment.
3. After deployment, open the HTTPS `onrender.com` address assigned to the service. Create a match, select the number of rounds and time limit, then copy the private invite link and send it to your friend. They can join from any modern browser.

Render instructions: https://render.com/docs/web-services . Free services may sleep when inactive and restart; rooms are held only in memory, so a restart clears them. No database, API key, account system, or external JavaScript library is needed for the game itself. Keep the service at one instance because rooms are stored in process memory.

## Run on your computer

Install Node.js 18+ (https://nodejs.org/), open a terminal in this folder, and run:

```sh
npm start
```

Open http://localhost:3000. To test locally, join in a private/incognito window or a different browser so each player has a separate session. For separate devices on the same network, use the host computer's LAN address and allow port 3000 through its firewall. A localhost link is not accessible from another computer over the Internet; use public hosting as above for remote play.

## Rules

- Host picks 5, 7 or 10 rounds and a 20, 30, 45 or 60 second timer.
- Both players see the same prompt and submit one free-text answer privately. No speed bonus.
- A correct answer is worth 0–75 points based on the curated rarity order; the most obscure answer scores zero. A wrong or blank answer costs 100. Low total wins; equal scores are a draw.
- Both answers are revealed when both players lock in or time expires. Both players must click next to continue. Host can start a rematch; new matches avoid questions already used in the room until the bank needs to reset.
- Accents, common aliases, unique surnames of four or more characters, and uniquely matching one-character typos of sufficiently long answers are accepted. Exact full names are safest.
- Question bank: 50 historical prompts through 2023/24. Scores are editorial approximations, not actual response frequency or the original Lowball scoring. Some prompts have only three valid answers. Sources are linked on reveal. The answer bank is manually curated, not a comprehensive live player database.

## Tests

```sh
npm test
```

Automated tests cover all accepted canonical answers, aliases, invalid answers, independent room sessions, room capacity, authentication, hidden answers, repeat-submission protection, a five-round match and rematch. The browser JavaScript was syntax-checked; a full browser test could not be completed in the creation environment because its browser blocked localhost access. Public deployment has not been tested.

## Files

- `server.js`: Node HTTP server, room management, authoritative scoring and countdowns.
- `questions.js`: 50 editable prompts with accepted names, aliases, scores and reference links.
- `public/index.html`: responsive game UI; HTML, CSS and vanilla JavaScript.
- `test.js`: integration tests.
- `render.yaml`: optional Render deployment configuration.

## References

- Premier League Golden Boot winners: https://www.premierleague.com/en/news/1206108/premier-league-golden-boot-award-winners-and-top-scorers
- Premier League Golden Glove winners: https://www.premierleague.com/en/news/3980036
- Premier League Player of the Season winners: https://www.premierleague.com/en/news/3489431
- Premier League history: https://www.premierleague.com/en/premier-league-explained
- Historical league tables: https://www.premierleague.com/en/tables
- Historical club participation: https://www.myfootballfacts.com/premier-league/all-time-premier-league/tables-stats/all-time-premier-league-teams/
- 100-goal club: https://en.wikipedia.org/wiki/List_of_footballers_with_100_or_more_Premier_League_goals
