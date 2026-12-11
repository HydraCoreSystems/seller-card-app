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
  say "Self signed upload key, so a PKIX chain warning is expected. Play checks the key at upload."
else
  say "SIGNATURE DID NOT VERIFY"; FAIL=1
fi
say ""
say "== Manifest (read from the finished bundle) =="
MF="$WORK/manifest-fields.txt"
python3 "$(dirname "$0")/read-aab-manifest.py" "$AAB" > "$MF" || { say "COULD NOT READ THE MANIFEST"; FAIL=1; }
sed 's/^/  /' "$MF"
PKG=com.gatheringmoss.sellercard
if grep -qx "package=$PKG" "$MF"; then say "package: $PKG (matches)"; else say "package is not $PKG"; FAIL=1; fi
WANT_VERSION="$(node -p "require('./app.json').expo.version" 2>/dev/null || true)"
if [ -n "$WANT_VERSION" ] && grep -qx "versionName=$WANT_VERSION" "$MF"; then say "versionName: $WANT_VERSION (manifest matches app.json)"; else say "versionName does not match app.json ($WANT_VERSION)"; FAIL=1; fi
CODE="$(sed -n 's/^versionCode=//p' "$MF")"
python3 "$(dirname "$0")/read-aab-manifest.py" "$AAB" --full > "${AAB%.aab}.manifest.txt" 2>/dev/null && say "Full manifest saved beside the bundle as $(basename "${AAB%.aab}").manifest.txt"
for blocked in USE_BIOMETRIC USE_FINGERPRINT VIBRATE; do
  if grep -q "android.permission.$blocked" "$MF"; then say "FAIL  permission present that this app does not use: $blocked"; FAIL=1; else say "PASS  permission absent: $blocked"; fi
done
if grep -qx "allowBackup=false" "$MF"; then say "PASS  allowBackup is false, so Android does not copy app data to a Google account on its own"; else say "FAIL  allowBackup is not false"; FAIL=1; fi
say "versionCode in the manifest: ${CODE:-none}"
if [ -z "$CODE" ]; then FAIL=1; fi
if [ -n "${GITHUB_RUN_NUMBER:-}" ]; then
  if [ "$CODE" = "$GITHUB_RUN_NUMBER" ]; then say "versionCode matches the build run number ($GITHUB_RUN_NUMBER)"; else say "versionCode $CODE does not match run number $GITHUB_RUN_NUMBER"; FAIL=1; fi
fi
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
