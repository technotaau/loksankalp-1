# मनुहार वीडियो : Magnific पर ख़ुद बनाने के prompt

वेब पर Magnific खोलकर **Relax mode** में ये बारह दृश्य मुफ़्त बनाए जा
सकते हैं। MCP से बनाने पर credits कटते हैं, वेब पर Relax में नहीं।

पर्ची वाला पन्ना (नक़ल के बटन के साथ) :
https://claude.ai/artifact/GLiZ5mqLD9wfp5e3JZppHP

## हर दृश्य पर यही सेटिंग

    मॉडल        Kling 2.5
    अनुपात      9:16 (खड़ी)
    रेज़ोल्यूशन   1080p
    मोड         Relax

लंबाई हर दृश्य पर अलग है, नीचे लिखी है। यह कटाई से बँधी है : जितना
चाहिए उससे छोटा दृश्य काम नहीं आएगा।

## दो टुकड़े जो हर prompt में हैं

शुरू में :

    Documentary photograph of a Thar desert village in Bikaner
    district, Rajasthan, India.

अंत में :

    Shot on a 35mm lens, natural colour, no cinematic colour grade,
    no slow motion. Rajasthani dress only: men wear a wide flat white
    Rajasthani safa turban, never a pointed Sikh or Punjabi turban;
    women wear a ghagra and kanchli with a bandhej-printed odhni
    drawn over the head, ivory and silver bangles up the forearm.
    No paddy fields, no banana or coconut palms, no sloping tiled
    roofs, no Western interiors. No text, no logos, no captions,
    no readable writing anywhere in frame.

पिछली वीडियो में यही चीज़ें ग़लत बनी थीं : नुकीली पंजाबी पगड़ी, देवदार
जैसा पेड़, भूमध्यसागरीय कमरा, और नक़ली अंग्रेज़ी अक्षर। इसीलिए इन्हें
हर prompt में साफ़ मना किया गया है।

## बारह दृश्य

| # | फ़ाइल | लंबाई | कहाँ बैठेगा |
|---|---|---|---|
| 01 | 01-bachche.mp4 | 10 s | हमारे बच्चे नशे से दूर रहें |
| 02 | 02-aayojan.mp4 | 10 s | हमारे ही सामाजिक आयोजनों में |
| 03 | 03-shadi.mp4 | 5 s | शादी-विवाह में शराब परोसना |
| 04 | 04-manuhar.mp4 | 5 s | बैठकों में तंबाकू की मनुहार |
| 05 | 05-shok.mp4 | 10 s | मृत्यु जैसे दुःखद अवसरों पर भी |
| 06 | 06-dekhta.mp4 | 5 s | नई पीढ़ी को क्या संदेश दे रहे हैं? |
| 07 | 07-nakal.mp4 | 10 s | नई पीढ़ी उसे सामान्य समझने लगती है |
| 08 | 08-chai.mp4 | 10 s | सामाजिक परंपराओं में बदलाव |
| 09 | 09-nirnay.mp4 | 10 s | आइए, संकल्प लें |
| 10 | 09b-sankalp.mp4 | 10 s | ...मनुहार नहीं करेंगे |
| 11 | 11-upvaas.mp4 | 10 s | एक दिन का उपवास रखकर |
| 12 | 12-mithai.mp4 | 5 s | मनुहार प्रेम की हो, नशे की नहीं |

पूरे prompt ऊपर वाले पन्ने पर हैं, नक़ल के बटन के साथ।

## बना हुआ परखने की सूची

हर क्लिप में तीन अलग जगह रोककर देखिए। इनमें से कुछ भी दिखे तो दोबारा
बनाइए; Relax में दोबारा बनाना मुफ़्त है।

- उँगलियाँ आपस में घुली हुई, या छह उँगलियाँ
- पीछे वाले चेहरे पिघले हुए
- नुकीली पगड़ी (पंजाबी या सिख वाली)
- हरे धान के खेत, केले या नारियल के पेड़, खपरैल की ढलवाँ छत
- पर्दे पर कोई लिखावट
- कपड़े या चेहरा क्लिप के बीच में बदल जाए
- कोई खड़ी फ़सल रौंदता हुआ चल रहा हो

## चार नियम

पिछली पाँच वीडियो से निकले। prompt बदलना पड़े तो ये बचाकर रखिए।

1. हाथों का नज़दीकी दृश्य कभी मत माँगिए
2. भीड़ हमेशा पीछे से, ताकि कोई चेहरा कैमरे के पास न पड़े
3. कपड़ों का ज़िक्र हमेशा लिखिए; नशे वाले दृश्य में चेहरा कभी नहीं
4. गिनती साफ़ बताइए : "exactly two men, both fully visible"

## बन जाने के बाद

बारहों क्लिप वही नाम देकर भेज दीजिए जो तालिका में हैं। बोली, संगीत,
QR वाला पर्दा, सौजन्य वाला पर्दा, लोगो और कटाई का हुक्म
(`manuhar-banao.sh`) तैयार हैं। जोड़कर पूरी वीडियो भेज दी जाएगी।
