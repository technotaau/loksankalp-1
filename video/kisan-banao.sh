#!/bin/bash
# लोकसंकल्प : आह्वान वीडियो बनाइए।
#
#   bash video/kisan-banao.sh
#
# बनता है : $OUT_DIR/kisan-sankalp-23.mp4  (डिफ़ॉल्ट /tmp/loksankalp-video)
# लगता है : करीब 8 मिनट, और करीब 1.5 GB जगह (फ़्रेम), जो अंत में हट जाती है।
set -e
cd "$(dirname "$0")/.."
OUT_DIR="${OUT_DIR:-/tmp/loksankalp-video}"
mkdir -p "$OUT_DIR"
# कटी हुई तस्वीरें रिपो के भीतर, क्योंकि सर्वर यहीं से परोसता है
KATI="video/kati"
rm -rf "$KATI"; mkdir -p "$KATI"

# 1. तस्वीरें एक जगह रख लीजिए।
#
#    पहले यहाँ कटाई भी होती थी, क्योंकि कुछ तस्वीरों में GPS Map Camera का
#    वॉटरमार्क जला हुआ था जिसमें स्कूल के अक्षांश-देशांतर और समय तक लिखे थे।
#    7 नवंबर 2026 को वे दस तस्वीरें रिपो में ही काट दी गईं, इसलिए अब यहाँ
#    कटाई नहीं होती। सिर्फ़ नक़ल होती है, ताकि सर्वर एक ही जगह से परोसे।
for f in assets/img/photos/*.jpg; do
  b=$(basename "$f" .jpg)
  case "$b" in *-1400|*-760) continue;; esac
  cp "$f" "$KATI/$b.jpg"
done
echo "तस्वीरें तैयार : $(ls "$KATI" | wc -l)"

# 2. पन्ना परोसिए। तस्वीरें कटी हुई वाली जगह से आएँगी।
python3 -m http.server 8750 >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true; rm -rf "$OLDPWD/video/kati" 2>/dev/null || true' EXIT
sleep 1

# 3. फ़्रेम बनाइए। हर फ़्रेम समय से गिनकर बनता है, इसलिए दोबारा बनाने पर
#    बिल्कुल वैसा ही बनेगा।
OUT_DIR="$OUT_DIR" W="${W:-1920}" H="${H:-1080}" node video/render.mjs "${PAGE:-kisan.html}"

# 4. जोड़िए।
cd "$OUT_DIR"
ffmpeg -y -hide_banner -loglevel error \
  -framerate 24 -i frames/f%05d.jpg \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -movflags +faststart \
  bina-awaz.mp4

# खाली आवाज़ की पट्टी : कुछ प्रोजेक्टर बिना आवाज़ वाली फ़ाइल पर अटक जाते हैं।
ffmpeg -y -hide_banner -loglevel error \
  -i bina-awaz.mp4 -f lavfi -i anullsrc=r=48000:cl=stereo \
  -c:v copy -c:a aac -b:a 96k -shortest -movflags +faststart \
  kisan-sankalp-23.mp4

# हल्की प्रति : WhatsApp और ईमेल के लिए।
#
# पहले यहाँ scale=1280:720 लिखा था। पड़ी प्रति पर वह ठीक था, पर खड़ी
# (1080x1920) प्रति उसी हुक्म से चपटी हो जाती थी : तस्वीरें और चेहरे दबकर
# चौड़े हो गए थे। अब सिर्फ़ लंबी भुजा 1280 पर बाँधी जाती है और अनुपात
# अपने आप बना रहता है, इसलिए एक ही हुक्म दोनों पर चलता है।
ffmpeg -y -hide_banner -loglevel error \
  -i bina-awaz.mp4 -f lavfi -i anullsrc=r=48000:cl=stereo \
  -vf "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p \
  -c:a aac -b:a 64k -shortest -movflags +faststart \
  kisan-sankalp-23-halka.mp4

rm -f bina-awaz.mp4
rm -rf frames

echo
ls -la kisan-sankalp-23.mp4 kisan-sankalp-23-halka.mp4
ffprobe -v error -show_entries format=duration -show_entries stream=width,height,r_frame_rate -of default=nw=1 kisan-sankalp-23.mp4
