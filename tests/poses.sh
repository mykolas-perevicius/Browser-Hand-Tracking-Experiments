#!/bin/sh
# Generate local test fixtures from the HaGRID gesture chart.
set -eu
dir=${1:?Choose an output directory}
mkdir -p "$dir"
curl -fsSL https://raw.githubusercontent.com/hukenovs/hagrid/1f2ff7b2a6e648ad50328e565428bb1130cced01/images/gestures.png -o "$dir/chart.png"
crop() {
  ffmpeg -loglevel error -y -i "$dir/chart.png" -vf "crop=298:298:$2:$3,scale=320:320,pad=480:360:80:20:gray" "$dir/$1.png"
}
crop fist 825 102
crop grip 2427 102
crop one 505 494
crop peace 1145 494
crop palm 825 494
crop ok 185 494
