#!/usr/bin/env bash
# "नशा एक व्यक्ति करता है, पीड़ा पूरा परिवार सहता है" — 1080 x 1920, 71.7 सेकंड।
#
# बोली अभियान की अपनी लिखी हुई है और यहाँ काटी नहीं गई : 61.5 सेकंड की
# निकली और उतनी ही रही। आख़िर में सौजन्य वाली पंक्ति अलग से बुलवाकर
# जोड़ी, ताकि नाम पर्दे पर आएँ और साथ सुनाई भी दें।
#
# दृश्य इसी वीडियो के लिए बने हैं। पिछली रील का एक भी दृश्य यहाँ नहीं है।
set -euo pipefail
D=${1:?काम करने की जगह बताइए}
C=$D/clips; S=$D/seg; O=$D/out
mkdir -p "$O"
X=0.35

LIST=(
  "$C/v2-01-akela.mp4   0.00 4.95"   # घर के बाहर अकेला आदमी : "नशा केवल..."
  "$C/02-parivar.mp4    0.00 5.95"   # देहरी पर माँ और दो बच्चे : "...पूरे परिवार की ख़ुशियाँ"
  "$C/03-maa.mp4        0.00 3.15"   # लालटेन के पास जागती माँ : "रातों की नींद"
  "$C/04-pita.mp4       0.00 4.50"   # दवाख़ाने पर नोट गिनता पिता : "कमाई इलाज में"
  "$C/05-bachcha.mp4    0.00 5.95"   # देहरी पर अकेला बच्चा : "बचपन प्रभावित होता है"
  "$C/v2-06-khaat.mp4   0.00 3.45"   # ख़ाली खाट, किसी की चप्पलें : "सपने बिखर जाते हैं"
  "$C/v2-07-upchar.mp4  0.00 7.90"   # काउंसलर का हाथ कंधे पर : "उपचार, सहयोग, संवेदनशीलता"
  "$C/08-vidyarthi.mp4  0.00 6.25"   # स्कूल जाते बच्चे : "नई पीढ़ी"
  "$C/09-register.mp4   0.00 4.65"   # रजिस्टर पर नाम लिखता ग्रामीण : "आइए, तेईस दिसंबर"
  "$C/10-upvaas.mp4     0.00 9.95"   # चौक में कई परिवारों का उपवास
  "$C/11-khush.mp4      0.00 4.65"   # हँसता हुआ परिवार : "लाखों परिवारों की ख़ुशियों के नाम"
  "$S/12.mp4            0.00 4.40"   # अंत का पर्दा, QR के साथ
  "$S/13.mp4            0.00 7.10"   # सौजन्य से : दोनों शिक्षक संघ
  "$S/14.mp4            0.00 3.40"   # नई किरण नशा मुक्ति केंद्र का चिह्न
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
  -filter_complex "$FC;[vv]fade=t=in:st=0:d=0.7,fade=t=out:st=70.6:d=1.1[vo]" \
  -map "[vo]" -map "$n:a" \
  -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -r 24 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest \
  "$O/parivar-1080.mp4"

ffmpeg -y -v error -i "$O/parivar-1080.mp4" -vf "scale=608:1080" \
  -c:v libx264 -crf 28 -preset slow -profile:v main -pix_fmt yuv420p \
  -c:a aac -b:a 96k -movflags +faststart "$O/parivar-608.mp4"
