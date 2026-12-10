#!/usr/bin/env bash
# Checks a finished, signed Android bundle (.aab) and writes the result as plain text.
# Usage: scripts/check-android-bundle.sh path/to/bundle.aab > check.txt
# Exits 1 when any forbidden string is found, the signature does not verify, or the package is wrong.
set -u
AAB="$1"
FAIL=0
WORK="$(mktemp -d)"
unzip -q "$AAB" -d "$WORK"
say() { printf '%s\n' "$*"; }
say "Bundle: $(basename "$AAB")"
say "Size bytes: $(stat -c %s "$AAB")"
say "SHA256: $(sha256sum "$AAB" | cut -d' ' -f1)"
say ""
say "== Signature =="
if jarsigner -verify -verbose -certs "$AAB" > "$WORK/sig.txt" 2>&1 && grep -q "jar verified" "$WORK/sig.txt"; then
  say "jar verified"
  grep -m1 "Signed by" "$WORK/sig.txt" || true
  grep -m1 "X.509" "$WORK/sig.txt" || true
else
  say "SIGNATURE DID NOT VERIFY"; FAIL=1
fi
say ""
say "== Manifest =="
MANIFEST="$WORK/base/manifest/AndroidManifest.xml"
strings -n 4 "$MANIFEST" > "$WORK/manifest.txt"
PKG=com.gatheringmoss.sellercard
if grep -qF "$PKG" "$WORK/manifest.txt"; then say "package: $PKG (found)"; else say "package $PKG NOT FOUND"; FAIL=1; fi
say "version strings and permissions in the manifest:"
grep -aoE "[0-9]+\.[0-9]+\.[0-9]+|android\.permission\.|com\.android\.vending|com\.google\.android" "$WORK/manifest.txt" | sort -u | sed 's/^/  /'
WANT_VERSION="$(node -p "require('./app.json').expo.version" 2>/dev/null || true)"
if [ -n "$WANT_VERSION" ] && grep -aqF "$WANT_VERSION" "$WORK/manifest.txt"; then say "versionName: $WANT_VERSION (found in the manifest, matches app.json)"; else say "versionName $WANT_VERSION NOT FOUND in the manifest"; FAIL=1; fi
say "versionCode, from the build: ${GITHUB_RUN_NUMBER:-unknown}"
say ""
say "== String scans over the code and the app bundle =="
scan() { # label, pattern, expect (absent|present)
  local label="$1" pat="$2" want="$3" hits
  hits=$(grep -rlaiE "$pat" "$WORK/base" 2>/dev/null | head -3 | tr '\n' ' ')
  if [ "$want" = absent ]; then
    if [ -z "$hits" ]; then say "PASS  absent:  $label"; else say "FAIL  found:   $label in $hits"; FAIL=1; fi
  else
    if [ -n "$hits" ]; then say "PASS  present: $label"; else say "FAIL  missing: $label"; FAIL=1; fi
  fi
}
scan "SprigList" "SprigList" absent
scan "the old paywall sentence saying Pro is sold in the iPhone and iPad app only" "sold in the iPhone and iPad app" absent
scan "tie box wording" "Tie box|it.s a tie|tied claims" absent
scan "seller call wording" "seller.s call|Your call|Seller pick" absent
# The names are split so this script does not itself contain what it looks for.
V1="APP_"; V2="VARIANT"; V3="phil-"; V4="variant"
scan "test variant name" "${V1}${V2}|${V3}${V4}|PHIL_${V2}" absent
scan "Play product id monthly" "com.gatheringmoss.sellercard.pro.monthly" present
scan "Play product id annual" "com.gatheringmoss.sellercard.pro.annual" present
scan "arrival order wording" "arrival|arrived" present
rm -rf "$WORK"
say ""
if [ "$FAIL" = 0 ]; then say "RESULT: CLEAR"; else say "RESULT: NOT CLEAR"; fi
exit $FAIL
