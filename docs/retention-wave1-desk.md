# Retention wave one: what the desk needs

Branch `retention-wave1`. Nothing here has been entered in any console. Every value below is for the desk to enter by hand. Prices are not changed by this work.

## 1. Google Play subscription products

The app asks Google Play for these two product identifiers. They match the Apple identifiers on purpose.

| Plan | Subscription product ID | Suggested base plan ID | Billing period | Price (unchanged, from the Apple record) |
|---|---|---|---|---|
| Monthly | `com.gatheringmoss.sellercard.pro.monthly` | `monthly-auto` | 1 month, auto renewing | $7.99 |
| Annual | `com.gatheringmoss.sellercard.pro.annual` | `annual-auto` | 1 year, auto renewing | $59.99 |

Annual free trial: add one offer to the annual base plan, new customers only, a 7 day free trial phase. The app shows trial words only when Google Play returns that offer for the person looking at the screen. If the desk leaves the offer out, the paywall simply shows no trial.

No record verifies what is currently set up in Play Console for these products or their prices. Check what exists before creating anything. Price changes are Phil's call and this work proposes none.

Package name: `com.gatheringmoss.sellercard`.

## 2. How the app treats a Play purchase

1. Pro turns on only when Google Play reports a purchase in the purchased state. A pending purchase never turns Pro on, and the seller is told the purchase is waiting for approval and they are not charged yet.
2. The app acknowledges each paid purchase itself. Google refunds a purchase that is not acknowledged within 3 days, so this matters. It happens on the first answer from Play after the purchase, and again on every later check if the first try failed.
3. Google does not send an end date, so the app keeps Pro for 3 days after the last time Play confirmed the subscription. That covers a phone with no signal. After that, with no confirmation, Pro turns off.
4. Restore works on a fresh install: Restore purchases asks Google Play for what the signed in Google account owns.
5. Manage subscription opens the Play subscriptions page for the product.
6. Every failure message says whether the person was charged.
7. The Pro list on Android leaves out Drive backup, because backup is built for iPhone and iPad only. It comes back to the Android list when Android backup ships (wave two).
8. There is no local switch that gives Pro. A store build has no way to turn it on except a real store answer.

## 3. Play Console steps for the desk, in order

1. Monetize, Subscriptions: create the two products above, add the base plans, set the prices to the current Apple matching amounts, activate them.
2. Add the 7 day free trial offer to the annual base plan.
3. Add the tester Google accounts as License testers (Settings, License testing) so purchases on the test track cost nothing and renew quickly.
4. Upload the new bundle to the closed test track and add the testers.
5. Read the check output (section 6) before uploading.

## 4. Corrected store listing copy (draft, not published)

The old listing in `store/play-listing.md` is stale. It uses the old name SprigList and says "Made for plant sellers". This is the draft for the desk to review.

App name (30 characters at most): `Skrybix: Sale Claims Helper`

Short description (80 characters at most):

> Know who claimed first, who paid, and who still owes. For anyone selling.

Full description:

> Sale night, without the mess.
>
> Skrybix is a light helper for anyone who sells in Facebook groups: vintage, handmade, clothing, collectibles, plants, anything. Save your seller details once, add what you are selling, and get every card ready to paste. When the comments roll in, it lists the claims in the order they arrived. When the sale is over, it helps you collect.
>
> WHO CLAIMED FIRST, SETTLED
> Paste the comment thread and Skrybix lists the claims on every lot in the order they arrived. The first claim wins and everyone behind it waits as an alternate, in order. No ties, and nothing for you to judge. The rundown shows each winner, who is next in line, every buyer's total, and the questions still waiting on an answer.
>
> SECOND CHANCE
> When a winner does not pay inside the window you set, offer the item to the next in line at the same price with one tap. The message is written for you.
>
> THE MONEY CHASE
> Every buyer still owing has a polite reminder ready to copy or send, with their items, their total, your shipping and your payment handles filled in. Mark them paid and the list gets shorter.
>
> SALE TOTALS
> Items sold, money taken, shipping collected and what is still owed, by week, month and season. One tap makes a clean file for your tax preparer or your own spreadsheet.
>
> CARDS AND PHOTOS
> Your announcement and every item's card, built from your saved profile so you never type your shipping or payment terms again. Photos get a slim stamp with your name and the date. Your original photos are never changed.
>
> THE SALE SHEET
> Rather type your items at a keyboard? Get a blank Sale Sheet, fill it in Google Sheets or Excel, and bring it back. Your own spreadsheet works too if it has Item name and Price columns. Any row that cannot be read is pointed out before anything changes.
>
> LEFTOVERS AND BUYER MEMORY
> Unclaimed and unpaid items gather into one list, ready to relist in a tap. Returning buyers are recognized, and you can keep a short note on each.
>
> SKRYBIX PRO
> A checkout form for your winners, a rundown that follows each one to paid and shipped, a printable packing list, a label file, profit totals and invoices. Monthly or annual, managed in Google Play. Cancel any time in Google Play.
>
> YOUR DATA STAYS ON YOUR PHONE
> No account, no sign in. Your items, sales and records live on your phone.
>
> YOU STAY IN CHARGE
> Skrybix gets everything ready. You post it yourself, in your own words, where you choose.
>
> Try the sample sale first: one tap shows every screen full, with made up names, and nothing you do there is saved.
>
> Plant sellers: the Commons Market format is still here, with grower numbers and market listings.

Notes for the desk: this copy was not checked against the app name Play Console currently holds, or the trademark status of the name. The Pro sentence names no price on purpose, so a price change never makes the listing wrong.

## 5. Screenshot shot list (new set needed)

Every shot uses made up names and the general sample sale, not plants, except shot 9.

1. Welcome screen with the sample sale beside setup (wave two, so skip until it ships).
2. Sale builder with three mixed items: a Pyrex bowl, a wool scarf, a brass candlestick pair.
3. Announcement card for that sale.
4. Photo with the name and date stamp, on a non plant item.
5. Claim tracker: lot 1 shows Jada Winslow as winner with Marcus Bell waiting as alternate, in arrival order. No tie box, no seller call buttons.
6. Pro rundown: winners by lot and what each buyer owes.
7. Packing view.
8. Paywall: monthly first, the three outcomes, the sample rundown proof.
9. Commons Market format with plants, as one example of a format.

## 6. Stale assets to remove or retake

1. `store/screenshots-ios/04-claim-tracker-tie-*`: shows a tie box and seller call buttons. Violates the arrival order rule. Retake.
2. `store/screenshots-duo/04-claim-tracker-tie-*`: same problem. Retake.
3. `store/screenshots-ios` and `store/screenshots-duo`, shots 01, 02, 03, 05, 06, 07: made before the general seller wording and the new paywall. Plant names and plant wording throughout. Retake the set.
4. `store/screenshots-*/harness/harness-data.patch`: builds the tie demo data. Do not reuse.
5. `store/play-listing.md`: SprigList name, plant only copy. Replace with section 4.
6. Apple App Store text: not in this repo. If it says plants only, it needs the same correction. The iOS build 6 that is waiting for review is not touched by this branch.
7. The Feature Suggestions form title still says SprigList. It is Phil's form, so the app link stays. Rename it in Google Forms when convenient.

## 7. What the desk must supply to finish proof

1. An Android phone (name and Android version) and the live Play build identity (version name and version code) for the tester report check.
2. The two Play subscription products created and active, plus a license tester account, for the purchase and restore run.
