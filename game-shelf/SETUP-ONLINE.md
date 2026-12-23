# Setting up online play

About 15 minutes, free, and you only do it once. After this, every game on the shelf can be played online, open games
show up for everyone, and the score pad is shared.

You need: a free **Supabase** account (the database), and somewhere to host the site (**Netlify**, **Vercel** or
**GitHub Pages**, all free). The published Claude page can't reach Supabase, so online play needs one of these hosts.

## 1. Make the database (Supabase)
1. Go to supabase.com, sign in, and click **New project**. Any name (for example `game-shelf`), any region close to
   you, and a database password you keep somewhere safe. Wait a minute while it starts.
   - Already have a Supabase project for Pet World? You can use that one instead. Nothing here clashes with it.
2. In the left menu, open **SQL Editor**, click **New query**, paste everything in `supabase/schema.sql`, and click
   **Run**. You should see "Success. No rows returned".
   - Set it up before today? Run the file again. It is safe to rerun, and it adds the open games list.
3. Open **Project Settings** (gear icon). Copy two things:
   - **Project URL** (under **Data API**), like `https://abcdxyz.supabase.co`
   - the **publishable** key (under **API Keys**, starts with `sb_publishable_`). Older projects call it the
     **anon public** key (starts with `eyJ`); either works. This key is meant to be public: the database only lets it
     call the shelf's functions. **Never** use the `sb_secret_` key here.

## 2. Put the keys in the shelf
Open `config.js` at the top of the `game-shelf` folder and fill in the two lines:

```js
supabaseUrl: 'https://abcdxyz.supabase.co',
supabaseAnonKey: 'sb_publishable_...',
```

That one file covers every game on the shelf.

## 3. Put the site online
Pick one:
- **Netlify (easiest):** go to app.netlify.com/drop and drag the whole `game-shelf` folder onto the page. You get a
  link right away. Sign in to keep it.
- **Vercel:** put the folder in a GitHub repo, then on vercel.com click **Add New → Project**, pick the repo,
  framework **Other**, no build command, output directory `.`.
- **GitHub Pages:** put the folder in a repo, then **Settings → Pages → Deploy from branch** (main, root).

## 4. Check it works
1. Open your link on a computer. Pick any game, choose **Online**, then **Create a room**.
2. On a phone, open the same link. The room is pinned on the **Open games** board on the shelf. Tap **Join**.
3. Start the game from the computer (the host). Both screens should show the same board.

If a game says "Online rooms need setup on this site", the keys in `config.js` are missing or mistyped.

## Good to know
- **Private rooms:** untick "List rooms I create here so anyone can join" in a game's Online tab. Friends can still
  join with the code or the invite link.
- **Closing a room:** on the shelf, under Continue playing, "close or leave". The host can close it any time, and anyone in it after
  a day with no moves. It ends for everyone in it.
- **Tidying up:** rooms nobody touches for a week can be cleared with `select arcade_rooms_cleanup();` in the SQL
  Editor. The list already hides waiting rooms after 15 quiet minutes.
- **Pet World:** inside Pet World's Game Room the games use Pet World's own storage instead, and the open games list
  is hidden (everyone there shares the one home room).

## 5. Accounts (sign in to keep your games on every device)
Signing in is optional; everything still works without it. Signed in, your saved games, the online games you're in,
your name and picture, and your seat in online games follow you to every device you sign in on. People sign in with
an email and password; an emailed code is the backup for a forgotten password.

1. **SQL:** run `supabase/schema.sql` again in the SQL Editor (it adds the account tables; safe to rerun).
2. **Passwords without email:** Supabase → **Authentication → Sign In / Providers → Email**. Make sure **Email** is
   enabled, and turn **off** "Confirm email". Then "Create account" signs people straight in and no email is ever
   sent. (Leave it on if you'd rather each new account confirm its email first; that needs step 5.)
3. **Where the email link goes:** Supabase → **Authentication → URL Configuration**. Set **Site URL** to your shelf's
   link (for example `https://game-shelf.mattick-family3.workers.dev/`) and add the same link under **Redirect URLs**.
4. **Put the code in the email** (for "Forgot your password?"): Supabase → **Authentication → Emails → Templates**.
   In **Magic link** and **Confirm signup**, add this line: `Your Game Shelf code: {{ .Token }}`
   (An iPhone home-screen app can't receive the link, so the code is how you get in there.)
5. **Only if you want emails to reach your family** (forgotten passwords, or confirm-email left on): Supabase's
   built-in sender only emails people on your Supabase team, and only 2 an hour. Connect a free sender: Supabase →
   **Authentication → Emails → SMTP Settings**, turn on custom SMTP and fill in the details from your sender.
   **Brevo** (brevo.com, free, no website domain needed: verify your own email as the sender) works well.

Sign in from **You** (your picture, top right of the shelf). Signed in, **Set a password** there adds or changes one.

## 6. "Your turn" alerts
Without any setup, the shelf already marks online games that are waiting on you ("Your turn" on the Continue playing
board, a number in the tab title, and a chime). For notifications on your phone when the shelf is closed:

1. **SQL:** run `supabase/schema.sql` again (it adds the alert tables and switches on `pg_net`, which lets the
   database call the alert function).
2. **The alert function:** Supabase → **Edge Functions → Deploy a new function → Via Editor**. Name it `turn-alert`,
   replace the sample code with everything in `supabase/functions/turn-alert/index.ts`, and click **Deploy**.
   Then open the function's **Details** (or Settings) and turn **off** "Verify JWT" / "Enforce JWT verification"
   (the database calls it with its own secret instead).
3. **Make its keys:** open `https://YOUR-PROJECT.supabase.co/functions/v1/turn-alert?init=1` in your browser. It should
   say "Turn alerts are ready".
4. **Tell the database where it is:** in the SQL Editor, run (with your project's address):
   `select arcade_push_setup('https://YOUR-PROJECT.supabase.co/functions/v1/turn-alert');`
5. **On each device:** open the shelf, tap **You**, then **Turn on alerts**.
   - **iPhone/iPad:** alerts only work from the Home Screen app (iOS 16.4 or later). In Safari tap **Share → Add to
     Home Screen**, open Game Shelf from the Home Screen, sign in (type the code from the email), then turn alerts on.
   - **Computers and Android:** Chrome, Edge and Firefox work in the browser tab.

An alert goes out when an online game has waited on you for 20 seconds, so you don't get pinged while you're already
looking. Tapping it opens that game. Paused games don't alert. To check it: **You → Test it** shows a sample alert.

## 7. Suggestion box
Every game's card and the bar above a game you're playing have a **💡 Suggest** button. Players type an idea (no
name, no sign-in). Ideas wait on the device until the database below is set up, then they send.

To turn it on (about 5 minutes, once):
1. In Supabase, open **SQL editor**, paste all of `supabase/suggestions.sql`, and run it.
2. In a new query, run `select public.arcade_suggest_setup();` and copy the key it shows. This is the **reader key**:
   only you and the weekly reader can read the ideas with it. (Running it again makes a new key and retires the old one.)
3. On GitHub, open the game-shelf repo, then **Settings → Secrets and variables → Actions → New repository secret**.
   Name it `SUGGEST_READER_KEY` and paste the key.

Every Monday morning the **Weekly suggestions** action posts the week's ideas as one issue labelled `suggestions`
(you can also run it by hand from the Actions tab). The weekly review then reads that issue, makes the small fixes
through pull requests the usual way, and lists the bigger ideas for you to decide.

