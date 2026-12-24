#!/bin/sh
# Fetches the avatars the heads are made from (Microsoft Rocketbox, MIT). Usage: sh get-people.sh <folder>
# The folder needs node_modules with three and meshoptimizer. head0.json here holds the weights of the neck, from the head used before.
T=$(dirname "$(readlink -f "$0")"); R=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/HEAD; cd "$1" && mkdir -p head norm fbx js
N=$(grep -oE "'(Male|Female|Police|Fire|Delivery|Sports|Medical|Pilot)_[A-Za-z]+_[0-9]+'" "$T/people.py" | tr -d "'" | sort -u)
curl -sf "https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/HEAD?recursive=1" | grep -oE 'Assets/Avatars/[^"]+' > all.txt
for n in $N; do
  for f in $(grep "/$n/" all.txt | grep -E '_facial.fbx$|head_(color|normal)[a-z_]*.tga$'); do
    case $f in *.fbx) o=fbx/$n.fbx;; *normal*) o=norm/$n.tga;; *) o=head/${n}__$(basename "$f");; esac; [ -s "$o" ] || curl -sf --retry 3 -o "$o" "$R/$f"
  done
  node "$T/read-avatar.mjs" "fbx/$n.fbx" "js/$n.full.json"
done
python3 "$T/cut-heads.py" . $N && python3 "$T/people.py" . && echo "now: node pack-people.mjs kit.js $1"
