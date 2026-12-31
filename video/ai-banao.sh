#!/usr/bin/env bash
# किसान संकल्प 23 : आवाज़ वाली वीडियो, 1080 x 1920, 76.12 सेकंड।
#
# कटाई आवाज़ पर टिकी है, अंदाज़े पर नहीं। बोली की ख़ामोशियाँ
# silencedetect से नापी गईं और हर कट उसी ख़ामोशी के भीतर रखा गया,
# इसलिए कोई कट किसी शब्द को नहीं काटता।
#
# चलाने से पहले : CLIPS में आठों क्लिप, SEG में दोनों ठहरे पर्दे,
# और mix.wav (आवाज़ + दबा हुआ संगीत) तैयार हों।
set -euo pipefail
D=${1:?काम करने की जगह बताइए}
C=$D/clips; S=$D/seg; O=$D/out
mkdir -p "$O"

X=0.35   # हर कट पर इतनी देर की घुलावट

# स्रोत, कहाँ से, कितनी देर  (लंबाई में घुलावट जुड़ी हुई है)
LIST=(
  "$C/A-gaon.mp4      0.00 7.35"   # भोर में गाँव, ऊपर से
  "$C/B-ladkhada.mp4  0.00 6.40"   # रात की गली, लड़खड़ाता युवा
  "$C/C-kisan.mp4     0.00 6.80"   # खेत में बुज़ुर्ग किसान
  "$C/I-haath.mp4     0.00 6.60"   # काँपते हाथ, गिलास; चेहरा फ़्रेम से बाहर
  "$C/E-maa.mp4       0.00 4.50"   # देहरी पर चुप बैठी माँ
  "$S/05.mp4          0.00 7.45"   # चौधरी चरण सिंह का पर्दा
  "$C/F-sabha.mp4     0.00 6.75"   # गाँव की सभा
  "$C/H-suryoday.mp4  0.00 5.90"   # सूर्योदय, पिता और बेटा
  "$C/G-upvaas.mp4    0.00 9.80"   # परिवार का उपवास
  "$C/J-mana.mp4      0.00 4.55"   # मनुहार से मना, हाथ में चाय
  "$C/K-shapath.mp4   0.00 6.80"   # गाँव मिलकर हाथ उठाकर संकल्प लेता है
  "$S/11.mp4          0.00 9.35"   # अंत का पर्दा; QR पढ़ने भर लंबा
)

IN=(); FC=""; n=${#LIST[@]}
for i in "${!LIST[@]}"; do
  read -r f ss len <<< "${LIST[$i]}"
  IN+=(-ss "$ss" -t "$len" -i "$f")
  FC+="[$i:v]scale=1080:1920,setsar=1,fps=24,format=yuv420p[v$i];"
done

# घुलावटों की कड़ी : हर अगला पर्दा पिछले के ख़त्म होने से 0.35s पहले आता है
off=0; prev="[v0]"
for ((i=1;i<n;i++)); do
  read -r _ _ plen <<< "${LIST[$((i-1))]}"
  off=$(echo "$off + $plen - $X" | bc)
  out="[x$i]"; [ $i -eq $((n-1)) ] && out="[vv]"
  FC+="${prev}[v$i]xfade=transition=fade:duration=$X:offset=$off$out;"
  prev="$out"
done
FC="${FC%;}"

echo "कुल लंबाई : $(echo "$off + $(read -r _ _ l <<< "${LIST[$((n-1))]}"; echo $l)" | bc) सेकंड"

ffmpeg -y -v error -stats "${IN[@]}" -i "$D/mix.wav" \
  -filter_complex "$FC;[vv]fade=t=in:st=0:d=0.8,fade=t=out:st=77.3:d=1.1[vo]" \
  -map "[vo]" -map "$n:a" \
  -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -r 24 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest \
  "$O/kisan-awaz-1080.mp4"

# हल्की प्रति : लंबी भुजा 1280 पर बँधती है, अनुपात अपने आप बना रहता है
ffmpeg -y -v error -i "$O/kisan-awaz-1080.mp4" \
  -vf "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2" \
  -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 128k -movflags +faststart "$O/kisan-awaz-halki.mp4"
