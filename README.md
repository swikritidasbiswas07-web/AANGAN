# AANGAN by Team Axiom

Ghar se dur. Ghar ke pyaar se nahi.

A fictional demonstration for Swiggy’s Food for Thought Challenge 2.0. Use only synthetic data. No production integrations or live transactions.

## Start locally

Use Python 3.12 with SQLite 3.38+, Node 22+ and npm. In the extracted directory run

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python main.py
python -m uvicorn main:app --port 3000
```

On Windows activate with .venv\Scripts\activate and install tzdata. Open http://localhost:3000 and http://localhost:3000/docs. The included production dist can be served without rebuilding. Rebuild after frontend edits. The cloud preview also hosts the packaged source at /source.zip. To enable that shortcut locally place a copy of the archive named AANGAN.zip beside main.py.

## Presentation

Choose Sign In and a demo role, or enter a username below with the shared password **aangan**.

| Role | Login | Example |
|---|---|---|
| Family | family | Mita Sen, Kolkata |
| Recipient | recipient | Riya Sen, Bengaluru |
| Kitchen A | kitchen | Bong Bhoj |
| Kitchen B | kitchen2 | Namma Kitchen |
| Kitchen C | kitchen3 | The Spice Room |
| Administrator | admin | Operations and safety |

1. Open Family Recipes, choose Family and open Aloo Posto. Edit Ma's instructions and save. To demonstrate creation instead, create a recipe using Bengali cuisine and Potato, Poppy seeds, Mustard oil, Green chilli and Salt. Use the saved sample for exact reference pricing.
2. Send a Meal to Riya. Match kitchens, compare factors and expand screening results. Keep Bong Bhoj selected. Add a note, consent to sharing and confirm the simulated payment.
3. Switch demo to Kitchen A. Open the newest order. Accept and advance through delivery. Alternatively reject with a reason, then switch to Kitchen B. Substitution requests must be decided by the family before proceeding.
4. Switch to Recipient. Open the delivered meal, read the letter and rate it. Use the separate safety report for an admin review. Switch to Family and open Tiffins to schedule seven or thirty daily meals.
5. Switch to Administrator for analytics, verification and exceptions. Reset demonstration in the footer restores the seed snapshot for everyone and invalidates sessions. Refresh after changes made in other browser windows.

Additional kitchens use kitchen4 through kitchen60. The recipient login represents Riya only. Other saved addresses are delivery profiles without a login.

## Verification

Run npm test with the virtual environment active. The suite uses a temporary database. For a full browser test, run node browser.mjs with a fresh local server and Chromium at /usr/bin/chromium on Linux. The script creates order 501, reloads the page, advances it across roles, submits feedback and checks viewport widths. Use a separate DB path for that server or reset afterwards.

## Architecture

React and custom CSS render the interface. Vite bundles local fonts, Leaflet and Chart.js. The 80 web photographs in public/art come from Pexels and Wikimedia Commons. Keep public/photos.html with the pictures for individual source and license credits. Each of the 60 fictional kitchens has a distinct illustrative photo. The same kitchen or recipe retains its photo when opened in another view. Gatte Ki Sabzi shows its main ingredient, gram flour, and Khatti Dal uses a representative lentil dish. OpenStreetMap supplies optional online map tiles, so offline maps retain the route and labels only. FastAPI serves dist and JSON on one origin. SQLAlchemy manages SQLite connections with parameterised SQL and explicit transactions. Run a single server process. Demo tokens expire in 24 hours or on restart. Demo passwords use PBKDF2 with account-specific salts. One-click logins intentionally allow role switching. Keep this demo private.

main.py seeds the database on first use with random seed 42 and dates relative to the current India date. Set DB to a new filename for a fresh seed. The .seed sibling is the reset snapshot. schema.sql defines users, families, recipients, recipes, kitchens, orders, history, matches, subscriptions, messages, transactions, feedback and complaints. There are 100 households, 120 recipients, 180 recipes, 60 kitchens, 500 orders including 350 plan meals, 50 plans and 250 reviews. Household data is synthetic. Non-demo households have disabled logins.

Ordered recipe details and kitchen capabilities use JSON with SQL views for ingredients, instructions, preferences, expertise, inventory and availability. Orders retain cooking and address snapshots. The subscription_meals view projects daily orders. Recipe deletion hides the original without breaking historical references. Notes and validated media are stored with messages. Keep files below 2.9 MB. Use JPEG, PNG, WebP, MP3, WAV, Ogg or WebM. This is basic format validation without malware scanning.

## Matching and economics

The service radius is 10 km from fictional coordinates. New addresses use their market's sample point. Matching screens status, distance, inventory, diet, capacity and window before ranking. Inventory uses exact ingredient names ignoring case. Zero or missing stock blocks matching. Other values indicate compatibility with the requested ingredient itself. A changed ingredient requires explicit approval and re-screening. Dietary checks use declared terms and a limited ingredient vocabulary. This cannot certify food safety.

KCS weights regional expertise, mean ingredient fit, mean customisation ratings, mean operational history and distance fit by 30%, 25%, 20%, 15% and 10%. Operational observations represent preparation, satisfaction, cancellation avoidance and on-time fulfilment. Distance fit falls linearly to zero at 10 km. Bong Bhoj scores 91.25, Namma Kitchen 82.50 and The Spice Room 74.75. Capacity is per date and window. Rejection preserves the customer's paid price and updates delivery cost. Admin can retry unassigned orders or cancel them.

Edit costs and economics() in main.py to tune quotes. The reference price of ₹179 pays ₹105 to the kitchen, ₹30 for delivery and ₹12 for support and processing. Contribution is ₹32 or 17.9%. Admin totals use delivered orders, repeat rate counts households with multiple deliveries among purchasing households, and on-time is a proxy using estimated travel time within 40 minutes. Scenario inputs are historical or illustrative. Fidelity averages the four middle ratings and scales to 100.

Plans pre-create a fixed cycle with the chosen rotation, without automatic renewal or billing. Pause freezes progress and retains booked slots. Resume preserves the dates. Changes to pending meals reprice and rematch them. The demo clock allows manual advancement of scheduled orders. No background dispatch, actual geocoding, notifications or real payments are involved.

## HTTP API

Use JSON. POST /api/login with {"login":"family","password":"aangan"} returns a string token. Pass the raw token in the Authorization header. GET /api/network is public and GET /api/state returns the current role's filtered data. Interactive route documentation is at /docs. Mutation endpoints below are POST /api/{action}. See test_app.py for executable request sequences.

| Action | Payload |
|---|---|
| recipe, person | Editable fields from a state record. Omit id to create. Ingredient rows are arrays of name, quantity and unit strings. |
| delete | Recipe id |
| match | recipe and recipient IDs, day in YYYY-MM-DD, slot from state, kind Standard, Special, Premium, Weekly or Monthly. Plans include rotation as recipe IDs. Optional kitchen ID. |
| order | Match fields plus kitchen, quoted total, consent true, occasion and message with optional text, gift, image and audio data URLs |
| advance | Order id and current numeric status from 1 through 6 |
| reject, cancel | Order id and reason for rejection. Cancel is admin only. |
| substitute, decide | Order id with item and replacement, then id and approve boolean |
| plan, change | Plan id and status Active, Paused or Cancelled. Change takes an order id and recipe ID. |
| capacity, verify | Kitchen capacity, slots and stock map. Admin verification toggles a kitchen by id. |
| feedback | Order id, six ratings from 1 to 5 and comment |
| report, resolve | Order id with concern or resolution |
| reset | Empty object, admin only |
