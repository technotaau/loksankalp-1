#!/usr/bin/env bash
# "बच्चों को संसाधन नहीं, समय दीजिए" — 1080 x 1920, 81.3 सेकंड।
#
# दृश्य Magnific के Relax mode में बनाए गए, इसलिए credits नहीं लगे और
# हर दृश्य कई बार बनाकर सबसे अच्छा चुना जा सका।
#
# हाथ-पैर की ख़राबी इस बार बनावट से रोकी, सिर्फ़ prompt से नहीं : चार
# दृश्यों में लोग पीठ की ओर से हैं, किसी दृश्य में कोई चीज़ दी-ली नहीं
# जाती, और हर जगह लोग इतनी दूर हैं कि हाथ कुछ ही pixel के पड़ते हैं।
#
# चलाने से पहले बारहों क्लिप $D/clips में इन्हीं नामों से रख दीजिए।
#
# Kling Relax में 720x1276 देता है, 1080x1920 नहीं। अनुपात भी ज़रा अलग
# है (0.5643 बनाम 0.5625), इसलिए सीधे scale=1080:1920 करने पर तस्वीर
# हल्की सी खिंच जाती है। इसीलिए नीचे पहले भरकर फिर काटा जाता है।
set -euo pipefail
D=${1:?काम करने की जगह बताइए}
C=$D/clips; S=$D/seg; O=$D/out
mkdir -p "$O"
X=0.35

LIST=(
  "$C/01-ummeed.mp4    0.00 6.60"   # माता-पिता और बच्चे : "जीवन में ख़ूब आगे बढ़ें"
  "$C/02-school.mp4    0.00 5.90"   # स्कूल जाते बच्चे, पीछे से
  "$C/03-samay.mp4     0.00 3.62"   # काम में डूबा पिता, इंतज़ार करता बच्चा
  "$C/04-ulajhan.mp4   0.00 5.23"   # देहरी पर अकेला किशोर
  "$C/05-dost.mp4      0.00 3.75"   # स्कूल के बाहर लड़कों का समूह
  "$C/06-akela.mp4     0.00 2.48"   # वही लड़का, समूह से दूर
  "$C/07-raat.mp4      0.00 6.12"   # रात, छत पर अकेला, पीठ की ओर से
  "$C/08-baat.mp4      0.00 4.98"   # पिता और किशोर, खाट पर बात करते
  "$C/09-maa.mp4       0.00 5.41"   # माँ और बेटी, आँगन में
  "$C/10-parivar.mp4   0.00 4.53"   # पूरा परिवार साथ बैठा
  "$S/11.mp4           0.00 7.99"   # चौधरी चरण सिंह का पर्दा
  "$C/12-upvaas.mp4    0.00 7.06"   # परिवार का उपवास
  "$C/11-sanjh.mp4     0.00 5.16"   # पिता और बेटा, शाम को, पीठ की ओर से
  "$S/14.mp4           0.00 6.97"   # अंत का पर्दा, QR के साथ
  "$S/15.mp4           0.00 7.45"   # सौजन्य से : दोनों शिक्षक संघ
  "$S/16.mp4           0.00 3.30"   # नई किरण नशा मुक्ति केंद्र का चिह्न
)

IN=(); FC=""; n=${#LIST[@]}
for i in "${!LIST[@]}"; do
  read -r f ss len <<< "${LIST[$i]}"
  [ -f "$f" ] || { echo "नहीं मिली : $f" >&2; exit 1; }
  IN+=(-ss "$ss" -t "$len" -i "$f")
  FC+="[$i:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=24,format=yuv420p[v$i];"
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
  -filter_complex "$FC;[vv]fade=t=in:st=0:d=0.7,fade=t=out:st=80.2:d=1.0[vo]" \
  -map "[vo]" -map "$n:a" \
  -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -r 24 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest \
  "$O/abhibhavak-1080.mp4"

ffmpeg -y -v error -i "$O/abhibhavak-1080.mp4" -vf "scale='min(608,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2" \
  -c:v libx264 -crf 28 -preset slow -profile:v main -pix_fmt yuv420p \
  -c:a aac -b:a 96k -movflags +faststart "$O/abhibhavak-608.mp4"
