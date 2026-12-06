/**
 * "குல்தாரா: ஒரே ராத்திரியில காலியான ஊர்!" — Ulagam Ippo's thirteenth video, its second
 * horror one (the user's ask, 2026-12-05): the legend of the Rajasthan village that
 * emptied in one night told first, then what history says. New "ruins" look (moonlit
 * desert, blowing sand, pictures like old burnt photographs, chapters carved into a
 * sandstone slab) and "ruins" music (desert drone, wind, a lonely flute). The host stands
 * still (no jumps, no shaking: `calmHost`), and the same voice tells it hushed (HORROR_VOICE).
 *
 * Facts kept straight (checked 2026-12-05):
 * - Kuldhara: about 18 km south-west of Jaisalmer, Rajasthan, in the Thar desert; ruins of
 *   stone houses on straight streets, with a temple; settled around the 13th century by
 *   Paliwal Brahmins (Tawarikh-i-Jaisalmer, 1899: a Paliwal named Kadhan settled first).
 *   Paliwals were known for farming the desert by catching rain water.
 * - Abandoned by the early 19th century, reason unknown. Legend: Diwan Salim Singh wanted
 *   the chief's daughter; Kuldhara and 83 other villages left in one night and cursed the
 *   land so no one could live there. All told as "solluvaanga / kadhai".
 * - Salim Singh (Mehta) was a real, much-hated diwan of Jaisalmer who taxed hard; his
 *   haveli still stands in Jaisalmer. The daughter story has no record.
 * - By 1815 most of the village's wells had dried up (Wikipedia). Theories: water running
 *   out, heavy taxes, an earthquake; probably people left over years, not in one night.
 * - Khaba, a nearby Paliwal village, also lies empty. Today Kuldhara is a protected tourist
 *   site run by the Rajasthan government, some houses restored, closed after sunset.
 * Not used: the 1825 "overnight" date as fact, paranormal-team claims, population numbers.
 */
import { HORROR_VOICE, type ExLine, type ExVideo } from "./explainer";

const L = (n: number, take: string, visual: ExLine["visual"], tamil: string, extra: Partial<ExLine> = {}): ExLine => ({ n, take, visual, tamil, ...extra });

const LINES: ExLine[] = [
  // ── The hook ──
  L(1, "k1", "kuldhara-street", "ஒரு ராத்திரி. ஒரு முழு கிராமம். காலையில விடிஞ்சு பார்த்தா, அங்க ஒரு மனுஷன் கூட இல்ல.", { host: "big", action: "whisper", overlay: { kind: "type", text: "ஒரே ராத்திரி" }, sfx: ["wind", "owl"] }),
  L(2, "k1", "kuldhara-houses", "வீடுகள் அப்படியே இருக்கு. தெருக்கள் அப்படியே இருக்கு. ஆனா மக்கள்? எல்லாரும் காணாமப் போயிட்டாங்க.", { action: "look-up", overlay: { kind: "title", text: "மக்கள் எங்கே?" } }),
  L(3, "k1", "kuldhara-ruins", "போகும் போது, அவங்க ஒரு சாபம் விட்டுட்டுப் போனாங்களாம். இனிமே இந்த ஊர்ல, யாருமே வாழ முடியாதுன்னு!", { action: "scared", overlay: { kind: "title", text: "ஒரு சாபம்!" }, sfx: "heartbeat" }),
  L(4, "k1", "kuldhara-wide", "இருநூறு வருஷம் ஆச்சு. இன்னைக்கும் அந்த ஊர்ல, யாருமே வாழல. அந்த ஊர் பேரு, குல்தாரா!", { sub: "200 வருஷம் ஆச்சு. இன்னைக்கும் அந்த ஊர்ல, யாருமே வாழல. அந்த ஊர் பேரு, குல்தாரா!", action: "surprised", overlay: { kind: "stamp", text: "குல்தாரா" } }),
  L(5, "k1", "desert-night", "அந்த ராத்திரி, நிஜமா என்ன நடந்தது? கடைசி வரைக்கும் பாருங்க. உண்மை, வேற மாதிரி இருக்கு.", { action: "think", overlay: { kind: "morph", from: "சாபமா?", to: "உண்மையா?" } }),
  L(6, "k1", "kuldhara-street", "வணக்கம் நண்பர்களே! நான் உங்க உலகம் இப்போ பையன். இந்த மாதிரி மர்மக் கதைகள் பிடிச்சிருந்தா, சப்ஸ்க்ரைப் பண்ணிக்கோங்க. பிடிச்சா மட்டும் போதும்.", { action: "wave", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "கட்டாயம் இல்ல" } }),

  // ── A village in the desert ──
  L(7, "k2", "thar-dunes", "ராஜஸ்தான். ஜெய்சால்மர் நகரத்துல இருந்து, சுமார் பதினெட்டு கிலோமீட்டர். தார் பாலைவனத்துக்கு நடுவுல இருக்கு, குல்தாரா.", { chapter: "பாலைவனத்துல ஒரு ஊர்", host: "corner", sub: "ராஜஸ்தான். ஜெய்சால்மர் நகரத்துல இருந்து, சுமார் 18 கிலோமீட்டர். தார் பாலைவனத்துக்கு நடுவுல இருக்கு, குல்தாரா.", action: "point", overlay: { kind: "pin", text: "குல்தாரா", small: "ஜெய்சால்மர் · ராஜஸ்தான்" } }),
  L(8, "k2", "kuldhara-houses", "அங்க போனா, கல்லால கட்டின நூத்துக்கணக்கான வீடுகள். கூரையே இல்ல. சுவர் மட்டும் நிக்குது.", { action: "look-up", overlay: { kind: "list", items: ["கல் வீடுகள்", "கூரை இல்ல", "சுவர் மட்டும்"] } }),
  L(9, "k2", "kuldhara-temple", "நேரான தெருக்கள். ஒரு பழைய கோயில். ஆனா, ஒரு சத்தம் கூட இல்ல. காத்து மட்டும் தான் ஊளையிடுது.", { action: "whisper", overlay: { kind: "title", text: "சத்தமே இல்ல" }, sfx: "wind" }),
  L(10, "k2", "kuldhara-ruins", "இந்த ஊரைக் கட்டினவங்க, பாலிவால் பிராமணர்கள். ஏறக்குறைய எழுநூறு வருஷத்துக்கு முன்னாடி, இங்க வந்து குடியேறினாங்க.", { sub: "இந்த ஊரைக் கட்டினவங்க, பாலிவால் பிராமணர்கள். ஏறக்குறைய 700 வருஷத்துக்கு முன்னாடி, இங்க வந்து குடியேறினாங்க.", action: "nod", overlay: { kind: "title", text: "பாலிவால் மக்கள்", small: "சுமார் 700 வருஷம் முன்னாடி" } }),
  L(11, "k2", "desert-farm", "பாலைவனத்துலயும், மழைத் தண்ணியைச் சேர்த்து வச்சு, விவசாயம் பண்ணின, ரொம்ப புத்திசாலியான மக்கள் அவங்க.", { action: "idea", overlay: { kind: "flow", items: ["மழைத் தண்ணி", "சேமிப்பு", "விவசாயம்"] } }),

  // ── The cruel diwan ──
  L(12, "k3", "jaisalmer-fort", "இப்போ, அந்தப் பயங்கரமான கதை. அந்தப் பக்கத்து ஊர்க்காரங்க, இன்னைக்கும் சொல்ற கதை இது.", { chapter: "கொடூரமான திவான்", action: "whisper", overlay: { kind: "title", text: "ஊர் சொல்லும் கதை" } }),
  L(13, "k3", "salim-haveli", "அப்போ ஜெய்சால்மர் ராஜ்யத்துல, சலீம் சிங்னு ஒரு திவான் இருந்தாரு. ரொம்ப கொடூரமானவர்னு சொல்லுவாங்க.", { action: "sad", overlay: { kind: "title", text: "திவான் சலீம் சிங்" } }),
  L(14, "k3", "salim-haveli", "மக்கள் மேல, தாங்க முடியாத அளவுக்கு வரி போட்டாராம். கட்ட முடியலைன்னா, தண்டனை.", { action: "scared", overlay: { kind: "flow", items: ["அதிக வரி", "கட்ட முடியல", "தண்டனை!"] } }),
  L(15, "k3", "kuldhara-doorway", "ஒரு நாள், குல்தாரா ஊர்த் தலைவரோட பொண்ணைப் பார்த்தாராம். அவளைக் கல்யாணம் பண்ணியே தீருவேன்னு, அடம் பிடிச்சாராம்.", { action: "look-up", overlay: { kind: "title", text: "தலைவரோட பொண்ணு" } }),
  L(16, "k3", "kuldhara-doorway", "பொண்ணைக் குடுக்கலைன்னா, ஊரையே அழிச்சிடுவேன்னு மிரட்டினாராம்! யோசிக்க, சில நாள் தான் டைம் குடுத்தாராம்.", { action: "scared", overlay: { kind: "stamp", text: "ஊரையே அழிப்பேன்!" } }),

  // ── That one night ──
  L(17, "k4", "desert-night", "அன்னைக்கு ராத்திரி, குல்தாராவும், பக்கத்து ஊர்களும், ரகசியமா ஒண்ணு கூடிப் பேசினாங்களாம்.", { chapter: "அந்த ஒரு ராத்திரி", action: "whisper", overlay: { kind: "title", text: "ரகசியக் கூட்டம்" }, sfx: "owl" }),
  L(18, "k4", "oil-lamp", "மொத்தம், எண்பத்தி நாலு ஊர்கள்னு கதை சொல்லுது. எல்லாரும் சேர்ந்து, ஒரே முடிவு எடுத்தாங்க.", { sub: "மொத்தம், 84 ஊர்கள்னு கதை சொல்லுது. எல்லாரும் சேர்ந்து, ஒரே முடிவு எடுத்தாங்க.", action: "count", overlay: { kind: "year", value: 84, label: "ஊர்கள்" } }),
  L(19, "k4", "oil-lamp", "பொண்ணைக் குடுக்க மாட்டோம். சண்டையும் போட மாட்டோம். ஊரையே விட்டுப் போயிடுவோம்!", { action: "nod", overlay: { kind: "list", items: ["பொண்ணைக் குடுக்க மாட்டோம்", "சண்டை போட மாட்டோம்", "ஊரை விட்டுப் போவோம்!"] } }),
  L(20, "k4", "thar-dunes", "அன்னைக்கு ராத்திரி, ஆயிரக்கணக்கான மக்கள், சத்தமே இல்லாம, இருட்டுல நடந்து போனாங்களாம்.", { action: "sad", overlay: { kind: "title", text: "இருட்டுல ஒரு பயணம்" }, sfx: "wind" }),
  L(21, "k4", "desert-night", "எங்க போனாங்க? யாருக்குமே தெரியாது. அவங்க போனதை, ஒருத்தர் கூட பார்க்கல.", { action: "think", overlay: { kind: "title", text: "எங்க போனாங்க?" } }),
  L(22, "k4", "kuldhara-street", "காலையில, திவானோட ஆளுங்க வந்து பார்த்தப்போ, ஊரு முழுக்க காலி! ஒரு மனுஷன் கூட இல்ல!", { action: "surprised", overlay: { kind: "stamp", text: "ஊரே காலி!" } }),

  // ── The curse ──
  L(23, "k5", "kuldhara-ruins", "போகும் போது, அவங்க இந்த மண்ணுக்கு, ஒரு சாபம் குடுத்தாங்களாம்.", { chapter: "குல்தாராவோட சாபம்", action: "whisper", overlay: { kind: "type", text: "ஒரு சாபம்..." } }),
  L(24, "k5", "kuldhara-ruins", "இனிமே, இந்த ஊர்ல யார் குடியேறினாலும், அவங்க நிம்மதியா வாழவே முடியாது!", { action: "scared", overlay: { kind: "title", text: "யாரும் வாழ முடியாது!" }, sfx: "sting" }),
  L(25, "k5", "kuldhara-houses", "அதுக்கு அப்புறம், அங்க குடியேற வந்தவங்க எல்லாம், பயந்து ஓடிட்டாங்கன்னு, கதை சொல்லுது.", { action: "sad", overlay: { kind: "flow", items: ["குடியேறினாங்க", "பயந்தாங்க", "ஓடிட்டாங்க!"] } }),
  L(26, "k5", "kuldhara-doorway", "இன்னைக்கும், ராத்திரியில அங்க, கால் சத்தமும், பேச்சுக் குரலும், வளையல் சத்தமும் கேக்குதுன்னு, சிலர் சொல்றாங்க.", { action: "look-up", overlay: { kind: "list", items: ["கால் சத்தம்", "பேச்சுக் குரல்", "வளையல் சத்தம்"] }, sfx: "creak" }),
  L(27, "k5", "kuldhara-gate", "சாயங்காலம் சூரியன் மறைஞ்சதும், குல்தாராவோட கேட்டை மூடிடுறாங்க. ராத்திரியில அங்க, யாரையும் விடறதில்ல.", { action: "whisper", overlay: { kind: "title", text: "சூரியன் மறைஞ்சா", small: "கேட் மூடிடும்" } }),
  L(28, "k5", "kuldhara-wide", "கதை இதுவரைக்கும் பிடிச்சிருந்தா, ஒரு லைக் போடுங்க. தைரியமான ஒரு நண்பருக்கு, ஷேர் பண்ணுங்க!", { action: "thumbs", overlay: { kind: "title", text: "பிடிச்சிருந்தா LIKE", small: "தைரியமான நண்பருக்கு SHARE" } }),

  // ── What history says ──
  L(29, "k6", "kuldhara-street", "சரி. இப்போ, கதையை ஒரு பக்கம் வச்சுட்டு, உண்மையைப் பார்க்கலாம்.", { chapter: "வரலாறு என்ன சொல்லுது?", action: "think", overlay: { kind: "morph", from: "கதை", to: "உண்மை" } }),
  L(30, "k6", "salim-haveli", "சலீம் சிங்ங்கிற திவான், நிஜமாவே இருந்தாரு. கடுமையா வரி வசூலிச்சவர்னு, வரலாறும் சொல்லுது.", { action: "nod", overlay: { kind: "title", text: "சலீம் சிங் நிஜம்", small: "கடுமையான வரி" } }),
  L(31, "k6", "salim-haveli", "ஜெய்சால்மர் நகரத்துல, இன்னைக்கும் அவரோட பெரிய மாளிகை நிக்குது. அதைப் பார்க்க, நிறைய பேர் போறாங்க.", { action: "point", overlay: { kind: "pin", text: "சலீம் சிங் மாளிகை", small: "ஜெய்சால்மர்" } }),
  L(32, "k6", "kuldhara-doorway", "ஆனா, அந்தப் பொண்ணு கதைக்கு, எந்த ஆதாரமும் இல்ல. ஒரே ராத்திரியில எல்லாரும் போனாங்கன்னும், எங்கயும் பதிவு இல்ல.", { action: "shrug", overlay: { kind: "list", items: ["பொண்ணு கதை: ஆதாரம் இல்ல", "ஒரே ராத்திரி: பதிவு இல்ல"] } }),

  // ── Was water the villain? ──
  L(33, "k7", "dry-well", "அப்போ, உண்மையான காரணம் என்ன? ஆய்வாளர்கள் சொல்ற முதல் காரணம், தண்ணி!", { chapter: "தண்ணி தான் வில்லனா?", action: "idea", overlay: { kind: "stamp", text: "தண்ணி!" } }),
  L(34, "k7", "dry-well", "பாலைவனத்துல, கிணறு தான் உயிர். ஆயிரத்து எண்ணூத்தி பதினைஞ்சுக்குள்ள, அந்த ஊர் கிணறுகள் பெரும்பாலும் வறண்டு போச்சுன்னு, ஒரு குறிப்பு சொல்லுது.", { sub: "பாலைவனத்துல, கிணறு தான் உயிர். 1815-க்குள்ள, அந்த ஊர் கிணறுகள் பெரும்பாலும் வறண்டு போச்சுன்னு, ஒரு குறிப்பு சொல்லுது.", action: "sad", overlay: { kind: "year", value: 1815, label: "கிணறுகள் வறண்டன" } }),
  L(35, "k7", "cracked-earth", "மழை இல்லன்னா, விவசாயம் இல்ல. விவசாயம் இல்லன்னா, வரி கட்ட முடியாது. அதுக்கு மேல, திவானோட கடுமையான வரி வேற.", { action: "count", overlay: { kind: "flow", items: ["மழை இல்ல", "விவசாயம் இல்ல", "வரி கட்ட முடியல"] } }),
  L(36, "k7", "kuldhara-ruins", "இதெல்லாம் சேர்ந்து, மக்கள் கொஞ்சம் கொஞ்சமா, பல வருஷமா, ஊரை விட்டுப் போயிருக்கலாம்னு, ஆய்வாளர்கள் சொல்றாங்க.", { action: "nod", overlay: { kind: "morph", from: "ஒரே ராத்திரி", to: "பல வருஷம்" } }),
  L(37, "k7", "kuldhara-houses", "ஒரு நிலநடுக்கம் வந்து, வீடுகள் உடைஞ்சு போச்சுன்னு கூட, ஒரு கருத்து இருக்கு.", { action: "think", overlay: { kind: "title", text: "நிலநடுக்கமா?" } }),
  L(38, "k7", "desert-night", "ஒரே ராத்திரின்னு சொன்னா, கதை பயங்கரமா இருக்கும். ஆனா உண்மை, மெதுவா நடந்த ஒரு பெரிய சோகம்.", { action: "sad", overlay: { kind: "title", text: "மெதுவான ஒரு சோகம்" } }),

  // ── Kuldhara today ──
  L(39, "k8", "thar-dunes", "அப்போ சாபம்? தண்ணியே இல்லாத பாலைவனத்துல, யாரும் புதுசா குடியேற மாட்டாங்க. அது தான், நிஜமான சாபம்!", { chapter: "இன்னைக்கு குல்தாரா", action: "shrug", overlay: { kind: "morph", from: "சாபம்", to: "தண்ணி இல்லாமை" } }),
  L(40, "k8", "khaba", "பக்கத்துல இருக்கற காபா கிராமமும், இதே மாதிரி தான். அதுவும், காலியா கிடக்கு.", { action: "point", overlay: { kind: "pin", text: "காபா கிராமம்", small: "இதுவும் காலி" } }),
  L(41, "k8", "kuldhara-street", "கூரை இல்லாத உடைஞ்ச வீடுகள். ராத்திரியில ஊளையிடுற பாலைவனக் காத்து. பேய்க் கதை பிறக்க, வேற என்ன வேணும்?", { action: "whisper", overlay: { kind: "list", items: ["உடைஞ்ச வீடுகள்", "ஊளையிடும் காத்து", "பேய்க் கதை!"] }, sfx: "wind" }),
  L(42, "k8", "kuldhara-restored", "இன்னைக்கு, குல்தாராவை ராஜஸ்தான் அரசு பாதுகாக்குது. சில வீடுகளைப் பழைய மாதிரியே சரி பண்ணி வச்சிருக்காங்க.", { action: "nod", overlay: { kind: "title", text: "பாதுகாக்கப்பட்ட இடம்" } }),
  L(43, "k8", "kuldhara-wide", "தினமும், நிறைய சுற்றுலாப் பயணிகள், அந்த அமைதியான தெருக்கள்ல நடந்து பார்க்கறாங்க.", { action: "look-up", overlay: { kind: "title", text: "சுற்றுலாத் தலம்" } }),
  L(44, "k8", "kuldhara-doorway", "கதையோ, உண்மையோ. அந்த மக்களோட வீடுகள், இன்னும் அவங்களுக்காகவே காத்திருக்கு.", { action: "sad", overlay: { kind: "type", text: "இன்னும் காத்திருக்கு..." }, sfx: "owl" }),

  // ── Goodbye ──
  L(45, "k9", "desert-night", "நீங்க குல்தாராவுக்கு, ராத்திரியில தனியா போவீங்களா? கமெண்ட்ல சொல்லுங்க!", { chapter: "டாட்டா!", host: "big", action: "think", overlay: { kind: "type", text: "ராத்திரியில போவீங்களா?" } }),
  L(46, "k9", "kuldhara-street", "அடுத்த வீடியோல, நம்ம தமிழ்நாட்டுலயே இருக்கற, டாப் ஐந்து பயமான இடங்கள்! மிஸ் பண்ணிடாதீங்க.", { sub: "அடுத்த வீடியோல, நம்ம தமிழ்நாட்டுலயே இருக்கற, டாப் 5 பயமான இடங்கள்! மிஸ் பண்ணிடாதீங்க.", action: "point", overlay: { kind: "title", text: "அடுத்து: தமிழ்நாடு", small: "டாப் 5 பயமான இடங்கள்" } }),
  L(47, "k9", "kuldhara-wide", "வீடியோ பிடிச்சிருந்தா, சப்ஸ்க்ரைப் பண்ணிக்கோங்க. இன்னைக்கு ராத்திரி, கதவைச் சாத்திட்டுத் தூங்குங்க. பை பை!", { action: "wave", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "பை பை!" }, sfx: "howl" }),
];

/** Wikimedia Commons searches for each picture; `file` pins an exact file once one is chosen. Places over faces. */
const IMAGES: ExVideo["images"] = {
  "kuldhara-street": { q: "Kuldhara village", file: "File:Kuldhara, an abandoned village at Jaiselamer, Rajasthan 05.jpg" },
  "kuldhara-houses": { q: "Kuldhara village", file: "File:Kuldhara, an abandoned village at Jaiselamer, Rajasthan 18.jpg" },
  "kuldhara-ruins": { q: "Kuldhara ruins Jaisalmer" },
  "kuldhara-wide": { q: "Kuldhara village Rajasthan" },
  "kuldhara-temple": { q: "Kuldhara temple" },
  "kuldhara-doorway": { q: "Kuldhara village", file: "File:Kuldhara, an abandoned village at Jaiselamer, Rajasthan 22.jpg" },
  "kuldhara-gate": { q: "Kuldhara", file: "File:Kuldhara 9.jpg" },
  "kuldhara-restored": { q: "Kuldhara village", file: "File:Kuldhara, an abandoned village at Jaiselamer, Rajasthan 36.jpg" },
  "desert-night": { q: "desert skies", file: "File:Desert Skies (Unsplash).jpg" },
  "thar-dunes": { q: "Sam sand dunes Jaisalmer" },
  "desert-farm": { q: "Thar desert Rajasthan India", file: "File:Thar desert Rajasthan India.jpg" },
  "jaisalmer-fort": { q: "Jaisalmer Fort at Night", file: "File:Jaisalmer Fort at Night.JPG" },
  "salim-haveli": { q: "Salim Singh ki Haveli", file: "File:Salim Singh ki Haveli, Jaisalmer.jpg" },
  "oil-lamp": { q: "oil lamp dark" },
  "dry-well": { q: "stepwell Rajasthan", file: "File:Chand Baori, stepwell.jpg" },
  "cracked-earth": { q: "drought cracked earth India" },
  khaba: { q: "Khaba Fort", file: "File:Khaba Fort.jpg" },
};

export const KULDHARA: ExVideo = {
  slug: "13 Kuldhara",
  title: "குல்தாரா: ஒரே ராத்திரியில காலியான ஊர்! 200 வருஷ சாபம் - உண்மை என்ன?",
  lines: LINES,
  images: IMAGES,
  shortTag: "குல்தாரா",
  clean: true,
  calmHost: true,
  look: "ruins",
  music: "ruins",
  thumb: {
    visual: "kuldhara-street",
    lines: [
      { text: "ஒரே ராத்திரியில", size: 110, fill: "#F3D9A4" },
      { text: "காலியான ஊர்!", size: 170, fill: "#E5403A" },
      { text: "குல்தாரா", size: 110, fill: "#F7F7F2" },
    ],
  },
  ...HORROR_VOICE,
};
