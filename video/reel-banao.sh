#!/usr/bin/env bash
# किसान संकल्प 23 : साठ सेकंड की रील, 1080 x 1920।
#
# बोली अभियान की अपनी लिखी हुई है। उसे बुलवाने पर 63.7 सेकंड की निकली,
# जो रील के लिए ज़्यादा थी। शब्द नहीं काटे : सिर्फ़ वाक्यों के बीच की
# ख़ामोशियाँ 0.34 और 0.38 सेकंड पर बाँध दीं (पहले 0.42 से 1.05 तक थीं)।
# बोली ख़ुद 54.03 सेकंड की थी और उतनी ही रही। कुल 60.00 सेकंड।
#
# दृश्य इसी रील के लिए अलग से बनवाए गए हैं, थीम पर : "किसान की सबसे
# कीमती फ़सल, उसकी संतान"। पहली वीडियो वाले दृश्य यहाँ एक भी नहीं है।
set -euo pipefail
D=${1:?काम करने की जगह बताइए}
C=$D/clips; S=$D/seg; O=$D/out
mkdir -p "$O"
X=0.35

LIST=(
  "$C/1-kandhe.mp4    0.00 5.58"   # कंधे पर बेटा, खेत में भोर : "साथियों, एक किसान..."
  "$C/2-dhoop.mp4     0.00 5.82"   # तेज़ धूप में काम करता किसान : "सर्दी, गर्मी और बारिश..."
  "$C/3-beta.mp4      0.00 4.25"   # बस्ता टाँगे बेटा : "सबसे कीमती फ़सल"
  "$C/4-darwaza.mp4   0.00 3.80"   # देहरी पर लड़खड़ाता युवा, पीठ की ओर से : "नशे की चपेट में"
  "$C/5-basta.mp4     0.00 6.10"   # पिता गोद में बेटे का बस्ता लिए : "ज़रा सोचिए..."
  "$C/6-maabaap.mp4   0.00 5.10"   # चुप बैठे माँ-बाप : "क्या बीतेगी?"
  "$S/06.mp4          0.00 9.41"   # चौधरी चरण सिंह का पर्दा
  "$C/8-sabha.mp4     0.00 6.74"   # गाँव की सभा : "आइए, तेईस दिसंबर को..."
  "$C/9-upvaas.mp4    0.00 6.78"   # ऊपर से, परिवार का उपवास : "एक दिन का उपवास"
  "$C/10-saath.mp4    0.00 4.82"   # पिता का हाथ बेटे के कंधे पर : "युवा पीढ़ी की ख़ुशहाली"
  "$S/10.mp4          0.00 5.10"   # अंत का पर्दा, QR के साथ
)

IN=(); FC=""; n=${#LIST[@]}
for i in "${!LIST[@]}"; do
  read -r f ss len <<< "${LIST[$i]}"
  IN+=(-ss "$ss" -t "$len" -i "$f")
  FC+="[$i:v]scale=1080:1920,setsar=1,fps=24,format=yuv420p[v$i];"
done
off=0; prev="[v0]"
for ((i=1;i<n;i++)); do
  read -r _ _ plen <<< "${LIST[$((i-1))]}"
  off=$(echo "$off + $plen - $X" | bc)
  out="[x$i]"; [ $i -eq $((n-1)) ] && out="[vv]"
  FC+="${prev}[v$i]xfade=transition=fade:duration=$X:offset=$off$out;"
  prev="$out"
done
FC="${FC%;}"

ffmpeg -y -v error -stats "${IN[@]}" -i "$D/mix.wav" \
  -filter_complex "$FC;[vv]fade=t=in:st=0:d=0.6,fade=t=out:st=59.1:d=0.9[vo]" \
  -map "[vo]" -map "$n:a" \
  -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -r 24 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest \
  "$O/kisan-reel-1080.mp4"

# WhatsApp और साइट के लिए हल्की प्रति
ffmpeg -y -v error -i "$O/kisan-reel-1080.mp4" -vf "scale=608:1080" \
  -c:v libx264 -crf 28 -preset slow -profile:v main -pix_fmt yuv420p \
  -c:a aac -b:a 96k -movflags +faststart "$O/kisan-reel-608.mp4"
