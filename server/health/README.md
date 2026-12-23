# Orrery Health — setup guide (placeholders, no code yet)

A private health dashboard in the Orrery look: **VITALS · SLEEP · ACTIVITY · WORKOUT · DIET**, from the Fitbit Air
through the Google Health API, at `health.sol.lan` behind a login. Decision D18 (proposed); plan in
`docs/roadmap/roadmap.md` → Orrery Health. Nothing here runs yet: this folder holds the guide and example files with
**made-up data**, so the steps can be done ahead of the code.

## Rules (from the brief)

- **The repository is public.** The OAuth client file, tokens, `plan.json` and the health history never go in git.
  `.gitignore` blocks them; only the files in `examples/` (fake data) are committed.
- **Never paste a token, client secret or password in a chat.** They go straight into files on jupiter.
- **Never on Orrery Home** (it has no login). Health has its own page and its own login.
- **Not the old Fitbit Web API** (shut down in November 2026): the Google Health API only, read-only scopes.
- A day without data is **no data**, never 0, and stays out of averages.

## Where things will live on jupiter

| Path | What | In git? |
|---|---|---|
| `/opt/orrery/health/secrets/client.json` | the Desktop OAuth client (downloaded in step 1) | never |
| `/opt/orrery/health/secrets/token.json` | the login, written by the first sign-in | never |
| `/opt/orrery/health/plan.json` | your goal, training week and diet routine (step 4) | never |
| `/opt/orrery/health/data/` | the history the dashboard keeps (one file per day) | never |
| `/opt/orrery/health/.env` | login and settings for the stack (step 5) | never |

The folders are created by hand on jupiter, like `/opt/orrery/settings` was: owner `root`, mode `700` for
`secrets/`. Each file has a twin in `examples/` that shows its shape with fake values.

## Step 1 — Google Cloud project and the Health API

1. Open <https://console.cloud.google.com/> with the Google account the Fitbit Air is linked to.
2. Create a project, for example **orrery-health** (top bar → project list → *New project*).
3. *APIs & Services → Library*: search **Google Health API** and **Enable** it.
4. *APIs & Services → OAuth consent screen*: user type **External**, app name **Orrery Health**, your e-mail as
   support and developer contact. Add only the **read-only** Health scopes the API lists for: heart rate, HRV,
   SpO2, breathing rate, sleep, activity (steps, calories, active zone minutes, exercises) and nutrition.
5. *APIs & Services → Credentials → Create credentials → OAuth client ID*, type **Desktop app**, name
   **orrery-health-desktop**. **Download JSON.** Keep the file on your computer for now; don't open it in a chat or
   commit it anywhere.

## Step 2 — publish the app ("In production")

*OAuth consent screen → Publishing status → Publish app.* In **Testing**, Google ends the login after **7 days**
and the dashboard would stop getting data. For an app only you use, Google may show an "unverified app" screen at
sign-in: that's expected, continue with your own account.

## Step 3 — check the data with `ghealth`

Google's own command-line tool: <https://github.com/Google-Health-API/google-health-cli>. Install it and sign in as
its README describes, using the client file from step 1. Then ask it for a few days of data and check that real
Fitbit Air values come back for:

- [ ] heart rate (resting) · [ ] HRV · [ ] SpO2 · [ ] breathing rate
- [ ] sleep (time asleep, stages)
- [ ] steps · [ ] calories · [ ] active zone minutes · [ ] exercises
- [ ] meals / nutrition (only if you log them)

Note which ones come back empty: the dashboard will show those panels as NO.SIGNAL instead of inventing values.
Data appears only after the band has synced to the phone, so try after a sync.

## Step 4 — your plan (`plan.json`)

Copy `examples/plan.example.json` to `/opt/orrery/health/plan.json` and replace the fake values with yours:

- **goal**: what you're working towards, with a target and a date if you have them;
- **training week**: which days, what kind of session, how long;
- **equipment**: what you have (home, gym, nothing);
- **diet**: the meals of a normal day, and **foods to avoid** (allergies, things you don't eat).

The goal, days, equipment and foods aren't secret: you can also just tell them to Claude and the file is written
for you. The file itself still stays out of git.

## Step 5 — move the files to jupiter

From the computer where you downloaded the client file (the address is jupiter's):

```sh
ssh root@192.168.1.41 'mkdir -p /opt/orrery/health/secrets /opt/orrery/health/data && chmod 700 /opt/orrery/health/secrets'
scp ~/Downloads/client_secret_*.json root@192.168.1.41:/opt/orrery/health/secrets/client.json
scp plan.json root@192.168.1.41:/opt/orrery/health/plan.json
```

Then copy `examples/.env.example` to `/opt/orrery/health/.env` on jupiter and fill it in there (an editor over
ssh, or as Portainer stack variables), never in the repository.

## Step 6 — tell Claude it's ready

Say which of the step 3 checkboxes came back with data. The next part is the build plan (stack, sign-in flow,
panels), shown to you for an OK before any code is written.

## Files here

| File | What |
|---|---|
| `examples/plan.example.json` | the shape of `plan.json`, with a made-up person's plan |
| `examples/day.example.json` | the shape of one stored day of history, made-up values, with a missing reading |
| `examples/.env.example` | the stack's settings, names only (values left empty) |
