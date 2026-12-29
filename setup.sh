#!/usr/bin/env bash
# Run this INSIDE the Sprite, from the project folder: bash setup.sh
set -euo pipefail
cd "$(dirname "$0")"
command -v sprite-env >/dev/null || { echo "sprite-env not found. Run this inside your Sprite."; exit 1; }
DATA="$HOME/.auntie-tinsel"; mkdir -p "$DATA"; chmod 700 "$DATA"

echo "Checking connectors..."
for c in deepgram openrouter; do
  match=$(sprite-env connectors find "$c" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).match)}catch{console.log("unknown")}})') || match=unknown
  echo "  $c: $match"
  [ "$match" = connected ] || { echo "Add the $c connector in the Fly.io dashboard, allow this Sprite, then run setup again."; exit 1; }
done

read -rsp "Choose a passcode for Auntie's web page (8+ characters): " PASS; echo
[ "${#PASS}" -ge 8 ] || { echo "Too short."; exit 1; }
read -rp "Your time zone [Africa/Cairo]: " ZONE; ZONE=${ZONE:-Africa/Cairo}
read -rp "Turn on demo mode (adds a 'skip to tomorrow' button)? [y/N]: " DEMO

PASS="$PASS" ZONE="$ZONE" DEMO="$DEMO" DATA="$DATA" node -e '
const fs=require("fs"),f=process.env.DATA+"/config.json",e=process.env;
new Intl.DateTimeFormat("en",{timeZone:e.ZONE});
const c=fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):{};
Object.assign(c,{passcode:e.PASS,timezone:e.ZONE,demo:/^y/i.test(e.DEMO)?"1":""});
fs.writeFileSync(f,JSON.stringify(c,null,2),{mode:0o600});'

node check.js
sprite-env services delete auntie >/dev/null 2>&1 || true
sprite-env services create auntie --cmd "$(command -v node)" --args "$PWD/server.js" --dir "$PWD" --http-port 8080
sleep 2
curl -fsS http://localhost:8080/healthz >/dev/null && echo "Auntie is up."
echo "Schedule command to use:  $(command -v node) $PWD/nag.js"
