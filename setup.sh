#!/usr/bin/env bash
# Run this INSIDE the Sprite, from the project folder:
#   bash setup.sh             asks for a passcode, time zone and demo mode
#   bash setup.sh --auto      asks nothing: random passcode, Cairo time, demo on
#   bash setup.sh --passcode  shows the saved passcode
set -euo pipefail
cd "$(dirname "$0")"
command -v sprite-env >/dev/null || { echo "sprite-env not found. Run this inside your Sprite."; exit 1; }
DATA="$HOME/.auntie-tinsel"; mkdir -p "$DATA"; chmod 700 "$DATA"
saved() { node -e 'try{console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).passcode||"")}catch{console.log("")}' "$DATA/config.json"; }
if [ "${1:-}" = "--passcode" ]; then saved; exit 0; fi

echo "Checking connectors..."
for c in deepgram openrouter; do
  match=$(sprite-env connectors find "$c" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).match)}catch{console.log("unknown")}})') || match=unknown
  echo "  $c: $match"
  [ "$match" = connected ] || { echo "Add the $c connector in the Fly.io dashboard, allow this Sprite, then run setup again."; exit 1; }
done

if [ "${1:-}" = "--auto" ]; then
  PASS=$(saved); ZONE=${TIMEZONE:-Africa/Cairo}; DEMO=y
  [ -n "$PASS" ] || PASS="tinsel-$(node -p 'require("crypto").randomBytes(5).toString("hex")')"
else
  read -rsp "Choose a passcode for Auntie's web page (8+ characters): " PASS; echo
  [ "${#PASS}" -ge 8 ] || { echo "Too short."; exit 1; }
  read -rp "Your time zone [Africa/Cairo]: " ZONE; ZONE=${ZONE:-Africa/Cairo}
  read -rp "Turn on demo mode (logs why she asks)? [y/N]: " DEMO
fi

PASS="$PASS" ZONE="$ZONE" DEMO="$DEMO" DATA="$DATA" node -e '
const fs=require("fs"),f=process.env.DATA+"/config.json",e=process.env;
new Intl.DateTimeFormat("en",{timeZone:e.ZONE});
const c=fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):{};
Object.assign(c,{passcode:e.PASS,timezone:e.ZONE,demo:/^y/i.test(e.DEMO)?"1":""});
fs.writeFileSync(f,JSON.stringify(c,null,2),{mode:0o600});'

node check.js
sprite-env services delete auntie >/dev/null 2>&1 || true
sprite-env services create auntie --cmd "$(command -v node)" --args "$PWD/server.js" --dir "$PWD" --env "DATA_DIR=$DATA" --http-port 8080
# Wait for this exact version, not an older one that is still shutting down.
WANT="ok $(node server.js --build)"
for i in $(seq 1 20); do
  if [ "$(curl -fsS http://localhost:8080/healthz 2>/dev/null)" = "$WANT" ]; then echo "Auntie is up."; break; fi
  # Sometimes the old Auntie keeps running after the service is replaced. Stop her; the service starts the new one.
  if [ "$i" = 6 ]; then echo "The old Auntie is still up. Restarting her."; pkill -f "$PWD/[s]erver.js" || true; fi
  [ "$i" -lt 20 ] || { echo "The new Auntie did not start. Recent log:"; tail -n 30 /.sprite/logs/services/auntie.log || true; exit 1; }
  sleep 1
done
echo "Schedule command to use:  $(command -v node) $PWD/nag.js"
