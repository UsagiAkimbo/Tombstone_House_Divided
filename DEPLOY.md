# Tombstone: House Divided · putting it online

Tombstone: House Divided is single-player and runs entirely in the browser. It has no game server, no accounts and
no network traffic, so **it needs Vercel only. Railway is not needed.**

Only the `web/` folder goes online. `src/`, `tools/`, `package.json` and `node_modules/` stay on your PC
(they are the source and the build tools; the page doesn't need them).

## Vercel (the page)

**Option A, from GitHub**
1. Push this folder to a GitHub repository (private or public; nothing in it is secret).
2. On vercel.com: Add New > Project > import the repository.
3. In the import screen set **Root Directory** to `web`.
   Framework Preset: **Other**. Leave Build Command and Output Directory empty (the page is already built).
4. Deploy. The game is at `https://<project-name>.vercel.app`.

**Option B, from your PC with the Vercel CLI**
1. `npm i -g vercel`, then `vercel login`.
2. `cd web` and run `vercel` (preview) or `vercel --prod` (live). Answer "Other" / no build command.

`web/vercel.json` adds the security headers (content security policy, nosniff, frame protection).
No environment variables are needed.

## After you change the game
Rebuild before deploying, so `web/game.js` matches `src/`:

    npm install
    npm run build

Then push (Option A) or run `vercel --prod` again in `web/` (Option B).

## Good to know
- 4.0 shows a crash screen with a Copy details button instead of freezing. Players can paste those details to you; nothing is sent anywhere by itself.
- Saves live in each player's browser (localStorage). Players can edit their own saves; that only
  affects their own single-player game, so it isn't a risk to anyone else.
- The page can't be shown inside another site's frame. To embed it in Simgentic, change
  `frame-ancestors 'self'` in `web/vercel.json` to `frame-ancestors 'self' https://YOUR-SIMGENTIC-DOMAIN`
  and remove the `X-Frame-Options` line.
