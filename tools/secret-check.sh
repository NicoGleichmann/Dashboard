#!/usr/bin/env bash
# Bricht ab, wenn private Daten oder Zugangsdaten im Repo liegen. Läuft lokal und vor jedem Deployment.
set -u
cd "$(dirname "$0")/.."
fehler=0
treffer() { echo "GEFUNDEN: $1"; fehler=1; }

# Private Dateien dürfen nicht eingecheckt sein
for f in budget.json private; do
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && treffer "eingecheckte private Datei: $f"
done
git ls-files | grep -E '(^|/)budget\.json$|\.private\.json$|(^|/)\.env' && treffer "private Datei im Index"

# Muster für Zugangsdaten (Beispiele/Platzhalter mit … sind erlaubt)
muster=(
  'script\.google\.com/macros/s/[A-Za-z0-9_-]{20,}'          # echte Apps-Script-URL
  '(secret|ntn)_[A-Za-z0-9]{30,}'                            # Notion-Token
  'calendar\.google\.com/calendar/ical/[^ "]*/private-'      # privater iCal-Link
  'AIza[0-9A-Za-z_-]{35}'                                    # Google-API-Key
  'gh[pousr]_[A-Za-z0-9]{30,}'                               # GitHub-Token
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
)
for m in "${muster[@]}"; do
  out=$(git ls-files -z | grep -zv '^tools/secret-check.sh$' | xargs -0 grep -nE -- "$m" 2>/dev/null)
  [ -n "$out" ] && treffer "Muster $m"$'\n'"$out"
done

[ $fehler -eq 0 ] && echo "Secret-Check: nichts gefunden." || echo "Secret-Check: FEHLGESCHLAGEN"
exit $fehler
