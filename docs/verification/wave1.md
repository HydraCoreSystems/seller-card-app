# Retention wave one: verification record

## Baseline (origin main 686ce65, before any change)
Typecheck clean. Lint 5 errors and 1 warning (already there). Tests 460 passed. One early run showed 1 failed of 460 and was not captured. Nine later reruns all passed 460. Treated as one unexplained flake.

## This branch
Typecheck clean. Lint 5 errors and 1 warning, the same ones. Tests 491 passed of 491 in 35 files.

New or changed test files: `entitlement.test.ts` (Play states, pending never grants, failure messages, terms, Android Pro list), `profilePersistence.test.tsx` (profile survives close and reopen, one field edit, older profile, prints on a card), `twoKindsOfSale.test.ts` (plant sale in Commons and a nonplant sale, announcement, arrival order, alternates, no tie state, checkout words), `paywallProof.test.ts`, `saleSheet.test.ts` (general and Commons sheets, other headings, columns named in the error), `demo.test.ts`, plus wording updates in the cards, checkout, chase, invoice, season, backup, resume, rundown and variant tests.

## Android bundle
`android-bundle-run-12.txt`: first real run. Signature verified, all string scans passed, the package line was a false negative in the checking script (the manifest is packed, so the name sits next to a length byte). Script fixed. Run 13 (same code, fixed script) ended RESULT: CLEAR with package found, signature verified, versionCode 13 and every string scan passing. The permission list in run 13's file is cut to prefixes by the script. The full list is in run 12's file (camera, internet, billing, biometric, vibrate, network state, external storage read and write, media picker, dump). The version name is not read by the script yet. Neither run proves the real phone behavior.

## What no check here can prove
Everything on a real phone. See the report for what each one needs.
