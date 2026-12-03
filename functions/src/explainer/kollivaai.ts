/**
 * "கொள்ளிவாய் பிசாசு! ராத்திரியில துரத்தும் மர்ம நெருப்பு — உண்மை என்ன?" — Ulagam
 * Ippo's twelfth video and its first horror one (the user's ask, 2026-12-03): the
 * village ghost-light told as a scary story first, then what science says it is.
 * New "horror" look (fog, ghost lights, failing-bulb flicker, a ghost flame for each
 * chapter) and "horror" music (drone, wind, out-of-tune music box, heartbeat), with
 * horror sound effects on the lines. Same boy host and voice; soft subscribe ask; 5+ min.
 *
 * Facts kept straight (checked 2026-12-03):
 * - Kollivaai pisasu / pei: Tamil folk name for ghost lights seen at night over marshes,
 *   tanks, fields and burial grounds; kolli = a burning stick, vaai = mouth. The rules
 *   (don't follow it, don't turn when called) are told as beliefs ("solluvaanga").
 * - The same lights elsewhere: will-o'-the-wisp / ignis fatuus (England); "jack-o'-lantern"
 *   was first a name for these lights; Aleya lights (Bengal marshes, fishermen take them
 *   for the ghosts of fishermen who died there); hitodama (Japan, "human soul"); Min Min
 *   lights (Australian outback).
 * - Alessandro Volta (the "volt" is named after him) found methane in 1776 in the marshes
 *   by Lake Maggiore by stirring the mud and collecting the bubbles, and suggested marsh
 *   gas could explain the lights.
 * - Main explanation today: decay without air in marshes gives methane and phosphine;
 *   diphosphane that comes with phosphine catches fire by itself in air and lights the
 *   methane — a faint bluish-green flame. Not fully reproduced in a lab yet.
 * - "Follows you": one explanation is air currents (it drifts away as you walk at it,
 *   is drawn after you as you run); the autokinetic effect makes a lone light in the
 *   dark seem to move.
 * - Seen far less now: marshes drained and built on (Chennai's Pallikaranai marsh has
 *   shrunk a lot), street lights everywhere.
 * Not used: exact marsh sizes, claims that bones' phosphorus alone makes the lights.
 */
import { HOST_VOICE, type ExLine, type ExVideo } from "./explainer";

const L = (n: number, take: string, visual: ExLine["visual"], tamil: string, extra: Partial<ExLine> = {}): ExLine => ({ n, take, visual, tamil, ...extra });

const LINES: ExLine[] = [
  // ── The hook ──
  L(1, "k1", "village-night", "ராத்திரி பன்னிரண்டு மணி. ஒரு கிராமம். சுத்தியும் கும்மிருட்டு. வயல் வரப்புல, நீங்க தனியா நடந்து போறீங்க.", { sub: "ராத்திரி 12 மணி. ஒரு கிராமம். சுத்தியும் கும்மிருட்டு. வயல் வரப்புல, நீங்க தனியா நடந்து போறீங்க.", host: "big", action: "whisper", overlay: { kind: "type", text: "ராத்திரி 12 மணி" }, sfx: ["wind", "owl"] }),
  L(2, "k1", "wisp-painting", "தூரத்துல, குளத்துக்கு மேல, ஒரு சின்ன நெருப்பு தெரியுது. அங்க யாருமே இல்ல. ஆனா அந்த நெருப்பு, மெதுவா மிதந்து வருது.", { action: "look-up", overlay: { kind: "title", text: "யாருமே இல்ல. ஆனா நெருப்பு!" }, sfx: "howl" }),
  L(3, "k1", "wisp-painting", "நீங்க நின்னா, அதுவும் நிக்குது. நீங்க ஓடினா, அது உங்க பின்னாடியே வருது!", { action: "scared", overlay: { kind: "flow", items: ["நின்னா நிக்கும்", "ஓடினா துரத்தும்!"] }, sfx: "heartbeat" }),
  L(4, "k1", "wisp-hendrich", "நம்ம ஊர் பாட்டிங்க, இதுக்கு ஒரு பேர் வச்சிருக்காங்க. கொள்ளிவாய் பிசாசு!", { action: "surprised", overlay: { kind: "stamp", text: "கொள்ளிவாய் பிசாசு!" } }),
  L(5, "k1", "marsh-fog", "இது நிஜமாவே பிசாசா? இல்ல, வேற ஏதாவதா? கடைசியில வர்ற உண்மை, உங்களை ஷாக் ஆக்கும். வாங்க, பார்க்கலாம்.", { action: "think", overlay: { kind: "morph", from: "பிசாசா?", to: "வேற ஏதாவதா?" } }),
  L(6, "k1", "village-night", "வணக்கம் நண்பர்களே! நான் உங்க உலகம் இப்போ பையன். இந்த மாதிரி மர்மக் கதைகள் பிடிச்சிருந்தா, சப்ஸ்க்ரைப் பண்ணிக்கோங்க. பிடிச்சா மட்டும் போதும்!", { action: "wave", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "கட்டாயம் இல்ல" } }),

  // ── Who is it ──
  L(7, "k2", "burning-stick", "முதல்ல, இந்தப் பேருக்கு அர்த்தம் பார்க்கலாம். கொள்ளின்னா, எரியுற கட்டை. வாய்னா, வாய்.", { chapter: "கொள்ளிவாய் பிசாசு யாரு?", host: "corner", action: "count", overlay: { kind: "list", items: ["கொள்ளி = எரியுற கட்டை", "வாய் = வாய்"] } }),
  L(8, "k2", "burning-stick", "அதாவது, வாயில நெருப்பு வச்சுக்கிட்டு, ராத்திரியில அலையுற பேய்னு, மக்கள் நம்பினாங்க.", { action: "scared", overlay: { kind: "morph", from: "கொள்ளி + வாய்", to: "வாயில நெருப்பு பேய்!" } }),
  L(9, "k2", "cemetery-fog", "இது எங்க தெரியும் தெரியுமா? சுடுகாடு, குளக்கரை, சதுப்பு நிலம், ராத்திரி வயல்வெளி.", { action: "point", overlay: { kind: "list", items: ["சுடுகாடு", "குளக்கரை", "சதுப்பு நிலம்", "ராத்திரி வயல்"] } }),
  L(10, "k2", "lake-night", "அமாவாசை இருட்டுல, மழை பெஞ்ச பிறகு தான், அதிகமா தெரியும்னு சொல்லுவாங்க.", { action: "whisper", overlay: { kind: "title", text: "அமாவாசை இருட்டு", small: "மழைக்கு அப்புறம்" } }),
  L(11, "k2", "blue-flame", "நீலமும் பச்சையும் கலந்த ஒரு நெருப்பு. புகையே இல்ல. சத்தமே இல்ல.", { action: "surprised", overlay: { kind: "list", items: ["நீலப் பச்சை நெருப்பு", "புகை இல்ல", "சத்தம் இல்ல"] } }),

  // ── Paati's warnings ──
  L(12, "k3", "oil-lamp", "கிராமத்துல, பாட்டிங்க குழந்தைங்களுக்கு, கண்டிப்பா சில விதிகள் சொல்லுவாங்க.", { chapter: "பாட்டி சொன்ன எச்சரிக்கை", action: "whisper", overlay: { kind: "title", text: "பாட்டியோட விதிகள்" } }),
  L(13, "k3", "village-night", "ஒண்ணு. ராத்திரியில அந்த வெளிச்சத்தைப் பார்த்தா, அதுக்குப் பின்னாடி போகவே கூடாது.", { action: "point", overlay: { kind: "title", text: "விதி 1", small: "பின்னாடி போகாதே!" } }),
  L(14, "k3", "village-night", "ரெண்டு. பின்னாடி இருந்து யாராவது உங்க பேரைக் கூப்பிட்டா, திரும்பிப் பார்க்கவே கூடாது!", { action: "scared", overlay: { kind: "title", text: "விதி 2", small: "திரும்பிப் பார்க்காதே!" }, sfx: "creak" }),
  L(15, "k3", "lake-night", "ஏன்னா, அந்த வெளிச்சம், ஆளை ஏமாத்தி, குளத்துக்குள்ளயோ, சேத்துக்குள்ளயோ கூட்டிட்டுப் போயிடும்னு, நம்பினாங்க.", { action: "sad", overlay: { kind: "flow", items: ["வெளிச்சம்", "பின்னாடி போனா", "குளம்!"] } }),
  L(16, "k3", "wisp-janny", "கேக்கவே பயமா இருக்குல்ல? ஆனா, ஒரு ஆச்சரியம். இந்தக் கதை, நம்ம ஊர்ல மட்டும் இல்ல!", { action: "surprised", overlay: { kind: "title", text: "நம்ம ஊர்ல மட்டும் இல்ல!" } }),

  // ── The same ghost round the world ──
  L(17, "k4", "wisp-hendrich", "இங்கிலாந்துல, இதுக்குப் பேரு, வில் ஓ தி விஸ்ப். வழிப்போக்கர்களை வழி தவற வைக்கிற ஆவின்னு சொல்லுவாங்க.", { chapter: "உலகம் முழுக்க இதே பேய்", sub: "இங்கிலாந்துல, இதுக்குப் பேரு, Will-o'-the-wisp. வழிப்போக்கர்களை வழி தவற வைக்கிற ஆவின்னு சொல்லுவாங்க.", action: "point", overlay: { kind: "pin", text: "இங்கிலாந்து", small: "Will-o'-the-wisp" } }),
  L(18, "k4", "jack-o-lantern", "ஹாலோவீன் பூசணி விளக்கு, ஜாக் ஓ லாண்டர்ன் இருக்கே. அந்தப் பேரு கூட, முதல்ல இந்த மர்ம வெளிச்சத்துக்குத் தான் இருந்தது!", { sub: "ஹாலோவீன் பூசணி விளக்கு, Jack-o'-lantern இருக்கே. அந்தப் பேரு கூட, முதல்ல இந்த மர்ம வெளிச்சத்துக்குத் தான் இருந்தது!", action: "surprised", overlay: { kind: "morph", from: "மர்ம வெளிச்சம்", to: "Jack-o'-lantern" } }),
  L(19, "k4", "sundarbans", "வங்காளத்துல, சதுப்புக் காட்டுல மீன் பிடிக்கிறவங்க, இதை ஆலேயா வெளிச்சம்னு சொல்றாங்க. அங்க இறந்து போன மீனவர்களோட ஆவின்னு பயப்படுறாங்க.", { action: "scared", overlay: { kind: "pin", text: "வங்காளம்", small: "ஆலேயா வெளிச்சம்" } }),
  L(20, "k4", "hitodama", "ஜப்பான்ல, இதுக்குப் பேரு ஹிட்டோடாமா. மனுஷனோட உயிரே, நெருப்புப் பந்தா பறக்குதுன்னு நம்பினாங்க.", { action: "look-up", overlay: { kind: "pin", text: "ஜப்பான்", small: "ஹிட்டோடாமா" } }),
  L(21, "k4", "outback-night", "ஆஸ்திரேலியாவுல, மின் மின் வெளிச்சம். ஒரே மாதிரி வெளிச்சம் தான். ஆனா ஒவ்வொரு நாட்டுலயும், ஒவ்வொரு பேய்!", { action: "shrug", overlay: { kind: "list", items: ["கொள்ளிவாய்", "Will-o'-the-wisp", "ஆலேயா", "ஹிட்டோடாமா", "மின் மின்"] } }),
  L(22, "k4", "wisp-painting", "இந்தக் கதை இதுவரைக்கும் பிடிச்சிருந்தா, ஒரு லைக் போடுங்க. பேய்க் கதைன்னா பயப்படுற ஒரு நண்பருக்கு, ஷேர் பண்ணுங்க!", { action: "thumbs", overlay: { kind: "title", text: "பிடிச்சிருந்தா LIKE", small: "பயந்தாங்கொள்ளி நண்பருக்கு SHARE" } }),

  // ── A scientist's experiment ──
  L(23, "k5", "volta", "இப்போ கதையில ஒரு ட்விஸ்ட். ஆயிரத்து எழுநூத்தி எழுபத்தி ஆறு. இத்தாலியில, அலெஸாண்ட்ரோ வோல்டான்னு ஒரு விஞ்ஞானி.", { chapter: "ஒரு விஞ்ஞானியோட சோதனை", sub: "இப்போ கதையில ஒரு ட்விஸ்ட். 1776. இத்தாலியில, அலெஸாண்ட்ரோ வோல்டான்னு ஒரு விஞ்ஞானி.", action: "surprised", overlay: { kind: "year", value: 1776, label: "இத்தாலி" } }),
  L(24, "k5", "battery", "நம்ம வீட்டு பேட்டரியில, வோல்ட்னு ஒரு அளவு எழுதியிருக்கும். அது இவரோட பேர் தான்!", { action: "idea", overlay: { kind: "morph", from: "வோல்டா", to: "Volt" } }),
  L(25, "k5", "marsh-bubbles", "அவர் ஒரு ஏரிக்கரை சதுப்புல, குச்சியால சேத்தைக் கிண்டினாரு. உடனே, தண்ணிக்குள்ள இருந்து, குமிழ் குமிழா ஏதோ வந்தது.", { action: "point-down", overlay: { kind: "title", text: "குமிழ் குமிழா!" } }),
  L(26, "k5", "methane-flame", "அந்தக் குமிழ்கள்ல இருந்த வாயுவைப் பிடிச்சு, நெருப்பு காட்டினாரு. குப்புன்னு எரிஞ்சது!", { action: "surprised", overlay: { kind: "stamp", text: "குப்புன்னு எரிஞ்சது!" } }),
  L(27, "k5", "volta", "அது தான், சதுப்பு வாயு. இன்னைக்கு அதை, மீத்தேன்னு சொல்றோம். அந்த மர்ம வெளிச்சத்துக்கு, இந்த வாயு தான் காரணமா இருக்கலாம்னு, அவர் சொன்னாரு!", { action: "idea", overlay: { kind: "flow", items: ["சதுப்பு வாயு", "மீத்தேன்", "மர்ம வெளிச்சம்?"] } }),

  // ── The secret in the mud ──
  L(28, "k6", "rotting-leaves", "குளம், சதுப்பு நிலம், சுடுகாடு. இந்த இடங்கள்ல எல்லாம், இலை, செடி, செத்துப்போன உயிரினங்கள், மண்ணுக்குள்ள மக்கிப் போகுது.", { chapter: "சேத்துக்குள்ள ஒரு ரகசியம்", action: "point-down", overlay: { kind: "list", items: ["இலை", "செடி", "செத்த உயிரினங்கள்"] } }),
  L(29, "k6", "marsh-bubbles", "தண்ணிக்கு அடியில, காத்தே இல்லாம மக்கும் போது, ரெண்டு வாயுக்கள் வருது. மீத்தேன், அப்புறம் பாஸ்ஃபீன்.", { action: "count", overlay: { kind: "list", items: ["மீத்தேன்", "பாஸ்ஃபீன்"] } }),
  L(30, "k6", "blue-flame", "இந்த பாஸ்ஃபீன் கூட வர்ற ஒரு வாயு, வெளிக்காத்து பட்டதுமே, தானா தீப்பிடிக்கும். தீக்குச்சியே தேவையில்ல!", { action: "surprised", overlay: { kind: "title", text: "தானா தீப்பிடிக்கும்!", small: "தீக்குச்சியே வேண்டாம்" } }),
  L(31, "k6", "wisp-janny", "அந்தச் சின்னத் தீ, மீத்தேனையும் பத்த வைக்குது. அப்போ, தரைக்கு மேல, நீலப் பச்சை நிறத்துல, ஒரு மங்கலான நெருப்பு மிதக்குது.", { action: "look-up", overlay: { kind: "flow", items: ["பாஸ்ஃபீன் தீ", "மீத்தேன் எரியும்", "நீல நெருப்பு!"] } }),
  L(32, "k6", "wisp-janny", "அது தான், நம்ம கொள்ளிவாய் பிசாசு! பேய் இல்ல. சேத்துக்குள்ள இருந்து வர்ற, ஒரு இயற்கை நெருப்பு.", { action: "proud", overlay: { kind: "morph", from: "கொள்ளிவாய் பிசாசு", to: "சதுப்பு வாயு நெருப்பு" } }),
  L(33, "k6", "cemetery-fog", "சுடுகாட்டுலயும், குளக்கரையிலயும் அதிகமா தெரிஞ்சதுக்கு, இது தான் காரணம். அங்க தான், மக்குற பொருள்கள் அதிகம்.", { action: "nod", overlay: { kind: "title", text: "அதனால தான் சுடுகாட்டுல!" } }),

  // ── Why it follows you ──
  L(34, "k7", "village-night", "சரி. அப்போ ஏன், நாம நின்னா அது நிக்குது? ஓடினா துரத்துது?", { chapter: "ஏன் நம்மளைத் துரத்துது?", action: "think", overlay: { kind: "title", text: "ஏன் துரத்துது?" } }),
  L(35, "k7", "marsh-fog", "அந்த நெருப்பு, ரொம்ப லேசானது. காத்து எந்தப் பக்கம் போகுதோ, அந்தப் பக்கம் அது மிதக்கும்.", { action: "point", overlay: { kind: "title", text: "காத்துல மிதக்கும்" } }),
  L(36, "k7", "marsh-fog", "ஒரு விளக்கம். நாம அதை நோக்கி நடந்தா, நம்ம உடம்பு காத்தைத் தள்ளுது. அதனால, அது விலகிப் போகுது.", { action: "point", overlay: { kind: "flow", items: ["நாம போனா", "காத்து தள்ளும்", "அது விலகும்"] } }),
  L(37, "k7", "village-night", "நாம திரும்பி ஓடினா, நம்ம பின்னாடி காத்து இழுக்கப்படுது. அதுல, அந்த நெருப்பும் கூடவே வருது!", { action: "scared", overlay: { kind: "flow", items: ["நாம ஓடினா", "காத்து இழுக்கும்", "அது துரத்தும்!"] }, sfx: "heartbeat" }),
  L(38, "k7", "eye", "இன்னொரு விஷயம். கும்மிருட்டுல, ஒரே ஒரு சின்ன வெளிச்சத்தை உத்துப் பார்த்தா, அது அசையாம இருந்தாலும், அசையுற மாதிரியே தெரியும்.", { action: "look-up", overlay: { kind: "title", text: "அசையாத வெளிச்சம் அசையும்!" } }),
  L(39, "k7", "eye", "நம்ம கண்ணும் மூளையும் பண்ற ஒரு விளையாட்டு அது. அதோட பயமும் சேர்ந்தா, போதும். பிசாசு ரெடி!", { action: "shrug", overlay: { kind: "flow", items: ["இருட்டு", "கண் ஏமாற்றம்", "பயம்", "பிசாசு!"] } }),

  // ── Why we don't see it now ──
  L(40, "k8", "street-light", "இப்போ, கொள்ளிவாய் பிசாசைப் பார்த்தேன்னு, யாரும் அதிகமா சொல்றதில்ல. ஏன் தெரியுமா?", { chapter: "இன்னைக்கு ஏன் தெரியுறதில்ல?", action: "think", overlay: { kind: "title", text: "இப்போ ஏன் இல்ல?" } }),
  L(41, "k8", "pallikaranai", "குளங்களும் சதுப்பு நிலங்களும், வீடுகளா மாறிடுச்சு. சென்னை பள்ளிக்கரணை சதுப்பு நிலம் கூட, ரொம்ப சுருங்கிப் போச்சு.", { action: "sad", overlay: { kind: "pin", text: "பள்ளிக்கரணை", small: "சென்னை சதுப்பு நிலம்" } }),
  L(42, "k8", "street-light", "ஊர் முழுக்க தெருவிளக்கு வந்துடுச்சு. இருட்டே இல்லாத இடத்துல, ஒரு மங்கலான நெருப்பு, கண்ணுக்கே தெரியாது.", { action: "nod", overlay: { kind: "morph", from: "கும்மிருட்டு", to: "தெருவிளக்கு" } }),
  L(43, "k8", "wisp-hendrich", "ஆனா ஒரு ரகசியம். இந்த வெளிச்சத்தை, விஞ்ஞானிகளால, லேப்ல இன்னும் முழுசா உருவாக்க முடியல. கொஞ்சம் மர்மம், இன்னும் மிச்சம் இருக்கு!", { action: "whisper", overlay: { kind: "title", text: "இன்னும் கொஞ்சம் மர்மம்!" }, sfx: "owl" }),

  // ── The real danger ──
  L(44, "k9", "oil-lamp", "அப்போ, பாட்டிங்க ஏன் இந்தப் பேய்க் கதையைச் சொன்னாங்க?", { chapter: "நிஜமான ஆபத்து", action: "think", overlay: { kind: "title", text: "ஏன் இந்தக் கதை?" } }),
  L(45, "k9", "lake-night", "ராத்திரியில, அந்த வெளிச்சத்தைப் பார்த்து பின்னாடி போனா, ஆழமான குளத்துலயோ, சேத்துலயோ மாட்டிக்கலாம். அது தான், நிஜமான ஆபத்து.", { action: "sad", overlay: { kind: "title", text: "நிஜமான ஆபத்து", small: "ஆழமான குளம், சேறு" } }),
  L(46, "k9", "oil-lamp", "குழந்தைங்க அங்க போகக் கூடாதுன்னு தான், பெரியவங்க இதை ஒரு பயமுறுத்துற கதையா சொன்னாங்க. பேய் பயம், ஒரு பாதுகாப்பு!", { action: "nod", overlay: { kind: "morph", from: "பேய் பயம்", to: "பாதுகாப்பு!" } }),
  L(47, "k9", "methane-flame", "ஒண்ணு மட்டும் ஞாபகம் வச்சுக்கோங்க. சதுப்பு வாயு தீப்பிடிக்கும். அதை வச்சு, யாரும் விளையாடக் கூடாது!", { action: "point", overlay: { kind: "warning", text: "விளையாடக் கூடாது!", small: "சதுப்பு வாயு தீப்பிடிக்கும்" } }),

  // ── Goodbye ──
  L(48, "k10", "village-night", "உங்க ஊர்லயும், இந்த மாதிரி ஏதாவது பேய்க் கதை இருக்கா? கமெண்ட்ல சொல்லுங்க. அடுத்த ஹாரர் வீடியோல, அதோட உண்மையைக் கண்டுபிடிக்கலாம்!", { chapter: "டாட்டா!", host: "big", action: "think", overlay: { kind: "type", text: "உங்க ஊர் பேய்க் கதை?" } }),
  L(49, "k10", "wisp-painting", "வீடியோ பிடிச்சிருந்தா, சப்ஸ்க்ரைப் பண்ணிக்கோங்க. இன்னைக்கு ராத்திரி, பயப்படாம தூங்குங்க!", { action: "nod", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "பயப்படாம தூங்குங்க!" } }),
  L(50, "k10", "village-night", "ஆனா, ஜன்னலுக்கு வெளியே ஏதாவது வெளிச்சம் தெரிஞ்சா, அது சதுப்பு வாயு தான்! பை பை!", { action: "wave", overlay: { kind: "title", text: "பை பை!" }, sfx: "howl" }),
];

/** Wikimedia Commons searches for each picture; `file` pins an exact file once one is chosen. Objects over faces. */
const IMAGES: ExVideo["images"] = {
  "village-night": { q: "paddy fields full moon", file: "File:The full moon and paddy fields 20190617-1.jpg" },
  "wisp-painting": { q: "The Story Without an End will o the wisps", file: "File:The Story Without an End - The Child sees the Will o’ the Wisps.jpg" },
  "wisp-hendrich": { q: "Will-o'-the-wisp Hendrich", file: "File:Will-o-the-wisp and snake by Hermann Hendrich 1823.jpg" },
  "wisp-janny": { q: "Georg Janny Irrlicht", file: "File:Georg Janny Irrlicht 1922.jpg" },
  "marsh-fog": { q: "swamp forest at night", file: "File:Ratargul swamp forest at night.jpg" },
  "burning-stick": { q: "fire and logs at night", file: "File:Fire and logs at night (Unsplash).jpg" },
  "cemetery-fog": { q: "graves in the fog", file: "File:Graves in the fog in Brastad Church graveyard 1.jpg" },
  "lake-night": { q: "lake at night moonlight" },
  "blue-flame": { q: "gas stove blue flames", file: "File:Gas stove blue flames.jpg" },
  "oil-lamp": { q: "oil lamp dark" },
  "jack-o-lantern": { q: "jack-o'-lantern" },
  sundarbans: { q: "Sundarbans boat" },
  hitodama: { q: "Sekien Hitodama", file: "File:SekienHitodama.jpg" },
  "outback-night": { q: "Min Min light sign", file: "File:Min-min-light-sign-boulia-outback-queensland-australia.jpg" },
  volta: { q: "Painting of Volta by Bertini", file: "File:Painting of Volta by Bertini (photo).jpeg" },
  battery: { q: "AA batteries" },
  "marsh-bubbles": { q: "methane bubbles" },
  "methane-flame": { q: "natural gas flare night", file: "File:Natural gas flare night 01 - Arnegard North Dakota - 2013-07-03.jpg" },
  "rotting-leaves": { q: "decaying leaves in water" },
  eye: { q: "human eye in dim light", file: "File:Human eye in dim light.jpg" },
  "street-light": { q: "street light in a night", file: "File:Street Light in a Night.jpg" },
  pallikaranai: { q: "Pallikaranai marsh buildings", file: "File:Pallikaranai Marsh Residential Complex Sholinganallur Apr22 D72 23210.jpg" },
};

export const KOLLIVAAI: ExVideo = {
  slug: "12 Kollivaai Pisasu",
  title: "கொள்ளிவாய் பிசாசு! ராத்திரியில துரத்தும் மர்ம நெருப்பு - உண்மை என்ன?",
  lines: LINES,
  images: IMAGES,
  shortTag: "கொள்ளிவாய் பிசாசு",
  clean: true,
  look: "horror",
  music: "horror",
  thumb: {
    visual: "wisp-hendrich",
    lines: [
      { text: "கொள்ளிவாய்", size: 150, fill: "#8CFFC1" },
      { text: "பிசாசு!", size: 190, fill: "#FF4A3D" },
      { text: "உண்மை என்ன?", size: 96, fill: "#F7F7F2" },
    ],
  },
  ...HOST_VOICE,
};
