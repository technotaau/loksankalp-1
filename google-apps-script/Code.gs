/**
 * लोकसंकल्प form receiver.
 *
 * Saves every form submission as a row in this spreadsheet (one tab per form)
 * and every uploaded photo as a file in a Drive folder, writing the file's link
 * into the row. Setup instructions: docs/FORMS.md in the website repository.
 *
 * Deploy: Deploy > New deployment > Web app
 *   Execute as:      Me
 *   Who has access:  Anyone
 * Then paste the /exec URL into js/config.js on the website.
 */

// ---- settings ------------------------------------------------------------

// यह Drive में पहले से बने असली फ़ोल्डर का नाम है। इसमें em dash है, पर
// इसे मत बदलिए : नाम बदलते ही script एक नया खाली फ़ोल्डर बना लेगा और
// पुरानी सारी तस्वीरें पुराने फ़ोल्डर में छूट जाएँगी। यह नाम कभी किसी
// वेबसाइट पृष्ठ पर नहीं दिखता।
var FOLDER_NAME = 'लोकसंकल्प — फ़ॉर्म फ़ाइलें';
var MAX_FILES = 6;             // per submission
var MAX_FILE_BYTES = 8 * 1024 * 1024;
var MAX_TEXT = 4000;           // characters kept per field
// Largest participant count one sabha report may contribute. The endpoint is
// public, so a typo or a prank ("99999999") would otherwise wreck a headline
// figure the campaign is judged by. Anything above this is treated as a data
// error and contributes nothing; the sabha itself still counts.
var MAX_SABHA_SANKHYA = 50000;
// Largest household one इंकलाब 28 entry may contribute. "व्यक्ति" is a headline
// figure and the endpoint is public, so one typo or prank ("9999") would wreck
// it. Above this the number is treated as a data error and adds nothing to
// व्यक्ति; the entry itself, and its village and district, still count.
//
// The number counts the whole household, the registrant included.
//
// This was 150 until 28 September, on the argument that a संयुक्त परिवार can
// run to several dozen and that dropping a real family to one person is the
// worse of the two mistakes. The sheet then settled the argument: three-digit
// entries turned up, and no three-digit household exists. A wide limit was
// buying a rare case at the price of a figure the campaign is judged by, so
// the cap is now 9, the same single digit the form allows.
//
// Entries already saved above 9 keep their text in the sheet and count as the
// one person who did register, the same as a blank. That understates a genuine
// large family, and it is the honest direction to be wrong in on a public
// number: we count only what we can vouch for.
//
// If this changes, change max= on #i-sadasya too. Nothing reads the attribute
// at runtime; the two are simply the same rule stated on both sides, and the
// form must not let through what this refuses to count.
var MAX_UPVAAS_SADASYA = 9;
var CODE_VERSION = 43;          // bump when this file changes; shown in every response

// ---- संकल्प साथी का बंद करने का स्विच ------------------------------------
//
// इसे true करके "Deploy > Manage deployments > Edit > Deploy" दबाइए।
// एक मिनट के भीतर हर खुले साथी पन्ने पर जवाब बंद हो जाएँगे और सिर्फ़
// 14446 वाला सन्देश दिखेगा। वापस चालू करने के लिए false कर दीजिए।
//
// यह क्यों है : अगर कोई जवाब ग़लत निकला, तो पूरी वेबसाइट गिराए बिना और
// कोड दोबारा चढ़ाए बिना साथी को रोका जा सके। कोई प्रोग्रामर नहीं चाहिए।
//
// ध्यान रहे : साथी हालत पूछने के लिए इसी script से बात करता है। अगर
// script ही न मिले तो साथी चलता रहेगा, बंद नहीं होगा। ऐसा जानकर रखा है,
// क्योंकि साथी के जवाब पहले से मंज़ूर होकर पन्ने में ही रखे होते हैं, और
// इंटरनेट की एक झिझक पर मदद का रास्ता बंद कर देना ज़्यादा बड़ा नुक़सान है।
var SAATHI_BAND = false;
var SAATHI_BAND_SANDESH = 'संकल्प साथी अभी बंद है। नशे से जुड़ी किसी भी बात के लिए 14446 पर बात कीजिए, यह मुफ़्त है और चौबीस घंटे चलती है। जान का ख़तरा हो तो 112 मिलाइए।';

// Column order per form. Add a field here and it appears as a new column.
var FORMS = {
  sankalp:  { must: ['naam', 'sweecha'], tab: 'संकल्प',           fields: ['naam', 'mobile', 'bhumika', 'jila', 'gaon', 'sweecha'] },
  sabha:    { must: ['gaon', 'jila', 'vidyalaya', 'tithi', 'sankhya', 'samiti', 'report'], tab: 'ग्राम सभा',        fields: ['gaon', 'block', 'jila', 'vidyalaya', 'tithi', 'sankhya', 'samiti', 'report'] },
  kahani:   { must: ['shirshak', 'naam', 'kahani', 'sahmati'], tab: 'सफलता कहानियाँ',   fields: ['shirshak', 'naam', 'mobile', 'gaon', 'jila', 'shreni', 'kahani', 'sahmati'] },
  shikshak: { must: ['naam', 'mobile', 'vidyalaya', 'jila'], tab: 'शिक्षक',           fields: ['naam', 'mobile', 'vidyalaya', 'jila', 'pad', 'yogdan'] },
  yuva:     { must: ['club', 'naam', 'mobile', 'gaon', 'jila'], tab: 'युवा क्लब',        fields: ['club', 'naam', 'mobile', 'gaon', 'jila', 'sadasya', 'ruchi'] },
  samman:   { must: ['shreni', 'namit', 'karya', 'naam'], tab: 'सम्मान नामांकन',   fields: ['shreni', 'namit', 'sthan', 'jila', 'karya', 'naam', 'mobile'] },
  sankalp21:{ tab: 'संकल्प 21',         fields: ['naam', 'mobile', 'jila', 'gaon', 'roop', 'sanstha',
                                                 'upvaas', 'sankalp', 'sahmati', 'photoSahmati'] },
  karuna21: { tab: 'करुणा 21',          fields: ['naam', 'mobile', 'jila', 'gaon', 'sandesh', 'sahmati'] },
  // regNo is not a form field: the script fills it in under the lock so every
  // certificate carries a number that can be looked up in this sheet.
  inqlab28: { must: ['naam', 'mobile', 'upvaasSadasya', 'gaon', 'sahmati'], tab: 'इंकलाब 28',         regPrefix: 'IN28',
              fields: ['regNo', 'naam', 'mobile', 'upvaasSadasya', 'gaon', 'jila',
                       'rajya', 'desh', 'deshAnya', 'sahmati'] },
  /* संकल्प दूत : स्वयंसेवक बनने का पंजीकरण, गांधी जयंती से। यह किसी
     एक दिन का आयोजन नहीं है, इसलिए न CAMPAIGNS में है और न FORM_SHUT में।
     क्रमांक पर regPrefix नहीं लिखा है, इसलिए nextRegNo() का अपना डिफ़ॉल्ट
     लगता है और संख्या LS-0001 बनती है, जैसा प्रमाण-पत्र पर छपना है। */
  sankalpDoot: { must: ['naam', 'mobile', 'gaon', 'bhumika', 'aayuVarg', 'sahmati'], tab: 'संकल्प दूत',
              fields: ['regNo', 'naam', 'mobile', 'aayuVarg', 'bhumika', 'gaon', 'jila',
                       'rajya', 'desh', 'deshAnya', 'sahmati'] },
  /* संकट : संकल्प साथी से आने वाली एकमात्र पंक्ति जो किसी तकलीफ़ में पड़े
     आदमी की है। इसीलिए इसमें सिर्फ़ तीन खाने हैं और नाम कोई नहीं।

     मोबाइल तभी आता है जब आदमी ख़ुद बटन दबाकर लिखे। बाक़ी सब में वह खाली
     रहता है, और पंक्ति सिर्फ़ यह बताती है कि किसी ने संकट वाला पर्दा देखा।
     यह गिनती के लिए काम का है और किसी की पहचान नहीं खोलता।

     SANKAT_EMAIL भरा हो तो हर पंक्ति पर तुरंत सूचना भी जाती है। शीट में
     पंक्ति पड़ी रहना सूचना नहीं है; सूचना वही है जो किसी को पहुँचे। */
  /* सहमति का खाना 7 नवंबर 2026 को जोड़ा गया। बाक़ी सब खानों में यह
     पहले से था; संकट वाले में ही नहीं था, जबकि डेटा वहीं सबसे नाज़ुक
     है। must में डालने से बिना सहमति की पंक्ति ठुकरा दी जाती है। */
  /* पूछे गए सवाल। 12 नवंबर 2026 से साथी हर पूछा हुआ सवाल यहाँ भेजता है,
     ताकि पता चले कि लोग सचमुच क्या पूछते हैं और मशीन कहाँ चूकती है।

     चार ही खाने हैं और उनमें कोई पहचान नहीं : सवाल, मशीन ने क्या जोड़ा,
     उसका जोखिम, और आदमी ने माना या नहीं। नाम और मोबाइल जानबूझकर नहीं
     माँगे जाते, क्योंकि मिलान सुधारने में उनका कोई काम नहीं।

     must ख़ाली है : अधूरी पंक्ति भी आ जाए तो आने दीजिए। यह गिनती का
     काग़ज़ है, किसी का पंजीकरण नहीं, और एक पंक्ति ठुकराने से कुछ नहीं
     मिलता। honeypot फिर भी लगा रहता है।

     सबसे काम की पंक्ति वह है जिसमें नतीजा "नहीं, यह नहीं" हो। वहाँ मशीन
     ने जोड़ लगाया और आदमी ने ख़ुद नकार दिया। */
  sawal:    { tab: 'पूछे गए सवाल',
              fields: ['sawal', 'mila', 'jokhim', 'natija'] },
  sankat:   { must: ['mobile', 'sahmati'], tab: 'संकट',
              fields: ['rasta', 'mobile', 'kahan', 'sahmati'], alert: true },
  /* नशामुक्त मतदान : दशहरे से पंचायत चुनाव तक। यह संकल्प जगह का है जितना
     व्यक्ति का, इसलिए ब्लॉक भी पूछा जाता है : पंचायत चुनाव ब्लॉक पर लड़े
     जाते हैं और गिनती वहीं काम आती है। */
  matdan:   { must: ['naam', 'mobile', 'gaon', 'jila', 'sahmati'], tab: 'नशामुक्त मतदान',
              fields: ['naam', 'mobile', 'gaon', 'block', 'jila', 'bhumika', 'sahmati'] },
  /* नशामुक्त मतदान संकल्प सभा : गाँव में हुई सभा का पंजीकरण, व्यक्ति का
     संकल्प नहीं। इसीलिए यह अलग फ़ॉर्म और अलग शीट है।

     आयोजक लिखता है कि कितने लोगों ने सामूहिक संकल्प लिया। वही संख्या
     "नागरिक" में जुड़ती है, ठीक वैसे ही जैसे ग्राम सभा के प्रतिभागी और
     इंकलाब 28 के परिवार सदस्य जुड़ते हैं : फ़ॉर्म एक भरता है, संकल्प कई
     लेते हैं। */
  matdanSabha: { must: ['gaon', 'jila', 'tithi', 'sankhya', 'naam', 'mobile', 'sahmati'], tab: 'नशामुक्त मतदान सभा',
              fields: ['gaon', 'block', 'jila', 'tithi', 'sankhya',
                       'naam', 'mobile', 'sahmati'] },

  /* ===== तंबाकू मुक्त आतिथ्य =====================================
     तीन अलग फ़ॉर्म, तीन अलग शीट। यह जानबूझकर है।

     एक व्यक्ति की शपथ, एक परिवार का निर्णय और एक गाँव की सभा तीन अलग
     चीज़ें हैं। इन्हें एक शीट में मिला देने पर गिनती झूठी हो जाती :
     परिवार का एक प्रतिनिधि अपने घर के सब लोगों की शपथ नहीं है, और सभा
     में बैठे दो सौ लोग दो सौ व्यक्तिगत संकल्प नहीं हैं। इसीलिए तीनों
     की गिनती अलग अलग भेजी जाती है।

     13 नवंबर 2026 : डैशबोर्ड के लिए इनका जोड़ भी भेजा जाने लगा है,
     atithyaKulVyakti में। वह पहुँच की संख्या है, अलग अलग गिने हुए लोगों
     की नहीं, और उसके तीनों हिस्से अलग से भेजे जाते रहते हैं ताकि पूछने पर
     बताया जा सके कि वह किससे बना है। मुखपृष्ठ की "संकल्प" संख्या में यह
     जोड़ अब भी नहीं जुड़ता।

     क्रमांक LS-TA-0001 बनता है। दस्तावेज़ में LS-TA-2026-0001 लिखा था,
     पर nextRegNo की गिनती शीट के साथ चलती रहती है, साल के साथ नहीं।
     2027 में भी वह 2026 ही छापता, इसलिए साल नहीं डाला। */
  atithya: { must: ['naam', 'aayuVarg', 'gaon', 'sahmati'], tab: 'आतिथ्य संकल्प', regPrefix: 'LS-TA',
              fields: ['regNo', 'naam', 'aayuVarg', 'abhibhavak', 'mobile', 'email', 'gaon', 'basaav', 'block', 'jila',
                       'rajya', 'desh', 'deshAnya', 'sahayata', 'sahmati', 'naamSarvajanik'] },

  /* परिवार : एक वयस्क प्रतिनिधि अपने घर का निर्णय दर्ज करता है। घर के
     बाक़ी लोगों के नाम और नंबर जानबूझकर नहीं पूछे जाते, सिर्फ़ यह कि
     कितने वयस्क सहमत हुए। */
  atithyaParivar: { must: ['naam', 'mobile', 'gaon', 'tithi', 'sahmati'], tab: 'आतिथ्य परिवार', regPrefix: 'LS-TAP',
              fields: ['regNo', 'naam', 'mobile', 'parivarNaam', 'gaon', 'basaav',
                       'block', 'jila', 'rajya', 'desh', 'deshAnya', 'tithi',
                       'vayaskSadasya', 'sahmati', 'naamSarvajanik'] },

  /* गाँव या वार्ड की सभा। dayra सबसे ज़रूरी खाना है : यह बताता है कि
     निर्णय पूरे गाँव का है या सिर्फ़ उन परिवारों का जो सहमत हुए। यह
     must में इसीलिए है। इसके बिना एक छोटी बैठक पूरे गाँव का फ़ैसला
     दिखने लगती। */
  atithyaGram: { must: ['gaon', 'jila', 'tithi', 'sankhya', 'naam', 'mobile', 'dayra', 'sahmati'],
              tab: 'आतिथ्य ग्राम सभा', regPrefix: 'LS-TAG',
              fields: ['regNo', 'gaon', 'basaav', 'panchayat', 'gramKod', 'block', 'jila',
                       'rajya', 'tithi', 'sthal', 'sankhya', 'samuh', 'dayra',
                       'prabhaviTithi', 'naam', 'pad', 'mobile',
                       'pushti1', 'pushti1Mobile', 'pushti2', 'pushti2Mobile',
                       'anuvarti', 'sahmati'] },

  /* ===== किसान संकल्प 23 =============================================
     चौधरी चरण सिंह जयंती और राष्ट्रीय किसान दिवस, 23 दिसंबर 2026।
     इंकलाब 28 जैसा एक दिन का आयोजन, पर दो फ़ॉर्म के साथ।

     पहला फ़ॉर्म एक व्यक्ति का अपना पंजीकरण है। दूसरा गाँव, वार्ड या संस्था
     के आयोजन की सूचना है, और उसमें जो संख्याएँ आती हैं वे अनुमान हैं,
     गिनी हुई नहीं। इसीलिए दोनों अलग शीट में जाते हैं और उनकी गिनती कभी
     जोड़कर नहीं दिखाई जाती : एक आयोजन में दो सौ लोगों के आने का अनुमान
     दो सौ पंजीकरण नहीं है। मसौदे में भी यही लिखा है। */
  /* सहमति और 18 वर्ष वाले खाने 16 दिसंबर को फ़ॉर्म से हटा दिए गए।
     must में इन्हें छोड़े रखना ख़तरनाक था : पन्ना उन्हें भेजता ही नहीं,
     इसलिए हर पंजीकरण ठुकरा दिया जाता। fields में ये अब भी हैं, ताकि
     पुरानी पंक्तियों के खाने अपनी जगह बने रहें; आगे वे ख़ाली आएँगे। */
  kisan23: { must: ['naam', 'mobile', 'gaon'],
              tab: 'किसान संकल्प 23', regPrefix: 'KS23',
              fields: ['regNo', 'naam', 'upvaasSadasya', 'mobile', 'gaon', 'block', 'jila',
                       'rajya', 'desh', 'deshAnya', 'vayask', 'sahmati',
                       'naamSarvajanik'] },

  kisan23Aayojan: { must: ['aayojanNaam', 'prakar', 'gaon', 'naam', 'mobile', 'sahmati'],
              tab: 'किसान संकल्प 23 आयोजन', regPrefix: 'KS23A',
              fields: ['regNo', 'aayojanNaam', 'prakar', 'gaon', 'block', 'jila',
                       'rajya', 'desh', 'deshAnya', 'sthal', 'samay', 'gatividhi',
                       'karyayojana', 'upvaasAnumanit', 'sahyogAnumanit',
                       'naam', 'pad', 'mobile', 'sahmati'] }
};

/* जिसे संकट की सूचना जाएगी। खाली छोड़ दीजिए तो कोई मेल नहीं जाती और
   पंक्ति चुपचाप सहेज ली जाती है। एक से ज़्यादा पते अल्पविराम से अलग कीजिए।
   यह पता किसी को दिखता नहीं; सिर्फ़ यहाँ रहता है। */
var SANKAT_EMAIL = 'c.singh@gmail.com';

/* Campaigns whose form no longer takes entries, and the moment each shut.
   Written as UTC so the hour is the same wherever the server runs; these are
   the same moments as CAMPAIGNS[...].closes in js/site.js.

   The page stops showing the form at that hour on its own. This exists for
   what the page cannot reach: a phone holding the old page in its cache, or
   anything posting straight at this endpoint. On 29 September, after इंकलाब
   28 was over and every button and menu item advertising it had already
   stepped aside, 195 more families still came in overnight. They were sending
   a pledge to fast on a day that had passed, and the figure they moved had
   already been published. A shut form has to be shut on both sides.

   The rows already in the sheet are untouched and keep counting. What is
   refused is a new row, and the person is told why rather than being left to
   wonder whether it saved. */
var FORM_SHUT = {
  inqlab28:    Date.UTC(2026, 8, 28, 18, 30),   // 29 सित॰ 00:00 IST
  // नशामुक्त मतदान : वही घड़ी जो js/site.js के CAMPAIGNS.matdan.closes में है।
  // चुनाव की असली तारीख़ तय होने पर दोनों जगह एक साथ बदलिए।
  matdan:      Date.UTC(2026, 10, 30, 18, 30),  // 1 दिस॰ 00:00 IST
  matdanSabha: Date.UTC(2026, 10, 30, 18, 30),
  /* आतिथ्य का व्यक्तिगत संकल्प। यह बीता हुआ आयोजन नहीं है : यह फ़ॉर्म
     13 नवंबर 2026 को पृष्ठ से हटाया गया, क्योंकि वही शपथ mera-sankalp.html
     पर पहले से है। पुरानी पंक्तियाँ गिनी जाती रहती हैं; नई नहीं ली जातीं,
     ताकि किसी के ब्राउज़र में अटका पुराना पृष्ठ चुपचाप पंक्ति न लिख दे। */
  atithya:     Date.UTC(2026, 10, 13, 0, 0),
  /* किसान संकल्प 23 : वही घड़ी जो js/site.js के CAMPAIGNS.kisan23.closes
     में है। आयोजन 23 दिसंबर को है, इसलिए पंजीकरण उसी रात बंद होता है। */
  kisan23:        Date.UTC(2026, 11, 23, 18, 30),   // 24 दिस॰ 00:00 IST
  /* आयोजन सूचना : फ़ॉर्म 16 दिसंबर को पन्ने से हटा दिया गया। दरवाज़ा भी
     उसी दिन बंद, वरना जिसके फ़ोन में पुराना पन्ना अटका हो वह चुपचाप पंक्ति
     लिख देता। पुरानी चार पंक्तियाँ गिनी जाती रहेंगी। */
  kisan23Aayojan: Date.UTC(2026, 11, 15, 18, 30)   // 16 दिस॰ 00:00 IST
};

// Human-readable column headings.
var LABELS = {
  naam: 'नाम', mobile: 'मोबाइल', bhumika: 'मैं हूँ', jila: 'जिला', gaon: 'गाँव',
  sweecha: 'स्वेच्छा से', block: 'ब्लॉक', tithi: 'तिथि', sankhya: 'प्रतिभागी', samiti: 'समिति गठित',
  report: 'रिपोर्ट', shirshak: 'शीर्षक', shreni: 'श्रेणी', kahani: 'कहानी',
  sahmati: 'सहमति', vidyalaya: 'विद्यालय', pad: 'पद', yogdan: 'योगदान',
  club: 'क्लब', sadasya: 'सदस्य संख्या', ruchi: 'रुचि', namit: 'नामांकित',
  sthan: 'गाँव / विद्यालय', karya: 'कार्य विवरण',
  roop: 'सहभागी के रूप में', sanstha: 'संस्था / विद्यालय', upvaas: 'उपवास',
  sankalp: 'लोकसंकल्प', photoSahmati: 'फोटो सहमति', sandesh: 'संदेश',
  regNo: 'पंजीकरण क्रमांक', upvaasSadasya: 'उपवास सदस्य',
  rajya: 'राज्य', desh: 'देश', deshAnya: 'देश (लिखा हुआ)',
  aayuVarg: 'आयु वर्ग',
  rasta: 'कौन सा रास्ता', kahan: 'कहाँ से',
  sawal: 'पूछा गया सवाल', mila: 'मशीन ने क्या जोड़ा', jokhim: 'जोखिम',
  natija: 'आदमी ने माना या नहीं',
  // तंबाकू मुक्त आतिथ्य
  abhibhavak: 'अभिभावक / शिक्षक',
  email: 'ईमेल', basaav: 'ग्रामीण / शहरी', sahayata: 'सहायता चाहिए',
  naamSarvajanik: 'नाम सार्वजनिक सूची में', parivarNaam: 'परिवार का प्रदर्शन नाम',
  vayaskSadasya: 'सहमत वयस्क सदस्य', panchayat: 'पंचायत / नगर',
  gramKod: 'ग्राम कोड', sthal: 'सभा का स्थान', samuh: 'उपस्थित समूह',
  dayra: 'निर्णय का दायरा', prabhaviTithi: 'निर्णय की प्रभावी तिथि',
  pushti1: 'पुष्टिकर्ता 1', pushti1Mobile: 'पुष्टिकर्ता 1 मोबाइल',
  pushti2: 'पुष्टिकर्ता 2', pushti2Mobile: 'पुष्टिकर्ता 2 मोबाइल',
  anuvarti: 'अनुवर्ती जाँच की सहमति',
  // किसान संकल्प 23
  vayask: '18 वर्ष या अधिक', aayojanNaam: 'आयोजन का नाम',
  prakar: 'आयोजन का प्रकार', samay: 'प्रस्तावित समय',
  gatividhi: 'गतिविधि', karyayojana: 'स्थानीय कार्ययोजना',
  upvaasAnumanit: 'अनुमानित उपवास सहभागी',
  sahyogAnumanit: 'अनुमानित सहयोग सहभागी'
};

// ---- entry point ---------------------------------------------------------

/**
 * पहला ज़रूरी खाना जो ख़ाली है, वरना ''.
 *
 * सहमति के डिब्बे पर सिर्फ़ "कुछ है" काफ़ी नहीं : बिना निशान लगाए ब्राउज़र
 * उसे भेजता ही नहीं, इसलिए उसका ख़ाली आना यही कहता है कि सहमति नहीं दी गई।
 * गिनती वाले खानों में शून्य या बकवास को भी ख़ाली ही माना जाता है, क्योंकि
 * count() उन्हें आगे चलकर 0 बना देता है और पंक्ति चुपचाप बेकार बैठ जाती है।
 */
function missingFields(spec, values) {
  if (!spec.must || !spec.must.length) return '';
  var v = values || {};
  for (var i = 0; i < spec.must.length; i++) {
    var f = spec.must[i];
    var val = String(v[f] === null || v[f] === undefined ? '' : v[f]).trim();
    if (!val) return LABELS[f] || f;
    if (f === 'sankhya' || f === 'upvaasSadasya' || f === 'sadasya') {
      var n = Number(val);
      if (!isFinite(n) || Math.floor(n) < 1) return LABELS[f] || f;
    }
  }
  return '';
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return reply(false, 'खाली अनुरोध');
    var data = JSON.parse(e.postData.contents);

    // Honeypot: a real person never fills a hidden field.
    if (data.website) return reply(true, 'धन्यवाद');

    var spec = FORMS[data.form];
    if (!spec) return reply(false, 'अज्ञात फ़ॉर्म');

    // ज़रूरी खाने सचमुच भरे हैं या नहीं। यह जाँच यहाँ इसलिए है कि ब्राउज़र
    // का required सिर्फ़ ब्राउज़र में चलता है : सीधे इस पते पर भेजा गया
    // अनुरोध उसे छूता तक नहीं। 20 अक्तूबर को जाँच करते हुए मेरा अपना
    // ख़ाली अनुरोध पंक्ति बनकर बैठ गया था, और sankhya में कोई भी संख्या
    // भेजकर मुखपृष्ठ का आँकड़ा हिलाया जा सकता था। दोनों दरवाज़े यही बंद
    // करता है। सूची spec.must में है और पन्ने के required से मिलती है।
    var kami = missingFields(spec, data.values);
    if (kami) return reply(false, 'यह खाना भरना ज़रूरी है : ' + kami);

    // बीत चुके आयोजन का फ़ॉर्म। देखिए FORM_SHUT।
    var shutAt = FORM_SHUT[data.form];
    if (shutAt && Date.now() >= shutAt) {
      return reply(false, 'इस आयोजन का पंजीकरण बंद हो चुका है। पृष्ठ को ताज़ा कीजिए।');
    }

    // When a classroom submits together the page retries instead of showing an
    // error, so the same submission can arrive more than once. It carries an id
    // that is generated once and kept across those retries; the first write
    // records it and any repeat is answered as saved without writing again.
    var reqId = String(data.reqId || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 64);
    var seen = CacheService.getScriptCache();
    var seenKey = 'req-' + reqId;
    // What is remembered is the registration number, not merely "seen". A
    // retry must hand back the SAME number: the certificate is printed from
    // it, and two numbers for one person would be two certificates for one
    // registration. Forms without a number remember a plain '1'.
    var already = reqId ? seen.get(seenKey) : null;
    if (already) return reply(true, 'पहले ही सहेज लिया गया', already === '1' ? '' : already);

    // Photographs go to Drive before the lock is taken. Uploading is the slow
    // part of a submission, and holding the queue open through it is what
    // would turn a classroom into a jam. The lock guards the append alone.
    var links = saveFiles(data.files, data.form);
    var regNo = '';

    var lock = LockService.getScriptLock();
    // Appending is quick, so a minute is room for a few hundred people.
    lock.waitLock(60000);
    try {
      // Checked again inside the lock: two retries racing each other would
      // both have passed the check above.
      var twice = reqId ? seen.get(seenKey) : null;
      if (twice) return reply(true, 'पहले ही सहेज लिया गया', twice === '1' ? '' : twice);
      var sheet = getTab(spec);
      var row = [timestamp()];
      for (var i = 0; i < spec.fields.length; i++) {
        row.push(clean(data.values ? data.values[spec.fields[i]] : ''));
      }
      // A declared regNo field is filled here, never by the sender: a number
      // the browser could choose would not be unique and could be forged.
      var at = spec.fields.indexOf('regNo');
      if (at >= 0) { regNo = nextRegNo(spec, sheet); row[1 + at] = regNo; }
      row.push(links.join('\n'));
      sheet.appendRow(row);
      if (reqId) seen.put(seenKey, regNo || '1', 21600);   // six hours
    } finally {
      lock.releaseLock();
    }

    // संकट की सूचना। ताले के बाहर, क्योंकि मेल भेजना धीमा है और उसके लिए
    // क़तार रोकना उसी भीड़ को बनाता है जिससे बचना है। मेल न जा सके तो भी
    // पंक्ति सहेजी जा चुकी है, इसलिए यहाँ की चूक आदमी पर नहीं गिरती।
    if (spec.alert && SANKAT_EMAIL) {
      try {
        var mob = clean(data.values ? data.values.mobile : '');
        MailApp.sendEmail({
          to: SANKAT_EMAIL,
          subject: 'संकल्प साथी : संकट की सूचना' + (mob ? ' (वापस फ़ोन चाहिए)' : ''),
          body: 'संकल्प साथी पर अभी किसी ने संकट वाला पर्दा देखा है।\n\n' +
                'समय : ' + timestamp() + '\n' +
                'रास्ता : ' + clean(data.values ? data.values.rasta : '') + '\n' +
                'कहाँ से : ' + clean(data.values ? data.values.kahan : '') + '\n' +
                'मोबाइल : ' + (mob || 'नहीं दिया') + '\n\n' +
                (mob ? 'इस नंबर पर फ़ोन कीजिए। आदमी ने ख़ुद माँगा है।'
                     : 'नंबर नहीं दिया गया, इसलिए पलटकर संपर्क नहीं हो सकता। ' +
                       'यह सिर्फ़ गिनती के लिए है।')
        });
      } catch (mailErr) {
        // जान-बूझकर चुप। सहेजना हो चुका।
      }
    }
    // A new row changes the published figures, so the cached copy is now
    // wrong. Dropping it means the very next reader recomputes: someone who
    // has just registered sees their own entry counted, not a number up to a
    // minute old. This is what makes a live demonstration work.
    try { CacheService.getScriptCache().remove(statsCacheKey()); } catch (err2) {}
    return reply(true, 'सहेज लिया गया', regNo);
  } catch (err) {
    return reply(false, String(err));
  }
}

/**
 * GET ?stats=1  ->  the numbers shown on the home page and the dashboard.
 * Everything is derived from the rows in this spreadsheet, so a figure only
 * moves when a real submission arrives. Delete a row and the count drops.
 */
function doGet(e) {
  // संकल्प साथी खुलते वक़्त यही पूछता है। कोई शीट नहीं पढ़ी जाती, इसलिए
  // यह सस्ता है और हर बार ताज़ा जवाब देता है।
  if (e && e.parameter && e.parameter.saathi) {
    return json(JSON.stringify({
      ok: true,
      version: CODE_VERSION,
      band: SAATHI_BAND === true,
      sandesh: SAATHI_BAND === true ? SAATHI_BAND_SANDESH : ''
    }));
  }
  // मंज़ूर हो चुके जवाब। सिर्फ़ वे पंक्तियाँ लौटती हैं जिनकी मंज़ूरी खाने में
  // "हाँ" लिखा है और मंज़ूर करने वाले का नाम भरा है। बाक़ी छूट जाती हैं।
  if (e && e.parameter && e.parameter.jawab) {
    return json(JSON.stringify(manzoorJawab()));
  }
  /* पूछे गए सवाल, मिलान सुधारने के लिए। tools/sawal-lao.py यही पढ़ता है।
     इसमें कोई पहचान नहीं होती, क्योंकि शीट में भी कोई पहचान नहीं जाती।
     सबसे नई पंक्तियाँ पहले, ताकि ज़्यादा न माँगनी पड़ें। */
  if (e && e.parameter && e.parameter.sawal) {
    return json(JSON.stringify(pooche_gaye_sawal(Number(e.parameter.kitne) || 500)));
  }
  if (!e || !e.parameter || !e.parameter.stats) {
    return reply(true, 'लोकसंकल्प फ़ॉर्म सेवा चालू है');
  }
  var cache = CacheService.getScriptCache();
  var key = statsCacheKey();
  var hit = cache.get(key);
  if (hit) return json(hit);
  try {
    var out = JSON.stringify({ ok: true, version: CODE_VERSION, stats: computeStats() });
    cache.put(key, out, 60);         // a minute is plenty; keeps reads cheap
    return json(out);
  } catch (err) {
    // Return JSON rather than letting Apps Script serve an HTML error page,
    // which the site could not parse and could not report usefully.
    return reply(false, 'आँकड़े गिनने में समस्या: ' + err);
  }
}

function statsCacheKey() { return 'stats-v' + CODE_VERSION; }

// ---- संकल्प साथी के जवाबों की मंज़ूरी ------------------------------------

var JAWAB_TAB = 'जवाब';
// खाने के नाम। शीट की पहली पंक्ति से पढ़े जाते हैं, जगह से नहीं, ताकि कोई
// खाना जोड़ने या खिसकाने पर यह टूटे नहीं।
var JAWAB_COLS = ['id', 'सवाल', 'जवाब', 'स्रोत', 'मंज़ूरी', 'मंज़ूर करने वाला', 'तारीख़'];

/**
 * जवाब टैब पढ़कर सिर्फ़ मंज़ूर हो चुकी पंक्तियाँ लौटाता है।
 *
 * मंज़ूरी तब मानी जाती है जब "मंज़ूरी" खाने में हाँ (या haan, yes, y, ✓) हो
 * और "मंज़ूर करने वाला" खाने में नाम भरा हो। नाम इसलिए ज़रूरी है कि आगे
 * यह बताया जा सके कि किस जवाब को किसने मंज़ूर किया। बिना नाम की मंज़ूरी
 * अधूरी है और उसे यहाँ नहीं गिना जाता।
 *
 * कुछ भी लिखा नहीं जाता। यह सिर्फ़ पढ़ता है।
 */
function manzoorJawab() {
  var out = { ok: true, version: CODE_VERSION, kul: 0, manzoor: 0, jawab: [] };
  var ss, sh;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) {
    out.ok = false; out.message = 'शीट नहीं खुली: ' + err; return out;
  }
  sh = ss.getSheetByName(JAWAB_TAB);
  if (!sh) { out.message = 'टैब "' + JAWAB_TAB + '" अभी बना नहीं है'; return out; }
  if (sh.getLastRow() < 2) { out.message = 'टैब खाली है'; return out; }

  var vals = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var head = vals[0].map(function (h) { return String(h).trim(); });
  var at = {};
  JAWAB_COLS.forEach(function (c) { at[c] = head.indexOf(c); });
  var kami = JAWAB_COLS.filter(function (c) { return at[c] < 0; });
  if (kami.length) {
    out.ok = false;
    out.message = 'इन खानों के नाम पहली पंक्ति में नहीं मिले: ' + kami.join(', ');
    return out;
  }

  var HAAN = ['हाँ', 'हां', 'haan', 'han', 'yes', 'y', '✓', 'true'];
  for (var i = 1; i < vals.length; i++) {
    var r = vals[i];
    var id = String(r[at['id']]).trim();
    if (!id) continue;
    out.kul++;
    var m = String(r[at['मंज़ूरी']]).trim().toLowerCase();
    var by = String(r[at['मंज़ूर करने वाला']]).trim();
    if (HAAN.indexOf(m) < 0 || !by) continue;
    var a = String(r[at['जवाब']]).trim();
    if (!a) continue;
    var tar = r[at['तारीख़']];
    if (tar instanceof Date) tar = Utilities.formatDate(tar, 'Asia/Kolkata', 'yyyy-MM-dd');
    out.manzoor++;
    out.jawab.push({
      id:  id,
      a:   a,
      src: String(r[at['स्रोत']]).trim(),
      by:  by,
      on:  String(tar || '').trim()
    });
  }
  return out;
}

/**
 * Where a field's column actually is, read from the sheet's own heading row.
 *
 * A sheet only gains a newly added column when the NEXT submission is written,
 * because that is when alignHeader runs. Until then the spec has the new field
 * and the sheet does not, and a position taken from the spec lands one column
 * short. That is exactly how विद्यालय came to count the तिथि column's dates as
 * school names the moment the field was added. Reading by heading cannot drift.
 *
 * Returns an absolute index into a data row, or -1 when the sheet or the
 * column is not there yet, which callers treat as "nothing to count".
 */
function colOf(ss, spec, field) {
  var sh = ss.getSheetByName(spec.tab);
  if (!sh || sh.getLastColumn() < 1) return -1;
  var want = LABELS[field] || field;
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  for (var i = 0; i < head.length; i++) {
    if (String(head[i]).trim() === want) return i;
  }
  return -1;
}

/**
 * One village written by many hands is still one village. Case and stray
 * spaces are levelled; spelling and script are not. Someone typing the name
 * in English as well as Hindi therefore counts twice, which is accepted:
 * guessing that two spellings mean the same place would be worse than the
 * occasional duplicate.
 */
/* The विद्यालय field on the सभा report is required, so someone whose सभा had
   no school attached still has to write something. These are the answers they
   write. Counting them would invent schools called "नहीं" and "लागू नहीं". */
var NOT_A_PLACE = {
  'लागू नहीं': 1, 'लागूनहीं': 1, 'लागु नहीं': 1, 'नहीं': 1, 'नही': 1, 'ना': 1, 'न': 1,
  'कोई नहीं': 1, 'कोई नही': 1, 'कुछ नहीं': 1, 'शून्य': 1, 'निरंक': 1,
  'na': 1, 'n/a': 1, 'nil': 1, 'none': 1, 'no': 1, 'not applicable': 1, 'nai': 1,
  '-': 1, '--': 1, '---': 1, '.': 1, '0': 1, 'x': 1, '*': 1
};

/* A place name worth counting: present, more than one character, and not one
   of the refusals above. */
function isPlace(normalised) {
  return !!normalised && normalised.length > 1 && !NOT_A_PLACE[normalised];
}

/* जगह का नाम एक ही रूप में लाना।

   जिला, राज्य और देश, तीनों फ़ॉर्म में ड्रॉपडाउन हैं, इसलिए वहाँ से हमेशा
   देवनागरी नाम ही आता है। पर Sheet में पंक्तियाँ हाथ से भी भरी जाती हैं,
   और तब कोई "churu" या "ajmer" लिख देता है। नतीजा यह कि पृष्ठ पर चूरू और
   churu दो अलग जिले बनकर बैठ जाते हैं, और जिलों की गिनती भी बढ़ी हुई
   दिखती है। 26 सितम्बर को ऐसी चार पंक्तियाँ मिलीं।

   नीचे की तालिका अंग्रेज़ी में लिखे रूपों को देवनागरी नाम पर ले आती है।
   मिलान करते समय छोटे-बड़े अक्षर और बीच की जगह नहीं देखी जाती, इसलिए
   "Sri Ganganagar", "sriganganagar" और "SRIGANGANAGAR", तीनों एक ही जगह
   पहुँचते हैं। जो नाम तालिका में नहीं है वह जैसा आया वैसा ही रहता है,
   इसलिए गाँवों के नाम इससे नहीं बिगड़ते। */
var PLACE_ALIAS = {
  // जिले
  'ajmer': 'अजमेर',
  'alwar': 'अलवर',
  'udaipur': 'उदयपुर',
  'karauli': 'करौली',
  'kotputlibehror': 'कोटपूतली-बहरोड़',
  'kotputlibahror': 'कोटपूतली-बहरोड़',
  'kotputli': 'कोटपूतली-बहरोड़',
  'kota': 'कोटा',
  'khairthaltijara': 'खैरथल-तिजारा',
  'khairthal': 'खैरथल-तिजारा',
  'chittorgarh': 'चित्तौड़गढ़',
  'chittaurgarh': 'चित्तौड़गढ़',
  'chittor': 'चित्तौड़गढ़',
  'churu': 'चूरू',
  'chooru': 'चूरू',
  'jaipur': 'जयपुर',
  'jalore': 'जालौर',
  'jalor': 'जालौर',
  'jaisalmer': 'जैसलमेर',
  'jodhpur': 'जोधपुर',
  'jhalawar': 'झालावाड़',
  'jhunjhunu': 'झुंझुनू',
  'jhunjhunun': 'झुंझुनू',
  'jhujhunu': 'झुंझुनू',
  'tonk': 'टोंक',
  'deeg': 'डीग',
  'dig': 'डीग',
  'didwanakuchaman': 'डीडवाना-कुचामन',
  'didwana': 'डीडवाना-कुचामन',
  'dungarpur': 'डूंगरपुर',
  'doongarpur': 'डूंगरपुर',
  'dausa': 'दौसा',
  'dholpur': 'धौलपुर',
  'dhaulpur': 'धौलपुर',
  'nagaur': 'नागौर',
  'nagor': 'नागौर',
  'pali': 'पाली',
  'pratapgarh': 'प्रतापगढ़',
  'phalodi': 'फलौदी',
  'falodi': 'फलौदी',
  'banswara': 'बांसवाड़ा',
  'barmer': 'बाड़मेर',
  'badmer': 'बाड़मेर',
  'baran': 'बारां',
  'balotra': 'बालोतरा',
  'bikaner': 'बीकानेर',
  'bundi': 'बूंदी',
  'boondi': 'बूंदी',
  'beawar': 'ब्यावर',
  'bharatpur': 'भरतपुर',
  'bhilwara': 'भीलवाड़ा',
  'rajsamand': 'राजसमंद',
  'sriganganagar': 'श्रीगंगानगर',
  'sriganganagar': 'श्रीगंगानगर',
  'ganganagar': 'श्रीगंगानगर',
  'shriganganagar': 'श्रीगंगानगर',
  'salumbar': 'सलूम्बर',
  'sawaimadhopur': 'सवाई माधोपुर',
  'sawaimadhopur': 'सवाई माधोपुर',
  'sirohi': 'सिरोही',
  'sikar': 'सीकर',
  'hanumangarh': 'हनुमानगढ़',
  'hanumagarh': 'हनुमानगढ़',
  // राज्य
  'andhrapradesh': 'आंध्र प्रदेश',
  'arunachalpradesh': 'अरुणाचल प्रदेश',
  'assam': 'असम',
  'bihar': 'बिहार',
  'chhattisgarh': 'छत्तीसगढ़',
  'goa': 'गोवा',
  'gujarat': 'गुजरात',
  'haryana': 'हरियाणा',
  'himachalpradesh': 'हिमाचल प्रदेश',
  'jharkhand': 'झारखंड',
  'karnataka': 'कर्नाटक',
  'kerala': 'केरल',
  'madhyapradesh': 'मध्य प्रदेश',
  'maharashtra': 'महाराष्ट्र',
  'manipur': 'मणिपुर',
  'meghalaya': 'मेघालय',
  'mizoram': 'मिज़ोरम',
  'nagaland': 'नागालैंड',
  'odisha': 'ओडिशा',
  'orissa': 'ओडिशा',
  'punjab': 'पंजाब',
  'sikkim': 'सिक्किम',
  'tamilnadu': 'तमिलनाडु',
  'tamilnadu': 'तमिलनाडु',
  'telangana': 'तेलंगाना',
  'tripura': 'त्रिपुरा',
  'uttarpradesh': 'उत्तर प्रदेश',
  'uttarakhand': 'उत्तराखंड',
  'westbengal': 'पश्चिम बंगाल',
  'andamanandnicobar': 'अंडमान और निकोबार',
  'andaman': 'अंडमान और निकोबार',
  'chandigarh': 'चंडीगढ़',
  'delhi': 'दिल्ली',
  'newdelhi': 'दिल्ली',
  'jammuandkashmir': 'जम्मू और कश्मीर',
  'jammukashmir': 'जम्मू और कश्मीर',
  'jk': 'जम्मू और कश्मीर',
  'ladakh': 'लद्दाख',
  'lakshadweep': 'लक्षद्वीप',
  'puducherry': 'पुडुचेरी',
  'pondicherry': 'पुडुचेरी',
  'rajasthan': 'राजस्थान',
  // देश
  'uae': 'संयुक्त अरब अमीरात',
  'uae': 'संयुक्त अरब अमीरात',
  'unitedarabemirates': 'संयुक्त अरब अमीरात',
  'dubai': 'संयुक्त अरब अमीरात',
  'sharjah': 'संयुक्त अरब अमीरात',
  'abudhabi': 'संयुक्त अरब अमीरात',
  'usa': 'अमेरिका',
  'usa': 'अमेरिका',
  'unitedstates': 'अमेरिका',
  'america': 'अमेरिका',
  'saudiarabia': 'सऊदी अरब',
  'saudi': 'सऊदी अरब',
  'malaysia': 'मलेशिया',
  'kuwait': 'कुवैत',
  'oman': 'ओमान',
  'qatar': 'क़तर',
  'uk': 'ब्रिटेन',
  'uk': 'ब्रिटेन',
  'unitedkingdom': 'ब्रिटेन',
  'britain': 'ब्रिटेन',
  'england': 'ब्रिटेन',
  'canada': 'कनाडा',
  'australia': 'ऑस्ट्रेलिया',
  'nepal': 'नेपाल',
  'singapore': 'सिंगापुर',
  'southafrica': 'दक्षिण अफ़्रीका',
  'srilanka': 'श्रीलंका',
  'srilanka': 'श्रीलंका',
  'bahrain': 'बहरीन',
  'newzealand': 'न्यूज़ीलैंड',
  'germany': 'जर्मनी',
  'italy': 'इटली',
  'mauritius': 'मॉरीशस',
  'fiji': 'फ़िजी',
  'thailand': 'थाईलैंड',
  'myanmar': 'म्यांमार',
  'burma': 'म्यांमार'
};

function normPlace(value) {
  var v = String(value === null || value === undefined ? '' : value)
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
  if (!v) return v;
  var key = v.replace(/[\s.\-_]/g, '');
  return PLACE_ALIAS[key] || v;
}

/* राजस्थान के इकतालीस जिले, tools/districts.txt से */
var RAJ_JILA = {
  'अजमेर': 1,
  'अलवर': 1,
  'उदयपुर': 1,
  'करौली': 1,
  'कोटपूतली-बहरोड़': 1,
  'कोटा': 1,
  'खैरथल-तिजारा': 1,
  'चित्तौड़गढ़': 1,
  'चूरू': 1,
  'जयपुर': 1,
  'जालौर': 1,
  'जैसलमेर': 1,
  'जोधपुर': 1,
  'झालावाड़': 1,
  'झुंझुनू': 1,
  'टोंक': 1,
  'डीग': 1,
  'डीडवाना-कुचामन': 1,
  'डूंगरपुर': 1,
  'दौसा': 1,
  'धौलपुर': 1,
  'नागौर': 1,
  'पाली': 1,
  'प्रतापगढ़': 1,
  'फलौदी': 1,
  'बांसवाड़ा': 1,
  'बाड़मेर': 1,
  'बारां': 1,
  'बालोतरा': 1,
  'बीकानेर': 1,
  'बूंदी': 1,
  'ब्यावर': 1,
  'भरतपुर': 1,
  'भीलवाड़ा': 1,
  'राजसमंद': 1,
  'श्रीगंगानगर': 1,
  'सलूम्बर': 1,
  'सवाई माधोपुर': 1,
  'सिरोही': 1,
  'सीकर': 1,
  'हनुमानगढ़': 1
};

/* भारत के राज्य और केंद्रशासित प्रदेश, फ़ॉर्म की सूची से। राजस्थान
   जानबूझकर नहीं है : वह "अन्य राज्य" नहीं है। */
var BHARAT_RAJYA = {
  'आंध्र प्रदेश': 1,
  'अरुणाचल प्रदेश': 1,
  'असम': 1,
  'बिहार': 1,
  'छत्तीसगढ़': 1,
  'गोवा': 1,
  'गुजरात': 1,
  'हरियाणा': 1,
  'हिमाचल प्रदेश': 1,
  'झारखंड': 1,
  'कर्नाटक': 1,
  'केरल': 1,
  'मध्य प्रदेश': 1,
  'महाराष्ट्र': 1,
  'मणिपुर': 1,
  'मेघालय': 1,
  'मिज़ोरम': 1,
  'नागालैंड': 1,
  'ओडिशा': 1,
  'पंजाब': 1,
  'सिक्किम': 1,
  'तमिलनाडु': 1,
  'तेलंगाना': 1,
  'त्रिपुरा': 1,
  'उत्तर प्रदेश': 1,
  'उत्तराखंड': 1,
  'पश्चिम बंगाल': 1,
  'अंडमान और निकोबार': 1,
  'चंडीगढ़': 1,
  'दादरा और नगर हवेली तथा दमन और दीव': 1,
  'दिल्ली': 1,
  'जम्मू और कश्मीर': 1,
  'लद्दाख': 1,
  'लक्षद्वीप': 1,
  'पुडुचेरी': 1
};

/* नाम असल में किस तरह की जगह है।

   27 सितम्बर को "राजस्थान" देशों की सूची में आ गया था। किसी ने फ़ॉर्म में
   "भारत से बाहर" चुनकर, फिर "अन्य देश" चुनकर, हाथ से "राजस्थान" लिख दिया।
   अब तक कोड यह मानकर चलता था कि जो देश वाले खाने में लिखा है वह देश ही है।

   इसलिए अब खाना यह तय नहीं करता कि जगह किस तरह की है, नाम तय करता है।
   जिलों की सूची में मिला तो जिला, राज्यों की सूची में मिला तो राज्य, और
   बाकी सब देश। "राजस्थान" और "भारत" किसी सूची में नहीं गिने जाते : उनसे यह
   पता ही नहीं चलता कि आदमी कहाँ का है, और अंदाज़ा लगाने से गिनती झूठी हो
   जाती। वे पंक्तियाँ "जिला दर्ज नहीं हुआ" में आती हैं, जो सच है। */
function placeKind(n) {
  if (!isPlace(n)) return '';
  if (RAJ_JILA[n]) return 'जिला';
  if (n === 'राजस्थान' || n === 'भारत' || n === 'अन्य देश') return '';
  if (BHARAT_RAJYA[n]) return 'राज्य';
  return 'देश';
}

/* जगह के खाने एक बार देख लिए जाते हैं, हर पंक्ति पर नहीं। colOf() हर बुलावे
   पर शीर्षक पंक्ति पढ़ता है, और दस फ़ॉर्मों की हज़ारों पंक्तियों पर वह महँगा
   पड़ता है। जिस फ़ॉर्म में राज्य या देश का खाना ही नहीं है वहाँ -1 आता है और
   kahanSe() सिर्फ़ जिला पढ़ता है। */
function jagahIdx(ss, spec) {
  return {
    jila:     colOf(ss, spec, 'jila'),
    rajya:    colOf(ss, spec, 'rajya'),
    desh:     colOf(ss, spec, 'desh'),
    deshAnya: colOf(ss, spec, 'deshAnya')
  };
}

/* एक पंक्ति कहाँ से आई है। नाम लौटता है और उसकी तरह, या कुछ नहीं।

   चार खाने इस क्रम में देखे जाते हैं : हाथ से लिखा देश, ड्रॉपडाउन का देश,
   राज्य, और आख़िर में जिला। जो पहले भरा मिले वही नाम लिया जाता है, और वह
   जगह किस तरह की है यह placeKind() तय करता है, खाना नहीं। 27 सितम्बर को
   किसी ने "अन्य देश" में "राजस्थान" लिख दिया था और वह देशों की सूची में जा
   बैठा; नाम से तय करने पर वह फिर नहीं हो सकता।

   जिले पर एक अतिरिक्त कड़ाई है : नाम राजस्थान के 41 जिलों में हो, तभी जिला
   गिना जाता है। जिला ड्रॉपडाउन है, पर Sheet में पंक्तियाँ हाथ से भी भरी
   जाती हैं, और वहाँ "अन्य" या गाँव का नाम भी पड़ा मिलता है। ऐसा नाम पहले
   चुपचाप देश बन जाता था। अब वह कहीं नहीं गिना जाता, जो सच है।

   यही एक विधि सब फ़ॉर्मों के लिए है। पहले इंकलाब 28 और संकल्प दूत की अपनी
   अलग नकलें थीं; एक में सुधार दूसरी में नहीं पहुँचता था। */
function kahanSe(r, idx) {
  var raj  = idx.rajya    < 0 ? '' : normPlace(r[idx.rajya]);
  var des  = idx.desh     < 0 ? '' : normPlace(r[idx.desh]);
  var desA = idx.deshAnya < 0 ? '' : normPlace(r[idx.deshAnya]);
  var naam = isPlace(desA) ? desA : (isPlace(des) ? des : raj);
  var kind = placeKind(naam);
  if (kind) return { naam: naam, kya: kind };
  // भरा तो है, पर उससे जगह का पता नहीं चलता ("राजस्थान", "भारत")
  if (isPlace(desA) || isPlace(des) || isPlace(raj)) return null;
  if (idx.jila < 0) return null;
  var d = normPlace(r[idx.jila]);
  return RAJ_JILA[d] ? { naam: d, kya: 'जिला' } : null;
}

function computeStats() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var sankalpRows  = rows(ss, FORMS.sankalp.tab);
  var sabhaRows    = rows(ss, FORMS.sabha.tab);
  var kahaniRows   = rows(ss, FORMS.kahani.tab);
  var shikshakRows = rows(ss, FORMS.shikshak.tab);
  var yuvaRows     = rows(ss, FORMS.yuva.tab);
  var sammanRows   = rows(ss, FORMS.samman.tab);
  var s21Rows      = rows(ss, FORMS.sankalp21.tab);
  var k21Rows      = rows(ss, FORMS.karuna21.tab);
  var i28Rows      = rows(ss, FORMS.inqlab28.tab);
  var sdRows       = rows(ss, FORMS.sankalpDoot.tab);
  var mdRows       = rows(ss, FORMS.matdan.tab);
  var msRows       = rows(ss, FORMS.matdanSabha.tab);
  var taRows       = rows(ss, FORMS.atithya.tab);
  var tapRows      = rows(ss, FORMS.atithyaParivar.tab);
  var tagRows      = rows(ss, FORMS.atithyaGram.tab);
  var k23Rows      = rows(ss, FORMS.kisan23.tab);
  var k23aRows     = rows(ss, FORMS.kisan23Aayojan.tab);

  /* "जुड़े हुए गाँव" हर गाँव को एक बार गिनता है, चाहे वह कितने ही फ़ॉर्मों में
     आए। एक ही गाँव के दस लोग उस गाँव को दस बार नहीं बना देते, और जिस गाँव में सभा
     हो चुकी है वहाँ का कोई व्यक्ति अलग से पंजीकरण करे तो गिनती नहीं बढ़ती।

     नाम normPlace() से होकर आता है, इसलिए "चूरू" और "churu" दो गाँव नहीं बनते।
     Sheet पर सीधे COUNTUNIQUE चलाने पर संख्या इससे कुछ ज़्यादा आएगी, कम नहीं।

     सभी छह फ़ॉर्म इसमें हैं (2 अक्तूबर से)। पहले करुणा 21, इंकलाब 28 और
     संकल्प दूत बाहर थे, इसलिए मुखपृष्ठ उन गाँवों को नहीं गिनता था जहाँ अभियान
     सचमुच पहुँच चुका था। अकेले इंकलाब 28 के गाँव बाक़ी सब मिलाकर से ज़्यादा थे। */
  var villages = {};
  [[sankalpRows, FORMS.sankalp], [sabhaRows, FORMS.sabha],
   [kahaniRows, FORMS.kahani], [yuvaRows, FORMS.yuva],
   [s21Rows, FORMS.sankalp21], [k21Rows, FORMS.karuna21],
   [i28Rows, FORMS.inqlab28], [sdRows, FORMS.sankalpDoot],
   [mdRows, FORMS.matdan], [msRows, FORMS.matdanSabha],
   [k23Rows, FORMS.kisan23], [k23aRows, FORMS.kisan23Aayojan]].forEach(function (pair) {
    var idx = colOf(ss, pair[1], 'gaon');
    if (idx < 0) return;
    pair[0].forEach(function (r) {
      var v = normPlace(r[idx]);
      if (isPlace(v)) villages[v] = 1;
    });
  });

  // The same over करुणा 21 alone: the figures printed beneath its own form
  // should be about करुणा 21 and nothing else.
  var k21Villages = {};
  var gK21 = colOf(ss, FORMS.karuna21, 'gaon');
  if (gK21 >= 0) k21Rows.forEach(function (r) {
    var v = normPlace(r[gK21]);
    if (isPlace(v)) k21Villages[v] = 1;
  });

  /* इंकलाब 28 counts four things, and two of them are counted differently
     from anything else on this sheet.

     A person registers on behalf of a household: the form asks how many
     members of the family, INCLUDING them, will keep the fast. So one entry
     is one परिवार, and it brings exactly that number of व्यक्ति. A blank,
     zero or unreadable answer still brings one person; it never brings zero,
     because somebody did register.

     The question used to ask for the number BESIDES the registrant and this
     added one. The team changed the wording on 23 September, so the +1 is
     gone. Rows written under the old wording are one short of what their
     senders meant; they are few, and correcting them in the sheet is the
     honest fix rather than carrying two rules here forever. */
  var i28Villages = {}, i28Districts = {}, i28States = {}, i28Countries = {}, i28Vyakti = 0;
  /* जिलेवार, केवल इंकलाब 28 के अपने पृष्ठ के लिए। यह डैशबोर्ड वाली
     byDistrict तालिका से अलग रखा गया है : वह तालिका "जहाँ सभा और संकल्प
     हुए" के अर्थ में प्रचारित है, और उसमें एक घरेलू उपवास जोड़ देने से उस
     संख्या का अर्थ चुपचाप बदल जाता। bahar में राजस्थान से बाहर के राज्य
     और देश आते हैं, ताकि बाहर से जुड़ने वाले को भी अपना नाम दिखे। */
  var i28ByJila = {}, i28Bahar = {};
  var bucket = function (box, naam, kya) {
    if (!box[naam]) box[naam] = { parivar: 0, vyakti: 0, kya: kya || '' };
    return box[naam];
  };
  var gI28 = colOf(ss, FORMS.inqlab28, 'gaon');
  var iI28 = jagahIdx(ss, FORMS.inqlab28);
  var sI28 = colOf(ss, FORMS.inqlab28, 'upvaasSadasya');
  /* एक पंक्ति कितने व्यक्ति लाई। ख़ाली, शून्य या बेतुका जवाब होने पर भी एक,
     क्योंकि पंजीकरण तो किसी ने किया ही है। जिलेवार तालिका भी यही गिनती
     इस्तेमाल करती है, इसलिए यह अलग से रखा गया है। */
  var i28Kul = function (r) {
    var n = sI28 < 0 ? 0 : count(r[sI28]);
    return (n < 1 || n > MAX_UPVAAS_SADASYA) ? 1 : n;
  };
  i28Rows.forEach(function (r) {
    if (gI28 >= 0) { var v = normPlace(r[gI28]); if (isPlace(v)) i28Villages[v] = 1; }

    var kul = i28Kul(r);
    i28Vyakti += kul;

    /* जगह kahanSe() से आती है, जो सब फ़ॉर्मों के लिए एक ही है। जिस पंक्ति से
       जगह का पता नहीं चलता वह किसी सूची में नहीं जाती; पृष्ठ उसे "जिनका जिला
       दर्ज नहीं हुआ" में जोड़ लेता है, और वह सच है। bahar में राजस्थान से
       बाहर के राज्य और देश आते हैं, ताकि बाहर से जुड़ने वाले को भी अपना नाम
       दिखे। */
    var b = null, j = kahanSe(r, iI28);
    if (j && j.kya === 'देश')       { i28Countries[j.naam] = 1; b = bucket(i28Bahar, j.naam, 'देश'); }
    else if (j && j.kya === 'राज्य') { i28States[j.naam] = 1;    b = bucket(i28Bahar, j.naam, 'राज्य'); }
    else if (j)                      { i28Districts[j.naam] = 1; b = bucket(i28ByJila, j.naam, 'जिला'); }
    if (b) { b.parivar++; b.vyakti += kul; }
  });

  // The same villages, counted over संकल्प 21 alone, for that page's own figure.
  var s21Villages = {};
  var g21 = colOf(ss, FORMS.sankalp21, 'gaon');
  if (g21 >= 0) s21Rows.forEach(function (r) {
    var v = normPlace(r[g21]);
    if (isPlace(v)) s21Villages[v] = 1;
  });

  /* संकल्प दूत। जगह वैसे ही गिनी जाती है जैसे इंकलाब 28 में, क्योंकि फ़ॉर्म
     में वही तीन खाने हैं : जिला, राज्य, और हाथ से लिखा हुआ देश। जगह
     kahanSe() से आती है, जो सब फ़ॉर्मों के लिए एक ही विधि है।

     गिनती व्यक्तियों की है, परिवारों की नहीं : एक पंक्ति यानी एक संकल्प दूत। */
  /* नशामुक्त मतदान की अपनी गिनती : गाँव, नागरिक, ब्लॉक, जिले।

     दोनों फ़ॉर्म एक ही गिनती में जुड़ते हैं : व्यक्ति का संकल्प और गाँव की
     सभा। गाँव, ब्लॉक और जिला जगहें हैं, इसलिए एक बार ही गिने जाते हैं,
     चाहे दोनों फ़ॉर्म से आएँ। नागरिक काम है, इसलिए जुड़ते जाते हैं। */
  var mdGaon = {}, mdBlock = {}, mdJile = {};
  var msPratibhagi = 0;

  var mdEk = function (spec, rowsArr, sankhyaBhi) {
    var g = colOf(ss, spec, 'gaon');
    var b = colOf(ss, spec, 'block');
    var j = colOf(ss, spec, 'jila');
    var n = sankhyaBhi ? colOf(ss, spec, 'sankhya') : -1;
    rowsArr.forEach(function (r) {
      if (g >= 0) { var v = normPlace(r[g]); if (isPlace(v)) mdGaon[v] = 1; }
      if (j >= 0) { var d = normPlace(r[j]); if (RAJ_JILA[d]) mdJile[d] = 1; }
      /* ब्लॉक का नाम जिले के साथ जोड़कर गिना जाता है। "बीकानेर" नाम का
         ब्लॉक एक से ज़्यादा जिलों में हो सकता है, और उन्हें एक गिन लेना
         संख्या को चुपचाप कम कर देता। */
      if (b >= 0) {
        var bl = normPlace(r[b]);
        if (isPlace(bl)) mdBlock[bl + ' | ' + (j >= 0 ? normPlace(r[j]) : '')] = 1;
      }
      if (n >= 0) msPratibhagi += count(r[n]);
    });
  };
  mdEk(FORMS.matdan, mdRows, false);
  mdEk(FORMS.matdanSabha, msRows, true);

  /* तंबाकू मुक्त आतिथ्य की अपनी गिनती।

     तीनों फ़ॉर्म की संख्याएँ अलग अलग भेजी जाती हैं और जोड़कर "कुल लोग" कभी
     नहीं निकाली जातीं। कारण वही है जो FORMS में ऊपर लिखा है : एक परिवार का
     निर्णय उसके सब सदस्यों की शपथ नहीं है, और सभा में बैठे दो सौ लोग दो सौ
     व्यक्तिगत संकल्प नहीं हैं। इसी कारण यह गिनती मुखपृष्ठ वाली "संकल्प"
     संख्या में भी नहीं जोड़ी जाती, जैसे इंकलाब 28 नहीं जोड़ा जाता।

     गाँव और जिले जगहें हैं, इसलिए तीनों फ़ॉर्म मिलाकर एक बार गिने जाते हैं।
     ये जान-बूझकर मुखपृष्ठ वाली villages और kulJileSet से अलग रखे गए हैं :
     आतिथ्य की प्रथा बदलने का निर्णय नशामुक्ति की सभा से अलग चीज़ है, और उसे
     चुपचाप उसी संख्या में मिला देने पर उस संख्या का अर्थ बदल जाता। */
  var taGaon = {}, taJile = {}, taRajya = {}, taDesh = {};
  var tapVayask = 0, tagUpasthit = 0;

  /* जिला, राज्य और देश वही kahanSe() तय करता है जो बाक़ी हर फ़ॉर्म पर लगता
     है : खाना नहीं, नाम देखकर। किसी ने "अन्य देश" में राज्य का नाम लिख दिया
     तो वह देशों की सूची में नहीं जाता। */
  var taJagah = function (spec, rowsArr) {
    var g = colOf(ss, spec, 'gaon');
    var idx = jagahIdx(ss, spec);
    rowsArr.forEach(function (r) {
      if (g >= 0) { var v = normPlace(r[g]); if (isPlace(v)) taGaon[v] = 1; }
      var j = kahanSe(r, idx);
      if (j && j.kya === 'देश')       taDesh[j.naam] = 1;
      else if (j && j.kya === 'राज्य') taRajya[j.naam] = 1;
      else if (j)                      taJile[j.naam] = 1;
    });
  };
  taJagah(FORMS.atithya, taRows);
  taJagah(FORMS.atithyaParivar, tapRows);
  taJagah(FORMS.atithyaGram, tagRows);

  /* परिवार के सहमत वयस्क। खाना वैकल्पिक है, इसलिए ख़ाली, शून्य या बेतुकी
     संख्या पर भी एक गिना जाता है : जिसने फ़ॉर्म भरा वह तो सहमत है ही। यही
     नियम इंकलाब 28 के परिवारों पर भी लगता है। */
  var tapVIdx = colOf(ss, FORMS.atithyaParivar, 'vayaskSadasya');
  tapRows.forEach(function (r) {
    tapVayask += (tapVIdx >= 0 ? count(r[tapVIdx]) : 0) || 1;
  });

  /* सभा की उपस्थिति। यह उपस्थिति है, व्यक्तिगत संकल्पों की संख्या नहीं;
     फ़ॉर्म पर भी यही लिखा है। इसीलिए नाम upasthit रखा है, sankalp नहीं। */
  var tagSIdx = colOf(ss, FORMS.atithyaGram, 'sankhya');
  if (tagSIdx >= 0) tagRows.forEach(function (r) { tagUpasthit += count(r[tagSIdx]); });

  /* "ग्राम संकल्प" वे गाँव हैं जिन्होंने पूरे गाँव या वार्ड की सार्वजनिक सभा
     में निर्णय लिया। "केवल भागीदार परिवारों का संकल्प", "एक संस्था का" और
     "एक विशिष्ट आयोजन का" इसमें नहीं गिने जाते : फ़ॉर्म पर दायरे का खाना
     इसीलिए सबसे ज़रूरी बताया गया है, और उसे अनदेखा करके गिन लेने पर एक छोटी
     बैठक पूरे गाँव का फ़ैसला दिखने लगती। एक ही गाँव की दो सभाएँ एक गाँव हैं।

     सभाओं की कुल संख्या atithyaSabhaen में अलग से जाती है, इसलिए कुछ छूटता
     नहीं; दोनों का अर्थ अलग है और दोनों भेजे जाते हैं। */
  var PURA_GAON = 'पूरे गाँव या वार्ड की सार्वजनिक सभा';
  var tagSankalpGaon = {};
  var tagDIdx = colOf(ss, FORMS.atithyaGram, 'dayra');
  var tagGIdx = colOf(ss, FORMS.atithyaGram, 'gaon');
  if (tagDIdx >= 0 && tagGIdx >= 0) tagRows.forEach(function (r) {
    if (String(r[tagDIdx] || '').trim() !== PURA_GAON) return;
    var v = normPlace(r[tagGIdx]);
    if (isPlace(v)) tagSankalpGaon[v] = 1;
  });

  /* किसान संकल्प 23 की अपनी गिनती।

     दो फ़ॉर्म, दो अलग अर्थ। व्यक्तिगत पंजीकरण गिने हुए लोग हैं। आयोजन
     सूचना में संयोजक जो संख्याएँ लिखता है वे अनुमान हैं, और 23 दिसंबर से
     पहले लिखी जाती हैं। इसीलिए दोनों कभी जोड़कर नहीं भेजी जातीं, और अनुमान
     वाले खानों के नाम में Anumanit लिखा है ताकि आगे कोई उन्हें गिनी हुई
     संख्या समझकर न छापे। मसौदे की भी यही शर्त है।

     गाँव, जिले, राज्य और देश बाक़ी हर अभियान की तरह ऊपर की साझा सूचियों में
     भी जुड़ते हैं, क्योंकि वे जगहें हैं : जिस गाँव तक अभियान पहुँचा वह
     मुखपृष्ठ की गिनती से बाहर नहीं रहना चाहिए। */
  var k23Gaon = {}, k23Jile = {}, k23Rajya = {}, k23Desh = {};
  /* जिलेवार सूची, इंकलाब 28 जैसी। parivar एक पंक्ति यानी एक पंजीकरण है,
     और vyakti उस पंजीकरण के साथ उपवास रखने वाले सदस्य। bahar में राजस्थान
     से बाहर के राज्य और देश आते हैं, ताकि बाहर से जुड़ने वाले को भी अपना
     नाम दिखे। यह सूची सिर्फ़ व्यक्तिगत पंजीकरण से बनती है : आयोजन सूचना की
     संख्याएँ अनुमान हैं और उन्हें गिनी हुई संख्या के साथ नहीं मिलाया जाता। */
  var k23ByJila = {}, k23Bahar = {};
  var k23Jagah = function (spec, rowsArr, baaltiBhi) {
    var g = colOf(ss, spec, 'gaon');
    var idx = jagahIdx(ss, spec);
    var sIdx = baaltiBhi ? colOf(ss, spec, 'upvaasSadasya') : -1;
    rowsArr.forEach(function (r) {
      if (g >= 0) { var v = normPlace(r[g]); if (isPlace(v)) k23Gaon[v] = 1; }
      var j = kahanSe(r, idx);
      var b = null;
      if (j && j.kya === 'देश')       { k23Desh[j.naam] = 1;  if (baaltiBhi) b = bucket(k23Bahar,  j.naam, 'देश'); }
      else if (j && j.kya === 'राज्य') { k23Rajya[j.naam] = 1; if (baaltiBhi) b = bucket(k23Bahar,  j.naam, 'राज्य'); }
      else if (j)                      { k23Jile[j.naam] = 1;  if (baaltiBhi) b = bucket(k23ByJila, j.naam, 'जिला'); }
      if (b) { b.parivar++; b.vyakti += (sIdx >= 0 ? count(r[sIdx]) : 0) || 1; }
    });
  };
  k23Jagah(FORMS.kisan23, k23Rows, true);
  k23Jagah(FORMS.kisan23Aayojan, k23aRows, false);

  /* सपरिवार उपवास रखने वाले कुल सदस्य। 26 नवंबर 2026 को यह खाना फ़ॉर्म में
     जोड़ा गया, इसलिए उससे पहले की पंक्तियों में यह ख़ाली है। ख़ाली, शून्य या
     बेतुकी संख्या पर एक गिना जाता है : जिसने पंजीकरण कराया वह तो उपवास रख
     ही रहा है। यही नियम इंकलाब 28 के परिवारों पर भी लगता है।

     यह kisan23Vyakti से अलग संख्या है : वह पंजीकरणों की गिनती है, यह उन
     पंजीकरणों से जुड़े लोगों की। दोनों अलग भेजी जाती हैं। */
  var k23UpvaasSadasya = 0;
  var k23SIdx2 = colOf(ss, FORMS.kisan23, 'upvaasSadasya');
  k23Rows.forEach(function (r) {
    k23UpvaasSadasya += (k23SIdx2 >= 0 ? count(r[k23SIdx2]) : 0) || 1;
  });

  var k23UpvaasAnumanit = 0, k23SahyogAnumanit = 0;
  var k23UIdx = colOf(ss, FORMS.kisan23Aayojan, 'upvaasAnumanit');
  var k23SIdx = colOf(ss, FORMS.kisan23Aayojan, 'sahyogAnumanit');
  k23aRows.forEach(function (r) {
    if (k23UIdx >= 0) k23UpvaasAnumanit += count(r[k23UIdx]);
    if (k23SIdx >= 0) k23SahyogAnumanit += count(r[k23SIdx]);
  });

  var sdGaon = {}, sdJile = {}, sdRajya = {}, sdDesh = {};
  var gSD = colOf(ss, FORMS.sankalpDoot, 'gaon');
  var iSD = jagahIdx(ss, FORMS.sankalpDoot);
  sdRows.forEach(function (r) {
    if (gSD >= 0) { var v = normPlace(r[gSD]); if (isPlace(v)) sdGaon[v] = 1; }

    var j = kahanSe(r, iSD);
    if (j && j.kya === 'देश')       sdDesh[j.naam] = 1;
    else if (j && j.kya === 'राज्य') sdRajya[j.naam] = 1;
    else if (j)                      sdJile[j.naam] = 1;
  });

  // Schools are collected from the शिक्षक form and from सभा reports, into one
  // set. A school a teacher registered and a सभा later named counts once.
  var schools = {};
  [[shikshakRows, FORMS.shikshak], [sabhaRows, FORMS.sabha]].forEach(function (pair) {
    var idx = colOf(ss, pair[1], 'vidyalaya');
    if (idx < 0) return;
    pair[0].forEach(function (r) {
      var v = normPlace(r[idx]);
      if (isPlace(v)) schools[v] = 1;
    });
  });

  var samitiIdx = colOf(ss, FORMS.sabha, 'samiti');
  var samitiyan = samitiIdx < 0 ? 0 : sabhaRows.filter(function (r) {
    return String(r[samitiIdx] || '').trim() === 'हाँ';
  }).length;

  // People who took the संकल्प together at a सभा count towards the headline
  // figure alongside those who filled the form themselves: a village that
  // pledges as one gathering is the campaign's normal path, not the exception.
  var nIdx = colOf(ss, FORMS.sabha, 'sankhya');
  var sabhaPratibhagi = 0;
  if (nIdx >= 0) sabhaRows.forEach(function (r) {
    sabhaPratibhagi += count(r[nIdx]);
  });

  /* पूरे अभियान की भौगोलिक पहुँच : जिले, राज्य और देश, हर फ़ॉर्म से जुड़कर।

     गाँवों की तरह यहाँ भी एक जगह एक बार गिनी जाती है। जो जिला संकल्प 21 में
     भी आया और इंकलाब 28 में भी, वह एक जिला है, दो नहीं। व्यक्तियों की गिनती
     इसकी उलटी है, वह हर बार गिने जाते हैं, क्योंकि वह काम है और यह जगह।

     दसों फ़ॉर्म इसमें हैं। सात फ़ॉर्मों में सिर्फ़ जिले का खाना है, इसलिए उनसे
     जिले ही आते हैं; राज्य और देश इंकलाब 28 तथा संकल्प दूत से आते हैं, जहाँ
     वे खाने बने हैं। */
  var kulJileSet = {}, kulRajyaSet = {}, kulDeshSet = {};
  [[sankalpRows, FORMS.sankalp], [sabhaRows, FORMS.sabha],
   [kahaniRows, FORMS.kahani], [shikshakRows, FORMS.shikshak],
   [yuvaRows, FORMS.yuva], [sammanRows, FORMS.samman],
   [s21Rows, FORMS.sankalp21], [k21Rows, FORMS.karuna21],
   [i28Rows, FORMS.inqlab28], [sdRows, FORMS.sankalpDoot],
   [mdRows, FORMS.matdan], [msRows, FORMS.matdanSabha],
   [k23Rows, FORMS.kisan23], [k23aRows, FORMS.kisan23Aayojan]].forEach(function (pair) {
    var idx = jagahIdx(ss, pair[1]);
    pair[0].forEach(function (r) {
      var j = kahanSe(r, idx);
      if (!j) return;
      if (j.kya === 'जिला')       kulJileSet[j.naam] = 1;
      else if (j.kya === 'राज्य') kulRajyaSet[j.naam] = 1;
      else                        kulDeshSet[j.naam] = 1;
    });
  });
  /* राजस्थान और भारत अपनी-अपनी सूची में अलग से जोड़े जाते हैं।

     फ़ॉर्म में राजस्थान का आदमी अपना जिला चुनता है, "राजस्थान" नहीं; और
     भारत का आदमी अपना राज्य चुनता है, "भारत" नहीं। इसलिए ऊपर की सूचियों में
     राजस्थान से बाहर के राज्य और भारत से बाहर के देश ही आते हैं। उन्हीं को
     "भारत के राज्य" और "देश" कहकर छाप देना झूठ होता : जिस राज्य से यह
     अभियान चल रहा है वही उसमें से छूट जाता।

     इसलिए : एक भी जिला जुड़ा है तो राजस्थान जुड़ा है, और एक भी जिला या राज्य
     जुड़ा है तो भारत जुड़ा है। दोनों अनुमान नहीं हैं, आँकड़े से निकली बात हैं। */
  var kulJileN  = Object.keys(kulJileSet).length;
  var rajyaAnya = Object.keys(kulRajyaSet).length;
  var deshAnyaN = Object.keys(kulDeshSet).length;

  var stats = {
    gaon:       Object.keys(villages).length,
    sabhaen:    sabhaRows.length,
    samitiyan:  samitiyan,
    // One consolidated number. The two halves are published too, so the
    // dashboard can always show where the figure came from.
    /* एक आदमी ने अगर सभा में भी हिस्सा लिया, संकल्प 21 भी किया, इंकलाब 28
       में भी नाम लिखाया और संकल्प दूत भी बना, तो वह चारों बार गिना जाता है।
       यह जान-बूझकर है : यह संख्या लोगों की नहीं, लिए गए संकल्पों की है। गाँव
       इसके उलटे एक बार ही गिना जाता है, क्योंकि वह जगह है, काम नहीं।

       इंकलाब 28 के व्यक्ति परिवार के सदस्य हैं, जिन्होंने ख़ुद फ़ॉर्म नहीं भरा।
       सभा के प्रतिभागी भी ऐसे ही गिने जाते हैं, आयोजक संख्या लिखता है। इसलिए
       दोनों एक ही तरह के हैं और एक ही संख्या में जुड़ते हैं। हर हिस्सा अलग से भी
       भेजा जाता है, ताकि कोई पूछे तो बताया जा सके कि यह संख्या किससे बनी है। */
    sankalp:         sankalpRows.length + sabhaPratibhagi + s21Rows.length +
                     k21Rows.length + i28Vyakti + sdRows.length +
                     mdRows.length + msPratibhagi,
    sankalpOnline:   sankalpRows.length,
    sabhaPratibhagi: sabhaPratibhagi,
    shikshak:   shikshakRows.length,
    vidyalaya:  Object.keys(schools).length,
    yuvaClub:   yuvaRows.length,
    kahaniyan:  kahaniRows.length,
    samman:     sammanRows.length,
    // संकल्प 21 is folded into the headline figure above, because one
    // campaign should publish one number. It is also reported on its own so
    // the संकल्प 21 page can show just its own participation.
    sankalp21:      s21Rows.length,
    sankalp21Gaon:  Object.keys(s21Villages).length,
    karuna21:       k21Rows.length,
    karuna21Gaon:   Object.keys(k21Villages).length,
    // इंकलाब 28. Deliberately outside the headline संकल्प figure for now:
    // folding a household pledge into a number published as individual
    // संकल्प would change what that number means without saying so.
    inqlabVyakti:   i28Vyakti,
    inqlabParivar:  i28Rows.length,
    inqlabGaon:     Object.keys(i28Villages).length,
    inqlabJile:     Object.keys(i28Districts).length,
    inqlabRajya:    Object.keys(i28States).length,
    inqlabDesh:     Object.keys(i28Countries).length,
    // संकल्प दूत : स्वयंसेवक। यह संख्या मुख्य "संकल्प" वाली गिनती से अलग
    // रखी गई है, क्योंकि संकल्प लेना और स्वयंसेवक बनना एक बात नहीं है।
    /* नशामुक्त मतदान। नागरिक वही हैं जिन्होंने अपने नाम से संकल्प लिया,
       इसलिए यह पंक्तियों की सीधी गिनती है, किसी परिवार की नहीं। */
    matdanNagrik: mdRows.length + msPratibhagi,
    matdanSabhaen: msRows.length,
    matdanGaon:   Object.keys(mdGaon).length,
    matdanBlock:  Object.keys(mdBlock).length,
    matdanJile:   Object.keys(mdJile).length,
    dootKul:    sdRows.length,
    dootGaon:   Object.keys(sdGaon).length,
    dootJile:   Object.keys(sdJile).length,
    dootRajya:  Object.keys(sdRajya).length,
    dootDesh:   Object.keys(sdDesh).length,
    /* पूरे अभियान की पहुँच, सब फ़ॉर्म जोड़कर। मुखपृष्ठ पर यही तीन छपती हैं।
       राजस्थान के जिले कुल 41 हैं, इसलिए jileKul भी भेजा जाता है : "41 में
       से 41" लिखा जा सके, और सूची बढ़े तो पृष्ठ अपने आप सही रहे। */
    kulJile:      kulJileN,
    jileKul:      Object.keys(RAJ_JILA).length,
    kulRajya:     rajyaAnya + (kulJileN > 0 ? 1 : 0),
    kulDesh:      deshAnyaN + (kulJileN > 0 || rajyaAnya > 0 ? 1 : 0),
    // नाम भी, ताकि कोई पूछे तो गिनती के पीछे की सूची दिखाई जा सके
    kulJileSuchi:  Object.keys(kulJileSet).sort(),
    kulRajyaSuchi: Object.keys(kulRajyaSet).sort(),
    kulDeshSuchi:  Object.keys(kulDeshSet).sort(),
    /* तंबाकू मुक्त आतिथ्य। ऊपर की "संकल्प" और "गाँव" वाली संख्याओं से
       जान-बूझकर अलग, कारण ऊपर लिखा है। atithyaVyakti का फ़ॉर्म 13 नवंबर
       2026 को पृष्ठ से हटा दिया गया था, इसलिए वह संख्या अब बढ़ेगी नहीं;
       पुरानी पंक्तियाँ गिनती में बनी रहती हैं। */
    atithyaVyakti:        taRows.length,
    atithyaParivar:       tapRows.length,
    atithyaParivarVayask: tapVayask,
    atithyaSabhaen:       tagRows.length,
    atithyaSabhaUpasthit: tagUpasthit,
    atithyaGramSankalp:   Object.keys(tagSankalpGaon).length,
    atithyaGaon:          Object.keys(taGaon).length,
    /* जिले और राज्य उसी नियम से जो मुखपृष्ठ पर लगता है : एक भी जिला जुड़ा है
       तो राजस्थान जुड़ा है, इसलिए वह राज्यों में एक गिना जाता है। बिना इसके
       जिस राज्य से यह अभियान चल रहा है वही उसकी अपनी गिनती से छूट जाता। */
    atithyaJile:          Object.keys(taJile).length,
    atithyaRajya:         Object.keys(taRajya).length +
                          (Object.keys(taJile).length > 0 ? 1 : 0),
    /* कुल व्यक्ति : तीनों फ़ॉर्म जोड़कर। 13 नवंबर 2026 को यह तय हुआ, ताकि
       डैशबोर्ड पर आतिथ्य की पहुँच एक संख्या में दिखे। सभा की उपस्थिति इसमें
       उसी तरह जुड़ती है जैसे मुखपृष्ठ की "संकल्प" संख्या में सभा के प्रतिभागी
       जुड़ते हैं। ध्यान रहे, यह ली गई प्रतिबद्धताओं की पहुँच है, अलग अलग
       गिने हुए लोगों की संख्या नहीं : एक ही आदमी सभा में भी बैठा हो और अपने
       घर का निर्णय भी दर्ज कराए तो दो बार गिना जाता है। हर हिस्सा ऊपर अलग
       से भेजा जाता है, ताकि कोई पूछे तो बताया जा सके कि यह किससे बना है। */
    atithyaKulVyakti:     taRows.length + tapVayask + tagUpasthit,
    /* किसान संकल्प 23. 23 दिसंबर 2026, चौधरी चरण सिंह जयंती।

       ये मुखपृष्ठ की "संकल्प" संख्या में अभी नहीं जुड़ते। वह संख्या पहले से
       प्रचारित है और इसमें चुपचाप एक नया अभियान जोड़ देने पर उसका अर्थ बदल
       जाता। जोड़ना हो तो ऊपर sankalp की पंक्ति में k23Rows.length लिख देना
       काफ़ी है, पर वह सोच-समझकर लिया गया फ़ैसला होना चाहिए, चूक नहीं।

       अनुमानित वाले दोनों खाने संयोजकों के बताए अनुमान हैं। इन्हें
       kisan23Vyakti के साथ जोड़कर कोई "कुल" नहीं बनाया जाता। */
    kisan23Vyakti:          k23Rows.length,
    kisan23UpvaasSadasya:   k23UpvaasSadasya,
    kisan23Aayojan:         k23aRows.length,
    kisan23UpvaasAnumanit:  k23UpvaasAnumanit,
    kisan23SahyogAnumanit:  k23SahyogAnumanit,
    kisan23Gaon:            Object.keys(k23Gaon).length,
    kisan23Jile:            Object.keys(k23Jile).length,
    kisan23Rajya:           Object.keys(k23Rajya).length,
    kisan23Desh:            Object.keys(k23Desh).length,
    sahayata:   0        // no form feeds this; set it in the मैनुअल आँकड़े tab
  };

  /* जिलेवार तालिका। मुखपृष्ठ की संख्याएँ और यह तालिका एक ही आँकड़े से बनें,
     वरना पढ़ने वाला जोड़कर पकड़ लेता है, और ठीक ही पकड़ता है।

     2 अक्तूबर तक यह तालिका सिर्फ़ तीन फ़ॉर्म पढ़ती थी : सभा, ऑनलाइन संकल्प,
     और संकल्प 21। नतीजा यह था कि उसका संकल्प जोड़ 2,07,926 बनता था जबकि
     मुखपृष्ठ 2,25,389 कहता था, जुड़े गाँव 1,373 बनते थे जबकि मुखपृष्ठ 3,198
     कहता था, और चार जिले (चित्तौड़गढ़, प्रतापगढ़, भरतपुर, सलूम्बर) तालिका में
     थे ही नहीं, क्योंकि वे सिर्फ़ इंकलाब 28 से जुड़े थे।

     अब वही फ़ॉर्म, उसी आधार पर गिने जाते हैं जिनसे मुखपृष्ठ की संख्या बनती
     है। जिस पंक्ति से जिला नहीं निकलता (राजस्थान से बाहर का कोई, या जिसने
     "अन्य" चुना) वह jilaBahar में जाती है। वह छिपाई नहीं जाती : स्तंभ जोड़ने
     पर ठीक मुखपृष्ठ वाली संख्या बननी चाहिए, कुछ चुपचाप ग़ायब नहीं होना
     चाहिए।

     सभाएँ और समितियाँ सिर्फ़ सभा फ़ॉर्म से आती हैं, क्योंकि वे उसी की बातें
     हैं। गाँव वहीं से आते हैं जहाँ से मुखपृष्ठ का गाँव वाला आँकड़ा आता है। */
  var byDistrict = {}, bahar = { gaon: {}, sabhaen: 0, samitiyan: 0, sankalp: 0 };
  var khana = function (jila) {
    if (!jila) return bahar;
    if (!byDistrict[jila]) byDistrict[jila] = { gaon: {}, sabhaen: 0, samitiyan: 0, sankalp: 0 };
    return byDistrict[jila];
  };
  /* एक फ़ॉर्म की सब पंक्तियाँ : जिला और गाँव हर जगह एक ही तरह निकलते हैं,
     इसलिए वह यहीं हो जाता है; बाकी जो गिनना है वह kaam बताता है। */
  var jilewar = function (rowsArr, spec, kaam) {
    var idx = jagahIdx(ss, spec);
    var g = colOf(ss, spec, 'gaon');
    rowsArr.forEach(function (r) {
      var j = kahanSe(r, idx);
      var b = khana(j && j.kya === 'जिला' ? j.naam : '');
      if (g >= 0) { var v = normPlace(r[g]); if (isPlace(v)) b.gaon[v] = 1; }
      if (kaam) kaam(b, r);
    });
  };
  var ek = function (b) { b.sankalp++; };
  jilewar(sankalpRows, FORMS.sankalp,    ek);
  jilewar(s21Rows,     FORMS.sankalp21,  ek);
  jilewar(k21Rows,     FORMS.karuna21,   ek);
  jilewar(sdRows,      FORMS.sankalpDoot, ek);
  jilewar(i28Rows,     FORMS.inqlab28,   function (b, r) { b.sankalp += i28Kul(r); });
  jilewar(sabhaRows,   FORMS.sabha,      function (b, r) {
    b.sabhaen++;
    if (nIdx >= 0) b.sankalp += count(r[nIdx]);   // same basis as the headline figure
    if (samitiIdx >= 0 && String(r[samitiIdx] || '').trim() === 'हाँ') b.samitiyan++;
  });
  /* नशामुक्त मतदान के दोनों फ़ॉर्म। ये मुखपृष्ठ के संकल्प में जुड़ते हैं
     (देखिए ऊपर, sankalp का जोड़), इसलिए यहाँ भी जुड़ने चाहिए। 29 अक्तूबर
     को जोड़कर देखा तो तालिका 2,26,623 बनती थी और मुखपृष्ठ 2,27,018 कहता
     था : फ़र्क़ ठीक 395, यानी matdanNagrik। व्यक्तिगत संकल्प एक व्यक्ति है,
     और सभा में जितने लोगों ने सामूहिक संकल्प लिया उतने। वही आधार जिससे
     matdanNagrik बनता है, वरना यही फ़र्क़ दूसरी शक्ल में लौट आएगा। */
  jilewar(mdRows, FORMS.matdan, function (b) { b.sankalp += 1; });
  var msIdx = colOf(ss, FORMS.matdanSabha, 'sankhya');
  jilewar(msRows, FORMS.matdanSabha, function (b, r) {
    if (msIdx >= 0) b.sankalp += count(r[msIdx]);
  });

  // इन दोनों में संकल्प नहीं गिना जाता, पर इनके गाँव भी जुड़े हुए गाँव हैं
  jilewar(kahaniRows,  FORMS.kahani, null);
  jilewar(yuvaRows,    FORMS.yuva,   null);

  /* इंकलाब 28 की जिलेवार सूची। सबसे बड़ा जिला पहले, ताकि पृष्ठ पर पहली
     नज़र में ही पता चले कि कहाँ सबसे ज़्यादा लोग जुड़े हैं। */
  var listOf = function (box) {
    return Object.keys(box).map(function (n) {
      return { naam: n, parivar: box[n].parivar, vyakti: box[n].vyakti, kya: box[n].kya };
    }).sort(function (a, b) { return b.vyakti - a.vyakti || b.parivar - a.parivar; });
  };
  stats.inqlabByJila = listOf(i28ByJila);
  stats.inqlabBahar  = listOf(i28Bahar);
  stats.kisan23ByJila = listOf(k23ByJila);
  stats.kisan23Bahar  = listOf(k23Bahar);

  stats.byDistrict = Object.keys(byDistrict).map(function (d) {
    return { jila: d, gaon: Object.keys(byDistrict[d].gaon).length,
             sabhaen: byDistrict[d].sabhaen, samitiyan: byDistrict[d].samitiyan,
             sankalp: byDistrict[d].sankalp };
  }).sort(function (a, b) { return (b.sabhaen + b.sankalp) - (a.sabhaen + a.sankalp); });
  // तालिका की आख़िरी पंक्ति : जिनका जिला दर्ज नहीं हुआ या जो राजस्थान से
  // बाहर के हैं। इसी से स्तंभ जोड़ने पर मुखपृष्ठ वाली संख्या बनती है।
  stats.jilaBahar = { gaon: Object.keys(bahar.gaon).length, sabhaen: bahar.sabhaen,
                      samitiyan: bahar.samitiyan, sankalp: bahar.sankalp };

  /* Optional tab "मैनुअल आँकड़े": column A a key from above, column B a number.
     Two forms:
       vidyalaya    460    replaces the counted figure and freezes it there
       vidyalaya+   452    ADDS to the counted figure
     The second is what work done before the forms existed should use: the
     figure starts from that base and still climbs with every new report, which
     a plain replacement does not. */
  var manual = ss.getSheetByName('मैनुअल आँकड़े');
  if (manual && manual.getLastRow() > 1) {
    manual.getRange(2, 1, manual.getLastRow() - 1, 2).getValues().forEach(function (r) {
      var k = String(r[0] || '').trim();
      if (!k || r[1] === '' || isNaN(Number(r[1]))) return;
      var n = Number(r[1]);
      if (k.charAt(k.length - 1) === '+') {
        var base = k.slice(0, -1).trim();
        if (base && typeof stats[base] === 'number') stats[base] += n;
      } else {
        stats[k] = n;
      }
    });
  }
  return stats;
}

/**
 * A cell read as a count: a whole number at least 0 and no larger than one
 * sabha could plausibly hold. Blanks, text and implausible values give 0.
 */
function count(value) {
  var n = Number(String(value === null || value === undefined ? '' : value).trim());
  if (!isFinite(n) || n < 0) return 0;
  n = Math.floor(n);
  return n > MAX_SABHA_SANKHYA ? 0 : n;
}

/** Data rows of a tab, header excluded; [] when the tab does not exist yet. */
function rows(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues()
           .filter(function (r) { return String(r[0] || '').trim() !== ''; });
}

function json(text) {
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}

// ---- helpers -------------------------------------------------------------

function getTab(spec) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(spec.tab);
  var head = expectedHeader(spec);
  if (!sheet) {
    sheet = ss.insertSheet(spec.tab);
    sheet.appendRow(head);
    sheet.getRange(1, 1, 1, head.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return sheet;
  }
  alignHeader(sheet, head);
  return sheet;
}

function expectedHeader(spec) {
  var head = ['समय'];
  for (var i = 0; i < spec.fields.length; i++) {
    head.push(LABELS[spec.fields[i]] || spec.fields[i]);
  }
  head.push('फ़ाइलें');
  return head;
}

/**
 * A row is written by position, so adding a field to FORMS would push every
 * later column of an existing tab one place to the right and quietly mismatch
 * the rows already saved. This puts the missing columns back where they belong
 * before anything is written, so old rows keep their meaning.
 *
 * It only acts when the sheet's header is the wanted header with columns
 * missing. A header it does not recognise (renamed or reordered by hand) is
 * left exactly as it is: guessing there would be worse than doing nothing.
 */
function alignHeader(sheet, want) {
  var width = sheet.getLastColumn();
  if (!width) {
    sheet.getRange(1, 1, 1, want.length).setValues([want]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return;
  }
  var have = sheet.getRange(1, 1, 1, width).getValues()[0].map(function (v) {
    return String(v).trim();
  });
  if (have.length === want.length && have.join('\u0000') === want.join('\u0000')) return;

  // Every existing heading must still appear in the wanted header, in order.
  var at = 0;
  for (var j = 0; j < have.length; j++) {
    while (at < want.length && want[at] !== have[j]) at++;
    if (at === want.length) return;          // not a pure addition: leave it alone
    at++;
  }

  for (var k = 0; k < want.length; k++) {
    if (String(sheet.getRange(1, k + 1).getValue()).trim() === want[k]) continue;
    if (k + 1 <= sheet.getLastColumn()) sheet.insertColumnBefore(k + 1);
    sheet.getRange(1, k + 1).setValue(want[k]).setFontWeight('bold');
  }
}

function saveFiles(files, formName) {
  var links = [];
  if (!files || !files.length) return links;
  var folder = subFolder(formName);
  var n = Math.min(files.length, MAX_FILES);
  for (var i = 0; i < n; i++) {
    var f = files[i];
    if (!f || !f.data) continue;
    var bytes = Utilities.base64Decode(f.data);
    if (bytes.length > MAX_FILE_BYTES) continue;
    var name = (f.name || ('file-' + (i + 1))).replace(/[\/\\:*?"<>|]/g, '_');
    var blob = Utilities.newBlob(bytes, f.type || 'image/jpeg',
      Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd-HHmmss') + '-' + name);
    links.push(folder.createFile(blob).getUrl());
  }
  return links;
}

/** Files live beside the spreadsheet, in one sub-folder per form. */
function subFolder(formName) {
  var ssFile = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId());
  var parents = ssFile.getParents();
  var base = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  var root = childFolder(base, FOLDER_NAME);
  return childFolder(root, formName);
}

function childFolder(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function clean(v) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Array]') v = v.join(', ');
  v = String(v);
  // A leading =, +, - or @ would be read as a formula when the sheet is opened.
  if (/^[=+\-@]/.test(v)) v = "'" + v;
  return v.length > MAX_TEXT ? v.substring(0, MAX_TEXT) : v;
}

function timestamp() {
  return Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');
}

function reply(ok, message, regNo) {
  var out = { ok: ok, version: CODE_VERSION, message: message };
  if (regNo) out.regNo = regNo;
  return ContentService
    .createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * The next registration number for a form, e.g. IN28-0001.
 *
 * Called only from inside the script lock, so the read-increment-write below
 * cannot interleave with another submission. The counter lives in script
 * properties rather than being derived from the row count, because deleting a
 * spam row must never hand the next person a number somebody already holds a
 * certificate for. On the very first call it starts above whatever rows the
 * sheet already has, so an existing tab does not restart at 1.
 */
/* पूछे गए सवालों की पंक्तियाँ लौटाता है, सबसे नई पहले।

   यह शीट किसी की पहचान नहीं रखती : उसमें सिर्फ़ सवाल, मशीन ने क्या जोड़ा,
   जोखिम और आदमी का हाँ या ना होता है। इसीलिए इसे ऐसे ही पढ़ा जा सकता है। */
function pooche_gaye_sawal(kitne) {
  var spec = FORMS.sawal;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(spec.tab);
  if (!sheet) return { ok: true, pankti: [] };
  var last = sheet.getLastRow();
  if (last < 2) return { ok: true, pankti: [] };
  var head = expectedHeader(spec);
  var shuru = Math.max(2, last - kitne + 1);
  var vals = sheet.getRange(shuru, 1, last - shuru + 1, head.length).getValues();
  var out = [];
  for (var i = vals.length - 1; i >= 0; i--) {
    var r = {};
    for (var j = 0; j < head.length; j++) r[head[j]] = String(vals[i][j] || '');
    out.push(r);
  }
  return { ok: true, kul: last - 1, pankti: out };
}

function nextRegNo(spec, sheet) {
  var props = PropertiesService.getScriptProperties();
  var key = 'regno-' + spec.tab;
  var seenSoFar = props.getProperty(key);
  var n;
  if (seenSoFar === null) {
    var dataRows = Math.max(0, sheet.getLastRow() - 1);   // minus the heading
    n = dataRows + 1;
  } else {
    n = parseInt(seenSoFar, 10) + 1;
  }
  props.setProperty(key, String(n));
  // Padded to four digits for looks, but never truncated to four: slicing the
  // last four characters would turn 12345 into 2345 and hand out a number
  // somebody already holds a certificate for.
  var num = String(n);
  while (num.length < 4) num = '0' + num;
  return (spec.regPrefix || 'LS') + '-' + num;
}
