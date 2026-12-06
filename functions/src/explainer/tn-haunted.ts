/**
 * "தமிழ்நாட்டின் டாப் 5 பயமான இடங்கள்!" — Ulagam Ippo's fourteenth video (the user's ask,
 * 2026-12-05: after Kuldhara, a 5-minute Top 5 of scary places in Tamil Nadu, each place
 * a 1-minute Short). Countdown from 5 to 1; each place: the ghost story people tell,
 * then what is really there. New "nightcam" look (green night-vision camera, REC, static)
 * and "nightcam" music; host stands still (`calmHost`), voice hushed (HORROR_VOICE).
 *
 * Facts kept straight (checked 2026-12-05); every ghost claim is told as "sila per solraanga":
 * - Alamparai Fort: by the sea near Kadappakkam, on the East Coast Road south of Chennai;
 *   built in the 1700s under the Nawabs (Carnatic), given to the French (~1750), wrecked by
 *   the British (~1760); the 2004 tsunami damaged what was left.
 * - Karikattukuppam: on the ECR, Chennai side; an old abandoned bungalow that local stories
 *   call haunted; no record of the "family died" story. Private property.
 * - Broken Bridge: where the Adyar river meets the sea, Besant Nagar / Srinivasapuram side;
 *   a bridge for the fishing people, broken in a flood and never repaired; film shoots
 *   there; strong currents at the river mouth make swimming dangerous.
 * - Demonte Colony: off St. Mary's Road, Abiramapuram / Alwarpet, Chennai; named after
 *   John de Monte, a wealthy Portuguese businessman; stories about his family and his
 *   ghost; the 2015 Tamil horror film "Demonte Colony" made it famous; people live there.
 * - Dhanushkodi: tip of Rameswaram island; a town with a railway station, church, temple,
 *   post office; the cyclone of the night of 22 Dec 1964 wrecked it; the Pamban–Dhanushkodi
 *   passenger train was washed away with over a hundred on board; afterwards declared
 *   unfit to live in; ruins of the church and station stand; visitors leave before dark.
 * Not used: death counts beyond "over a hundred" on the train, any named victims, the
 *   French/British exact years as certain (said as "1700-kal").
 */
import { HORROR_VOICE, type ExLine, type ExVideo } from "./explainer";

const L = (n: number, take: string, visual: ExLine["visual"], tamil: string, extra: Partial<ExLine> = {}): ExLine => ({ n, take, visual, tamil, ...extra });

const LINES: ExLine[] = [
  // ── The hook ──
  L(1, "k1", "dhanushkodi-church", "குல்தாரா மாதிரி பயமான இடங்கள், ராஜஸ்தான்ல மட்டும் தான் இருக்கா? இல்ல. நம்ம தமிழ்நாட்டுலயும் இருக்கு!", { host: "big", action: "whisper", overlay: { kind: "type", text: "நம்ம தமிழ்நாட்டுலயும்!" }, sfx: ["wind", "owl"] }),
  L(2, "k1", "ecr-night", "இன்னைக்கு, தமிழ்நாட்டோட டாப் ஐந்து பயமான இடங்கள். நம்பர் ஒண்ணு, உங்களை உறைய வைக்கும்.", { sub: "இன்னைக்கு, தமிழ்நாட்டோட டாப் 5 பயமான இடங்கள். நம்பர் 1, உங்களை உறைய வைக்கும்.", action: "look-up", overlay: { kind: "title", text: "டாப் 5", small: "தமிழ்நாட்டின் பயமான இடங்கள்" } }),
  L(3, "k1", "ecr-night", "நான் உங்க உலகம் இப்போ பையன். பிடிச்சிருந்தா சப்ஸ்க்ரைப் பண்ணிக்கோங்க. வாங்க, கேமராவை ஆன் பண்ணலாம்.", { action: "wave", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "கட்டாயம் இல்ல" } }),

  // ── 5: Alamparai Fort ──
  L(4, "k2", "alamparai", "சென்னையில இருந்து, கிழக்குக் கடற்கரைச் சாலையில போனா, கடலுக்குப் பக்கத்துலயே, ஒரு உடைஞ்ச கோட்டை. ஆலம்பரை கோட்டை.", { chapter: "ஆலம்பரை கோட்டை", host: "corner", action: "point", overlay: { kind: "pin", text: "ஆலம்பரை", small: "கடப்பாக்கம் · ECR" } }),
  L(5, "k2", "alamparai-sea", "ஒரு காலத்துல, அது ஒரு துறைமுகம். அங்க இருந்து, கப்பல்கள்ல உப்பும், நெய்யும், துணியும், வெளிநாட்டுக்குப் போச்சு.", { action: "nod", overlay: { kind: "list", items: ["உப்பு", "நெய்", "துணி"] } }),
  L(6, "k2", "alamparai-wall", "ஆயிரத்து எழுநூறுகள்ல, நவாப்புகள் காலத்துல கட்டின கோட்டை இது. அப்புறம், பிரெஞ்சுக்காரங்க கைக்குப் போச்சு.", { sub: "1700-கள்ல, நவாப்புகள் காலத்துல கட்டின கோட்டை இது. அப்புறம், பிரெஞ்சுக்காரங்க கைக்குப் போச்சு.", action: "nod", overlay: { kind: "flow", items: ["நவாப்புகள்", "பிரெஞ்சு", "ஆங்கிலேயர்"] } }),
  L(7, "k2", "alamparai-wall", "ஆங்கிலேயர்கள் அதைத் தகர்த்தாங்க. இரண்டாயிரத்து நாலு சுனாமி, மிச்சத்தையும் உடைச்சுப் போட்டுச்சு.", { sub: "ஆங்கிலேயர்கள் அதைத் தகர்த்தாங்க. 2004 சுனாமி, மிச்சத்தையும் உடைச்சுப் போட்டுச்சு.", action: "sad", overlay: { kind: "year", value: 2004, label: "சுனாமி" } }),
  L(8, "k2", "alamparai", "ராத்திரியில அங்க, குதிரைகள் ஓடுற சத்தமும், வாள் மோதுற சத்தமும் கேக்குதுன்னு, சிலர் சொல்றாங்க.", { action: "scared", overlay: { kind: "list", items: ["குதிரைச் சத்தம்", "வாள் சத்தம்"] }, sfx: "wind" }),
  L(9, "k2", "alamparai-wall", "இருட்டுல பார்த்தா, அந்த உடைஞ்ச சுவர்கள், யாரோ வரிசையா நிக்கிற மாதிரியே தெரியும்.", { action: "whisper", overlay: { kind: "title", text: "யாரோ நிக்கிறாங்க?" } }),
  L(10, "k2", "alamparai-sea", "உண்மை என்ன? கடல் காத்து, உடைஞ்ச சுவர்களுக்குள்ள புகுந்து, விசித்திரமான சத்தங்களை உருவாக்குது.", { action: "idea", overlay: { kind: "morph", from: "பேய்ச் சத்தம்", to: "கடல் காத்து" } }),
  L(11, "k2", "alamparai-sea", "ஆனா, சூரியன் மறையும் போது, கடலுக்கு நடுவுல நிக்குற அந்தக் கோட்டை, உண்மையிலேயே பயமா தான் இருக்கும்.", { action: "whisper", overlay: { kind: "title", text: "சூரியன் மறைஞ்சா..." } }),

  // ── 4: Karikattukuppam ──
  L(12, "k3", "bungalow", "சென்னை கிழக்குக் கடற்கரைச் சாலையில, கரிக்காட்டுக்குப்பம்னு ஒரு இடம். அங்க, ஒரு பழைய பங்களா.", { chapter: "கரிக்காட்டுக்குப்பம் பங்களா", action: "point", overlay: { kind: "pin", text: "கரிக்காட்டுக்குப்பம்", small: "ECR · சென்னை" } }),
  L(13, "k3", "bungalow-window", "பல வருஷமா, அங்க யாருமே வாழல. சுவர் எல்லாம் பாசி. ஜன்னல் எல்லாம், உடைஞ்சு கிடக்கு.", { action: "look-up", overlay: { kind: "list", items: ["யாரும் இல்ல", "பாசி சுவர்", "உடைஞ்ச ஜன்னல்"] } }),
  L(14, "k3", "bungalow", "வெளியில இருந்து பார்த்தாலே, மரங்களும் கொடிகளும், அந்த வீட்டை முழுசா மூடியிருக்கு.", { action: "look-up", overlay: { kind: "title", text: "கொடிகள் மூடிய வீடு" } }),
  L(15, "k3", "bungalow", "அந்த வீட்டுல, ஒரு குடும்பம் மர்மமா இறந்து போச்சுன்னு, ஒரு கதை சுத்திக்கிட்டு இருக்கு.", { action: "sad", overlay: { kind: "title", text: "ஒரு மர்மக் கதை" } }),
  L(16, "k3", "bungalow-window", "ராத்திரியில, ஜன்னல்ல ஒரு உருவம் நிக்குதுன்னும், அழுகைச் சத்தம் கேக்குதுன்னும், சொல்றாங்க.", { action: "scared", overlay: { kind: "list", items: ["ஜன்னல்ல உருவம்", "அழுகைச் சத்தம்"] }, sfx: "creak" }),
  L(17, "k3", "dark-door", "அந்த வழியா போறவங்க கூட, ராத்திரியில அந்த வீட்டைத் திரும்பிப் பார்க்காம, வேகமா போயிடுவாங்களாம்.", { action: "scared", overlay: { kind: "title", text: "திரும்பிப் பார்க்காதே!" } }),
  L(18, "k3", "dark-door", "ஆனா, அந்தக் கதைக்கு எந்தப் பதிவும் இல்ல. காலி வீடு, இருட்டு, காத்துல ஆடுற கதவு.", { action: "think", overlay: { kind: "flow", items: ["பதிவு இல்ல", "காலி வீடு", "இருட்டு"] } }),
  L(19, "k3", "bungalow-window", "மிச்சத்தை, நம்ம மூளையே கற்பனை பண்ணிக்குது.", { action: "nod", overlay: { kind: "title", text: "மூளையோட கற்பனை!" } }),
  L(20, "k3", "dark-door", "முக்கியமா, அது யாரோட சொந்த இடம். அனுமதி இல்லாம, உள்ள போகவே கூடாது!", { action: "point", overlay: { kind: "warning", text: "உள்ள போகாதீங்க!", small: "தனியார் இடம்" } }),

  // ── 3: Broken Bridge ──
  L(21, "k4", "broken-bridge", "சென்னை பெசன்ட் நகர். அடையாறு ஆறு கடலோட சேர்ற இடத்துல, ஒரு பாலம். பாதியிலேயே உடைஞ்சு நிக்குது.", { chapter: "உடைஞ்ச பாலம்", action: "point", overlay: { kind: "pin", text: "உடைஞ்ச பாலம்", small: "அடையாறு முகத்துவாரம்" } }),
  L(22, "k4", "broken-bridge-end", "ஒரு காலத்துல, மீனவ மக்கள் போய் வர கட்டின பாலம் இது. வெள்ளத்துல நடுவுல உடைஞ்சு போச்சு. அதுக்கு அப்புறம், யாரும் சரி பண்ணல.", { action: "sad", overlay: { kind: "morph", from: "பாலம்", to: "உடைஞ்ச பாலம்" } }),
  L(23, "k4", "broken-bridge-end", "ராத்திரியில, பாலத்தோட கடைசி முனையில, ஒரு பொண்ணு நிக்கிறதைப் பார்த்ததா, சிலர் சொல்றாங்க. கிட்டப் போனா, காணாமப் போயிடுவாளாம்!", { action: "scared", overlay: { kind: "title", text: "கடைசி முனையில் ஒரு பொண்ணு" }, sfx: "sting" }),
  L(24, "k4", "broken-bridge-end", "சிலர், அந்தப் பாலத்துல நடக்கும் போது, பின்னாடி யாரோ கூடவே நடந்து வர்ற மாதிரி இருக்குதுன்னும் சொல்றாங்க.", { action: "whisper", overlay: { kind: "title", text: "பின்னாடி யாரோ?" }, sfx: "heartbeat" }),
  L(25, "k4", "broken-bridge", "நிறைய சினிமா ஷூட்டிங், இங்க நடந்திருக்கு. பகல்ல, அழகான இடம்.", { action: "nod", overlay: { kind: "title", text: "பகல்ல அழகு", small: "சினிமா ஷூட்டிங் இடம்" } }),
  L(26, "k4", "river-mouth", "உண்மையான ஆபத்து, பேய் இல்ல. ஆறு கடலோட சேர்ற இடத்துல, தண்ணியோட இழுப்பு ரொம்ப அதிகம். அங்க, நீச்சல் அடிக்கவே கூடாது!", { action: "point", overlay: { kind: "warning", text: "நீச்சல் வேண்டாம்!", small: "தண்ணி இழுப்பு அதிகம்" } }),

  // ── 2: Demonte Colony ──
  L(27, "k4", "river-mouth", "இந்த மாதிரி இடங்கள்ல, பெரியவங்க பேய்க் கதை சொன்னதே, நம்மளைப் பாதுகாக்கத் தான்!", { action: "nod", overlay: { kind: "morph", from: "பேய் பயம்", to: "பாதுகாப்பு" } }),
  L(28, "k5", "old-mansion", "இந்தப் பேரைக் கேட்டாலே, சில பேருக்கு பயம் வந்துடும். டிமான்டி காலனி!", { chapter: "டிமான்டி காலனி", action: "whisper", overlay: { kind: "stamp", text: "டிமான்டி காலனி" } }),
  L(29, "k5", "st-marys-road", "சென்னை ஆழ்வார்பேட்டை பக்கத்துல, செயின்ட் மேரீஸ் ரோட்டுல, இருக்கு இந்த இடம்.", { action: "point", overlay: { kind: "pin", text: "டிமான்டி காலனி", small: "ஆழ்வார்பேட்டை · சென்னை" } }),
  L(30, "k5", "old-mansion", "முன்னாடி, ஜான் டி மான்டின்னு, ஒரு போர்ச்சுகீசிய பணக்காரர் இங்க இருந்தாராம். அவர் பேர் தான், இந்த இடத்துக்கு.", { action: "nod", overlay: { kind: "title", text: "ஜான் டி மான்டி", small: "போர்ச்சுகீசிய பணக்காரர்" } }),
  L(31, "k5", "mansion-window", "அவரோட குடும்பத்துக்கு ஏதோ சோகம் நடந்ததுன்னும், அவரோட ஆவி இன்னும் அங்க அலையுதுன்னும், கதைகள் சொல்லுது.", { action: "scared", overlay: { kind: "title", text: "அலையும் ஆவி?" }, sfx: "creak" }),
  L(32, "k5", "mansion-window", "ராத்திரியில, அந்தப் பழைய கட்டடத்துக்குப் பக்கத்துல போனா, யாரோ ஜன்னல் வழியா பார்க்கிற மாதிரியே இருக்குமாம்.", { action: "look-up", overlay: { kind: "title", text: "ஜன்னல்ல யாரோ?" } }),
  L(33, "k5", "film-reel", "இரண்டாயிரத்து பதினைஞ்சுல, இதே பேர்ல ஒரு தமிழ் ஹாரர் படம் வந்துச்சு. அப்புறம் தான், இந்த இடம் ரொம்ப பிரபலமாச்சு.", { sub: "2015-ல, இதே பேர்ல ஒரு தமிழ் ஹாரர் படம் வந்துச்சு. அப்புறம் தான், இந்த இடம் ரொம்ப பிரபலமாச்சு.", action: "surprised", overlay: { kind: "year", value: 2015, label: "ஹாரர் படம்" } }),
  L(34, "k5", "st-marys-road", "ஆனா உண்மை? இன்னைக்கு அங்க நிறைய மக்கள், சாதாரணமா வீடு கட்டி வாழ்ந்துட்டு இருக்காங்க. காலியான சில பழைய கட்டடங்கள் தான், கதைக்குக் காரணம்.", { action: "shrug", overlay: { kind: "morph", from: "பேய் காலனி", to: "மக்கள் வாழும் இடம்" } }),

  // ── 1: Dhanushkodi ──
  L(35, "k6", "dhanushkodi-church", "குல்தாரா மாதிரியே, ஒரே ராத்திரியில காலியான, ஒரு தமிழ் ஊர். தனுஷ்கோடி!", { chapter: "தனுஷ்கோடி", action: "whisper", overlay: { kind: "stamp", text: "தனுஷ்கோடி" }, sfx: "wind" }),
  L(36, "k6", "dhanushkodi-road", "ராமேஸ்வரம் தீவோட கடைசி முனை. ஒரு காலத்துல, அது ஒரு அழகான துறைமுக ஊர். ரயில் நிலையம், சர்ச், கோயில், தபால் நிலையம், எல்லாம் இருந்தது.", { action: "point", overlay: { kind: "list", items: ["ரயில் நிலையம்", "சர்ச்", "கோயில்", "தபால் நிலையம்"] } }),
  L(37, "k6", "storm-sea", "ஆயிரத்து தொள்ளாயிரத்து அறுபத்தி நாலு, டிசம்பர் இருபத்தி ரெண்டு, ராத்திரி. ஒரு பயங்கரமான புயல் அடிச்சது.", { sub: "1964, டிசம்பர் 22, ராத்திரி. ஒரு பயங்கரமான புயல் அடிச்சது.", action: "scared", overlay: { kind: "year", value: 1964, label: "டிசம்பர் 22 ராத்திரி" }, sfx: "boom" }),
  L(38, "k6", "pamban-bridge", "பாம்பன்ல இருந்து வந்த ஒரு பயணிகள் ரயில், அதுல இருந்த நூத்துக்கும் மேற்பட்ட பேரோட, கடல் அலையில அடிச்சுக்கிட்டுப் போச்சு.", { action: "sad", overlay: { kind: "title", text: "ரயிலையே அடிச்சுப் போன அலை" } }),
  L(39, "k6", "pamban-bridge", "அந்த ரயில்ல இருந்த ஒருத்தர் கூட, உயிரோட திரும்பல.", { action: "sad", overlay: { kind: "title", text: "யாரும் திரும்பல" } }),
  L(40, "k6", "dhanushkodi-station", "ஒரே ராத்திரியில, அந்த ஊரே அழிஞ்சு போச்சு. அதுக்கு அப்புறம், மனுஷங்க வாழ லாயக்கில்லாத இடம்னு, அரசு அறிவிச்சது.", { action: "sad", overlay: { kind: "morph", from: "துறைமுக ஊர்", to: "பேய் நகரம்" } }),
  L(41, "k6", "dhanushkodi-church", "இன்னைக்கும், உடைஞ்ச சர்ச்சும், ரயில் நிலையமும், மணல்ல புதைஞ்சு கிடக்கு. சுற்றுலாப் பயணிகள், இருட்டுறதுக்குள்ள திரும்பிடணும்.", { action: "look-up", overlay: { kind: "title", text: "இருட்டுறதுக்குள்ள திரும்புங்க" }, sfx: "owl" }),
  L(42, "k6", "dhanushkodi-station", "ராத்திரியில, அலைச் சத்தத்தோட சேர்ந்து, ஒரு ரயில் விசில் சத்தம் கேக்குதுன்னு, அங்க ஒரு கதை உண்டு.", { action: "whisper", overlay: { kind: "title", text: "ரயில் விசில் சத்தம்?" }, sfx: "wind" }),
  L(43, "k6", "dhanushkodi-tip", "இங்க பேய் இல்ல. ஆனா, இயற்கையோட கோபம் எவ்வளவு பயங்கரமானதுன்னு, இந்த ஊர், இன்னும் சொல்லிக்கிட்டே இருக்கு.", { action: "nod", overlay: { kind: "type", text: "இயற்கையோட கோபம்..." } }),

  // ── Goodbye ──
  L(44, "k7", "ecr-night", "இந்த ஐந்துல, நீங்க எந்த இடத்துக்கு ராத்திரியில போவீங்க? கமெண்ட்ல சொல்லுங்க!", { chapter: "டாட்டா!", host: "big", action: "think", overlay: { kind: "type", text: "எந்த இடம்?" } }),
  L(45, "k7", "dhanushkodi-tip", "உங்க ஊர்ல ஏதாவது பயமான இடம் இருந்தா, அதையும் சொல்லுங்க. அடுத்த வீடியோல பார்க்கலாம்.", { action: "point", overlay: { kind: "title", text: "உங்க ஊர் பயமான இடம்?" } }),
  L(46, "k7", "ecr-night", "பிடிச்சிருந்தா, சப்ஸ்க்ரைப் பண்ணிக்கோங்க. கேமராவை ஆஃப் பண்ணலாம். பை பை!", { action: "wave", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "பை பை!" }, sfx: "howl" }),
];

/** Wikimedia Commons searches for each picture; `file` pins an exact file once one is chosen. Places over faces. */
const IMAGES: ExVideo["images"] = {
  "ecr-night": { q: "East Coast Road Chennai night", file: "File:East Coast Road Chennai.jpg" },
  alamparai: { q: "Alamparai Fort", file: "File:Alamparai Fort.JPG" },
  "alamparai-wall": { q: "Alamparai fort ruins wall", file: "File:Alamparai Fort Wall.jpg" },
  "alamparai-sea": { q: "Alamparai fort sea", file: "File:Alamparai fort (1).jpg" },
  bungalow: { q: "abandoned bungalow India overgrown", file: "File:An abandoned house at Golen rock Tamilnadu India.jpg" },
  "bungalow-window": { q: "abandoned house broken window" },
  "dark-door": { q: "abandoned house door dark", file: "File:Abandoned house in Andhra.jpg" },
  "broken-bridge": { q: "Broken Bridge Chennai", file: "File:Adyar Broken Bridge.jpg" },
  "broken-bridge-end": { q: "Broken bridge Adyar Besant Nagar", file: "File:Broken Bridge - Adyar River.jpg" },
  "river-mouth": { q: "Adyar estuary sea", file: "File:Adyar estuary broken bridge panorama.jpg" },
  "old-mansion": { q: "old colonial bungalow Chennai abandoned", file: "File:An abandoned house in Mandrem, North Goa.jpg" },
  "mansion-window": { q: "abandoned mansion window night", file: "File:Abandoned house Alisagar.jpg" },
  "st-marys-road": { q: "Alwarpet Chennai street", file: "File:South Chennai aerial 2.jpg" },
  "film-reel": { q: "film reel cinema projector", file: "File:Movie film 35 soundtrack.jpg" },
  "dhanushkodi-church": { q: "Dhanushkodi church ruins", file: "File:Dhanushkodi church ruin.jpg" },
  "dhanushkodi-road": { q: "Dhanushkodi road sea" },
  "dhanushkodi-station": { q: "Dhanushkodi railway station ruins" },
  "dhanushkodi-tip": { q: "Arichal Munai Dhanushkodi" },
  "storm-sea": { q: "cyclone storm sea waves" },
  "pamban-bridge": { q: "Pamban bridge train" },
};

export const TN_HAUNTED: ExVideo = {
  slug: "14 TN Top 5 Bayam",
  title: "தமிழ்நாட்டின் டாப் 5 பயமான இடங்கள்! நம்பர் 1 ஒரே ராத்திரியில அழிஞ்ச ஊர் | Haunted Places Tamil Nadu",
  lines: LINES,
  images: IMAGES,
  shortTag: "டாப் 5 பயமான இடங்கள்",
  clean: true,
  calmHost: true,
  countdown: true,
  look: "nightcam",
  music: "nightcam",
  thumb: {
    visual: "dhanushkodi-church",
    lines: [
      { text: "தமிழ்நாட்டின்", size: 100, fill: "#C9FFC0" },
      { text: "டாப் 5", size: 200, fill: "#FF3B3B" },
      { text: "பயமான இடங்கள்!", size: 110, fill: "#F7F7F2" },
    ],
  },
  ...HORROR_VOICE,
};
