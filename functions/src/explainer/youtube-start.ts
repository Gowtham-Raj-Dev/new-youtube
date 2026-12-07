/**
 * "YouTube ஆரம்பிக்கணுமா? முழு கைடு!" — Ulagam Ippo's fifteenth video (the user's ask,
 * 2026-12-07): for people starting YouTube to earn — how to start a channel, make content,
 * Shorts that people actually watch, the Community Guidelines and what happens when you break
 * them (warning → strikes → removal), and when the money comes. Told as a journey, step by
 * step, ending with a 30-day plan. New "studio" look (a creator's editing room: a video
 * player screen, timeline tracks, upload-bar chapter cards) and "studio" music (a bright
 * 112 BPM creator beat). Same boy host and voice; soft subscribe ask; 5+ min.
 *
 * Every chapter opens with a hook line of its own, because each chapter is also posted as a Short.
 *
 * Facts kept straight (checked 2026-12-07 on YouTube Help, support.google.com/youtube):
 * - YPP (answer/72851): 1,000 subscribers with 4,000 qualified watch hours in the last 12
 *   months, or 1,000 subscribers with 10 million qualified Shorts views in the last 90 days.
 *   Watch hours from Shorts views in the Shorts Feed don't count towards the 4,000. Also: no
 *   active Community Guidelines strikes, a linked AdSense account, and a review of the channel.
 *   "Starting February 1, 2027, we are introducing updates to the YPP" (terms to accept by
 *   31 Jan 2027) — said only as "changes are coming, check Studio's Earn page". The 8,000 h /
 *   20 M figures in third-party guides are not on the help page, so not used.
 * - Strikes (answer/2802032): first violation typically only a warning; an optional policy
 *   training makes it expire after 90 days. First strike: 1 week without uploads, live
 *   streams, scheduling etc.; second strike in the same 90 days: 2 weeks; 3 strikes in 90
 *   days: the channel may be permanently removed. Each strike lasts 90 days from issue.
 *   Deleting the video doesn't remove a strike. Severe abuse can mean removal without warning.
 *   Appeals are possible.
 * - Copyright strikes are a separate system (3 → removal).
 * - Account age 13+ (India); AdSense needs 18+ or a parent/guardian's account.
 * - Custom thumbnails need a verified phone number (intermediate features).
 * - Shorts: vertical or square, up to 3 minutes (since October 2024); Shorts can link a
 *   related video; YouTube's own audio library for Shorts.
 * - Spam/deceptive practices include misleading titles/thumbnails and fake engagement (bought
 *   views/subscribers). Made-for-kids must be set on upload (COPPA). Realistic altered or
 *   synthetic content must be disclosed on upload.
 * - YPP monetization policy (July 2026 clarification): generic/repetitive content isn't
 *   monetized; AI tools themselves are allowed.
 * Not used: income figures, "first 3 seconds" percentages, "most channels quit" claims.
 */
import { HOST_VOICE, type ExLine, type ExVideo } from "./explainer";

const L = (n: number, take: string, visual: ExLine["visual"], tamil: string, extra: Partial<ExLine> = {}): ExLine => ({ n, take, visual, tamil, ...extra });

const LINES: ExLine[] = [
  // ── The hook ──
  L(1, "k1", "creator", "ஒரு வீடியோ போட்டா, லட்சம் பேர் பார்ப்பாங்க. காசு கொட்டும். யூடியூப்னா இப்படித் தான்னு நினைக்கிறீங்களா?", { host: "big", action: "think", overlay: { kind: "type", text: "ஒரு வீடியோ = லட்சம் காசு?" } }),
  L(2, "k1", "red-card", "ஆனா, ரூல்ஸ் தெரியாம ஒரு சின்ன தப்பு பண்ணா, உங்க சேனலே காணாமப் போயிடலாம் தெரியுமா?", { action: "surprised", overlay: { kind: "stamp", text: "சேனல் காலி?!" } }),
  L(3, "k1", "journey", "சேனல் ஆரம்பிக்கிறது முதல், முதல் காசு வர்ற வரைக்கும், இந்த முழு பயணத்தையும், இன்னைக்கு ஸ்டெப் பை ஸ்டெப்பா பார்க்கலாம்.", { action: "point", overlay: { kind: "flow", items: ["சேனல்", "வீடியோ", "Shorts", "ரூல்ஸ்", "காசு"] } }),
  L(4, "k1", "journey", "வணக்கம் நண்பர்களே! நான் உங்க உலகம் இப்போ பையன். புதுசா யூடியூப் ஆரம்பிக்கப் போறவங்களுக்கு, இது ஒரு முழு கைடு. பிடிச்சிருந்தா, சப்ஸ்க்ரைப் பண்ணிக்கோங்க. பிடிச்சா மட்டும் போதும்!", { action: "wave", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "கட்டாயம் இல்ல" } }),

  // ── Step 1: the channel ──
  L(5, "k2", "phone-hand", "யூடியூப் சேனல் ஆரம்பிக்க, எவ்ளோ காசு வேணும்? பதில், ஒரு ரூபா கூட வேண்டாம்!", { chapter: "சேனல் ஆரம்பிக்கிறது எப்படி?", host: "corner", action: "excited", overlay: { kind: "stamp", text: "0 ரூபாய்!" } }),
  L(6, "k2", "phone-hand", "ஒரு கூகுள் அக்கவுண்ட் போதும். யூடியூப்ல உங்க போட்டோவைத் தொட்டு, க்ரியேட் எ சேனல் அமுக்குங்க. அவ்ளோ தான், சேனல் ரெடி!", { sub: "ஒரு Google அக்கவுண்ட் போதும். YouTube-ல உங்க போட்டோவைத் தொட்டு, Create a channel அமுக்குங்க. அவ்ளோ தான், சேனல் ரெடி!", action: "point", overlay: { kind: "flow", items: ["Google அக்கவுண்ட்", "Create a channel", "சேனல் ரெடி!"] } }),
  L(7, "k2", "children", "ஆனா ஒண்ணு. யூடியூப் அக்கவுண்ட் வைக்க, பதிமூணு வயசு ஆகியிருக்கணும். காசு வாங்கணும்னா, பதினெட்டு வயசு ஆகணும், இல்லன்னா அப்பா அம்மா உதவி வேணும்.", { sub: "ஆனா ஒண்ணு. YouTube அக்கவுண்ட் வைக்க, 13 வயசு ஆகியிருக்கணும். காசு வாங்கணும்னா, 18 வயசு ஆகணும், இல்லன்னா அப்பா அம்மா உதவி வேணும்.", action: "count", overlay: { kind: "list", items: ["அக்கவுண்ட்: 13+ வயசு", "காசு வாங்க: 18+", "இல்லன்னா அப்பா அம்மா"] } }),
  L(8, "k2", "shop-board", "சேனல் பேரு, சின்னதா, சொல்ல ஈஸியா இருக்கணும். சேனல் எதைப் பத்தின்னு, பேர்லயே கொஞ்சம் தெரிஞ்சா இன்னும் சூப்பர்.", { action: "idea", overlay: { kind: "list", items: ["சின்ன பேரு", "சொல்ல ஈஸி", "என்ன சேனல்னு தெரியணும்"] } }),
  L(9, "k2", ["cooking", "gaming", "study"], "இப்போ முக்கியமான கேள்வி. எதைப் பத்தி வீடியோ போடப் போறீங்க? சமையல், கேம்ஸ், படிப்பு, டெக். உங்களுக்குப் பிடிச்ச, நல்லா தெரிஞ்ச ஒரு விஷயத்தைத் தேர்ந்தெடுங்க.", { action: "think", overlay: { kind: "list", items: ["சமையல்", "கேம்ஸ்", "படிப்பு", "டெக்"] } }),
  L(10, "k2", "study", "இன்னைக்கு சமையல், நாளைக்கு கேம், அடுத்த நாள் கிரிக்கெட்னு கலந்து போட்டா, பார்க்கிறவங்களுக்கே குழப்பம். ஒரு விஷயம். அதுல நல்லா!", { action: "nod", overlay: { kind: "morph", from: "எல்லாமே கொஞ்சம்", to: "ஒண்ணு, நல்லா!" } }),

  // ── Step 2: the first video ──
  L(11, "k3", "camera-phone", "விலை உயர்ந்த கேமரா இல்லாம, யூடியூப் பண்ண முடியுமா? கண்டிப்பா முடியும்!", { chapter: "முதல் வீடியோ: என்ன வேணும்?", action: "excited", overlay: { kind: "morph", from: "பெரிய கேமரா?", to: "உங்க போன் போதும்!" } }),
  L(12, "k3", "window-light", "உங்க கையில இருக்கிற போனே போதும். ஜன்னல் பக்கத்து வெளிச்சம், ஒரு அமைதியான ரூம். ஆரம்பிக்க இது போதும்.", { action: "point", overlay: { kind: "list", items: ["போன்", "ஜன்னல் வெளிச்சம்", "அமைதியான ரூம்"] } }),
  L(13, "k3", "microphone", "ஒரு ரகசியம் சொல்லட்டா? படம் கொஞ்சம் சுமாரா இருந்தாலும் பார்ப்பாங்க. ஆனா சத்தம் சரியா கேட்கலைன்னா, உடனே போயிடுவாங்க. அதனால, ஒரு சின்ன மைக், நல்ல முதலீடு.", { action: "whisper", overlay: { kind: "stamp", text: "சத்தம் முக்கியம்!" } }),
  L(14, "k3", "editing", "எடிட்டிங்குக்கு, போன்லயே இலவச ஆப்கள் இருக்கு. தேவையில்லாத இடத்தை வெட்டுங்க. வீடியோ தொய்வில்லாம வேகமா போகணும்.", { action: "chisel", overlay: { kind: "flow", items: ["எடு", "வெட்டு", "வேகமா!"] } }),
  L(15, "k3", "shop-board", "அப்புறம் தம்ப்நெயில், டைட்டில். இது தான் உங்க கடையோட போர்டு மாதிரி. பெரிய எழுத்து, தெளிவான படம். கஸ்டம் தம்ப்நெயில் போட, உங்க போன் நம்பரை வெரிஃபை பண்ணணும்.", { sub: "அப்புறம் Thumbnail, Title. இது தான் உங்க கடையோட போர்டு மாதிரி. பெரிய எழுத்து, தெளிவான படம். Custom thumbnail போட, உங்க போன் நம்பரை Verify பண்ணணும்.", action: "point", overlay: { kind: "title", text: "Thumbnail = கடை போர்டு", small: "போன் நம்பர் Verify" } }),
  L(16, "k3", "shop-board", "ஆனா ஞாபகம் வச்சுக்கோங்க. டைட்டில்ல சொன்னது, வீடியோல இருக்கணும். ஏமாத்துற டைட்டிலோ, பொய்யான தம்ப்நெயிலோ போட்டா, அதுவே ரூல்ஸ் மீறல்!", { action: "shrug", overlay: { kind: "stamp", text: "பொய் டைட்டில் = மீறல்" } }),

  // ── Step 3: good content ──
  L(17, "k4", "scroll", "ஒரு வீடியோவோட முதல் சில செகண்ட்ஸ், ரொம்ப ரொம்ப முக்கியம். ஏன் தெரியுமா?", { chapter: "நல்ல வீடியோவோட ரகசியம்", action: "look-up", overlay: { kind: "title", text: "முதல் சில செகண்ட்ஸ்!" } }),
  L(18, "k4", "scroll", "அந்த நேரத்துலயே, பார்க்கிறவங்க முடிவு பண்ணிடுவாங்க, இருக்கணுமா, போகணுமான்னு. அதனால, நீளமா வணக்கம் சொல்லி நேரத்தை வீணாக்காதீங்க. நேரா விஷயத்துக்கு வாங்க.", { action: "point", overlay: { kind: "morph", from: "நீள அறிமுகம்", to: "நேரா விஷயம்!" } }),
  L(19, "k4", "storyboard", "ஒரு நல்ல வீடியோவுக்கு, ஒரு சின்ன ஃபார்முலா இருக்கு. முதல்ல ஒரு ஹுக். அப்புறம் கதை. கடைசியா, ஒரு பதில்.", { action: "count", overlay: { kind: "flow", items: ["ஹுக்", "கதை", "பதில்"] } }),
  L(20, "k4", "copy", "இன்னொருத்தர் வீடியோவை எடுத்து, அப்படியே போட்டா? அது உங்க வீடியோ இல்ல. உங்க குரல், உங்க ஐடியா, உங்க ஸ்டைல். இது தான் முக்கியம்.", { action: "proud", overlay: { kind: "morph", from: "காப்பி", to: "உங்க ஸ்டைல்" } }),
  L(21, "k4", "laptop-ai", "AI டூல்ஸ் யூஸ் பண்ணலாமா? பண்ணலாம். ஆனா, ஒரே டெம்ப்ளேட்ல, ஒரே மாதிரி வீடியோக்களை மொத்தமா போட்டா, யூடியூப் அதுக்குக் காசு கொடுக்காது.", { sub: "AI டூல்ஸ் யூஸ் பண்ணலாமா? பண்ணலாம். ஆனா, ஒரே Template-ல, ஒரே மாதிரி வீடியோக்களை மொத்தமா போட்டா, YouTube அதுக்குக் காசு கொடுக்காது.", action: "think", overlay: { kind: "list", items: ["AI டூல்ஸ்: OK", "ஒரே மாதிரி வீடியோ: காசு இல்ல"] } }),
  L(22, "k4", "laptop-ai", "நிஜம் மாதிரியே தெரியுற AI வீடியோன்னா, அப்லோட் பண்ணும் போது, அதை சொல்லணும். அதுக்கு ஒரு ஆப்ஷனே இருக்கு.", { action: "nod", overlay: { kind: "title", text: "நிஜம் மாதிரி AI?", small: "Upload-ல சொல்லுங்க" } }),
  L(23, "k4", "calendar", "கடைசியா, ரெகுலரா போடுங்க. வாரத்துக்கு ஒண்ணோ ரெண்டோ, ஆனா தொடர்ந்து. ஒரே வாரத்துல நூறு போட்டு, அப்புறம் காணாமப் போறதை விட, இது பெட்டர்.", { action: "nod", overlay: { kind: "morph", from: "ஒரே வாரம் 100", to: "வாரம் 1, எப்பவும்" } }),
  L(24, "k4", "friends", "இதுவரை புதுசா ஏதாவது தெரிஞ்சிருந்தா, ஒரு லைக் போடுங்க. யூடியூப் ஆரம்பிக்கணும்னு நினைக்கிற நண்பருக்கு, ஷேர் பண்ணுங்க!", { action: "thumbs", overlay: { kind: "title", text: "புதுசா இருந்தா LIKE", small: "நண்பருக்கு SHARE" } }),

  // ── Step 4: Shorts ──
  L(25, "k5", "vertical-video", "ஒரு புது சேனல், வேகமா மக்கள்கிட்ட போய் சேர, ஒரு சூப்பர் வழி இருக்கு. அது தான், ஷார்ட்ஸ்!", { chapter: "எல்லாரும் பார்க்கிற Shorts", sub: "ஒரு புது சேனல், வேகமா மக்கள்கிட்ட போய் சேர, ஒரு சூப்பர் வழி இருக்கு. அது தான், Shorts!", action: "excited", overlay: { kind: "stamp", text: "SHORTS!" } }),
  L(26, "k5", "vertical-video", "ஷார்ட்ஸ்னா, நிமிர்ந்து நிக்கிற செங்குத்து வீடியோ. மூணு நிமிஷம் வரைக்கும் போடலாம். ஆனா சின்னதா இருந்தா, கடைசி வரைக்கும் பார்ப்பாங்க.", { sub: "Shorts-னா, நிமிர்ந்து நிக்கிற செங்குத்து வீடியோ. 3 நிமிஷம் வரைக்கும் போடலாம். ஆனா சின்னதா இருந்தா, கடைசி வரைக்கும் பார்ப்பாங்க.", action: "count", overlay: { kind: "list", items: ["செங்குத்து 9:16", "3 நிமிஷம் வரை", "சின்னது = பெஸ்ட்"] } }),
  L(27, "k5", "scroll", "முதல் ஒரு செகண்ட்லயே ஹுக் வேணும். ஒரு கேள்வி, ஒரு ஆச்சரியம், இல்ல ஒரு புது உண்மை. ஸ்க்ரோல் பண்ற விரலை, அப்படியே நிறுத்தணும்!", { action: "fist", overlay: { kind: "title", text: "விரலை நிறுத்து!", small: "முதல் 1 செகண்ட் = ஹுக்" } }),
  L(28, "k5", "loop", "ஒரு ட்ரிக் சொல்றேன். வீடியோவோட கடைசி, ஆரம்பத்தோட ஒட்டிப் போனா, மக்கள் திரும்பத் திரும்பப் பார்ப்பாங்க. அது தான் லூப்!", { action: "idea", overlay: { kind: "flow", items: ["ஆரம்பம்", "முடிவு", "மறுபடி ஆரம்பம்!"] } }),
  L(29, "k5", "subtitles", "நிறைய பேர், சத்தம் இல்லாம ஷார்ட்ஸ் பார்ப்பாங்க. அதனால, திரையில பெரிய எழுத்துல, சப்டைட்டில் போடுங்க.", { sub: "நிறைய பேர், சத்தம் இல்லாம Shorts பார்ப்பாங்க. அதனால, திரையில பெரிய எழுத்துல, சப்டைட்டில் போடுங்க.", action: "read", overlay: { kind: "title", text: "பெரிய சப்டைட்டில்", small: "சத்தம் இல்லாமலும் புரியணும்" } }),
  L(30, "k5", "headphones", "பாட்டு வேணுமா? யூடியூப் ஷார்ட்ஸ்க்குள்ளயே இருக்கிற மியூசிக்கை யூஸ் பண்ணுங்க. சினிமா பாட்டை அப்படியே எடுத்துப் போட்டா, காப்பிரைட் பிரச்சனை வரலாம்.", { sub: "பாட்டு வேணுமா? YouTube Shorts-க்குள்ளயே இருக்கிற மியூசிக்கை யூஸ் பண்ணுங்க. சினிமா பாட்டை அப்படியே எடுத்துப் போட்டா, Copyright பிரச்சனை வரலாம்.", action: "point", overlay: { kind: "morph", from: "சினிமா பாட்டு", to: "Shorts மியூசிக்" } }),
  L(31, "k5", "audience", "ஒரு ஷார்ட் நல்லா ஓடுச்சுன்னா, அதுல உங்க முழு வீடியோவுக்கு லிங்க் கொடுக்கலாம். அப்போ ஷார்ட்ஸ்ல வர்றவங்க, உங்க சேனலுக்கே வருவாங்க.", { sub: "ஒரு Short நல்லா ஓடுச்சுன்னா, அதுல உங்க முழு வீடியோவுக்கு லிங்க் கொடுக்கலாம். அப்போ Shorts-ல வர்றவங்க, உங்க சேனலுக்கே வருவாங்க.", action: "celebrate", overlay: { kind: "flow", items: ["Short", "முழு வீடியோ", "உங்க சேனல்"] } }),
  L(32, "k5", "analytics", "ஒவ்வொரு ஷார்ட்டும், ஒரு புது பரிசோதனை. எது ஓடுது, எது ஓடலன்னு பார்த்து, ஓடுறதை இன்னும் நல்லா பண்ணுங்க.", { sub: "ஒவ்வொரு Short-உம், ஒரு புது பரிசோதனை. எது ஓடுது, எது ஓடலன்னு பார்த்து, ஓடுறதை இன்னும் நல்லா பண்ணுங்க.", action: "proud", overlay: { kind: "flow", items: ["போடு", "பாரு", "இன்னும் நல்லா"] } }),

  // ── Step 5: the Community Guidelines ──
  L(33, "k6", "rulebook", "யூடியூப்ல, ஒரு ரூல் புத்தகம் இருக்கு. அதை மீறினா, உங்க சேனலே போயிடலாம். அது தான், கம்யூனிட்டி கைட்லைன்ஸ்.", { chapter: "Community Guidelines-னா என்ன?", sub: "YouTube-ல, ஒரு ரூல் புத்தகம் இருக்கு. அதை மீறினா, உங்க சேனலே போயிடலாம். அது தான், Community Guidelines.", action: "read", overlay: { kind: "title", text: "Community Guidelines", small: "YouTube ரூல் புத்தகம்" } }),
  L(34, "k6", "audience", "எளிமையா சொன்னா, யூடியூப் எல்லாருக்குமான இடம். அதனால, யாருக்கும் கெடுதல் பண்ற மாதிரி வீடியோ போடக் கூடாது. அது தான் அடிப்படை.", { action: "nod", overlay: { kind: "stamp", text: "யாருக்கும் கெடுதல் இல்ல" } }),
  L(35, "k6", "warning-sign", "என்னென்ன கூடாது? ஏமாத்துற ஸ்பேம், பொய்யான தகவல், ஆபாசம், வன்முறை, மத்தவங்களைக் கேலி பண்றது, வெறுப்புப் பேச்சு.", { action: "count", overlay: { kind: "list", items: ["ஸ்பேம் / ஏமாற்று", "பொய்யான தகவல்", "ஆபாசம்", "வன்முறை", "கேலி / தொல்லை", "வெறுப்புப் பேச்சு"] } }),
  L(36, "k6", "danger", "உயிருக்கு ஆபத்தான ஸ்டண்ட், மத்தவங்களுக்கு ஆபத்தான சவால்கள், இதெல்லாமும் கூடாது. ஒரு லைக்குக்காக, உயிரை பணயம் வைக்காதீங்க!", { action: "scared", overlay: { kind: "warning", text: "ஆபத்தான ஸ்டண்ட் வேண்டாம்", small: "லைக்கை விட உயிர் முக்கியம்" } }),
  L(37, "k6", "children", "குழந்தைகள் பாதுகாப்பு விஷயத்துல, யூடியூப் ரொம்பக் கண்டிப்பு. குழந்தைகளுக்கான வீடியோன்னா, அப்லோட் பண்ணும் போது, மேட் ஃபார் கிட்ஸ்னு குறிக்கணும்.", { sub: "குழந்தைகள் பாதுகாப்பு விஷயத்துல, YouTube ரொம்பக் கண்டிப்பு. குழந்தைகளுக்கான வீடியோன்னா, அப்லோட் பண்ணும் போது, Made for kids-னு குறிக்கணும்.", action: "point", overlay: { kind: "title", text: "Made for kids", small: "Upload-ல குறிக்கணும்" } }),
  L(38, "k6", "copyright", "இன்னொண்ணு. மத்தவங்களோட பாட்டு, படம், வீடியோவை, அனுமதி இல்லாம போட்டா, அது காப்பிரைட். அதுக்குத் தனியா ஸ்ட்ரைக் உண்டு. மூணு வந்தா, சேனல் போயிடும்.", { sub: "இன்னொண்ணு. மத்தவங்களோட பாட்டு, படம், வீடியோவை, அனுமதி இல்லாம போட்டா, அது Copyright. அதுக்குத் தனியா Strike உண்டு. 3 வந்தா, சேனல் போயிடும்.", action: "shrug", overlay: { kind: "list", items: ["Guidelines Strike", "Copyright Strike", "ரெண்டும் தனித்தனி"] } }),

  // ── Step 6: breaking the rules ──
  L(39, "k7", "referee", "சரி, தெரியாம ஒரு ரூல் மீறிட்டா என்ன ஆகும்? பயப்படாதீங்க. முதல் தடவை, பெரும்பாலும் ஒரு எச்சரிக்கை மட்டும் தான்.", { chapter: "ரூல்ஸ் மீறினா என்ன ஆகும்?", action: "think", overlay: { kind: "stamp", text: "எச்சரிக்கை", small: "முதல் தடவை" } }),
  L(40, "k7", "study", "அப்போ யூடியூப், ஒரு சின்ன பாலிசி ட்ரெயினிங் கொடுக்கும். அதை முடிச்சா, தொண்ணூறு நாள் கழிச்சு, அந்த எச்சரிக்கை போயிடும். அதே தப்பை மறுபடி பண்ணாம இருந்தா.", { sub: "அப்போ YouTube, ஒரு சின்ன Policy Training கொடுக்கும். அதை முடிச்சா, 90 நாள் கழிச்சு, அந்த எச்சரிக்கை போயிடும். அதே தப்பை மறுபடி பண்ணாம இருந்தா.", action: "read", overlay: { kind: "flow", items: ["எச்சரிக்கை", "Training", "90 நாள்", "சரி!"] } }),
  L(41, "k7", "yellow-card", "மறுபடியும் மீறினா, முதல் ஸ்ட்ரைக். ஒரு வாரம், புது வீடியோ, லைவ், எதுவுமே போட முடியாது.", { sub: "மறுபடியும் மீறினா, முதல் Strike. ஒரு வாரம், புது வீடியோ, லைவ், எதுவுமே போட முடியாது.", action: "sad", overlay: { kind: "title", text: "STRIKE 1", small: "1 வாரம் Upload இல்ல" } }),
  L(42, "k7", "yellow-card", "தொண்ணூறு நாளுக்குள்ள ரெண்டாவது ஸ்ட்ரைக் வந்தா, ரெண்டு வாரம் தடை.", { sub: "90 நாளுக்குள்ள ரெண்டாவது Strike வந்தா, ரெண்டு வாரம் தடை.", action: "sad", overlay: { kind: "title", text: "STRIKE 2", small: "2 வாரம் தடை" } }),
  L(43, "k7", "red-card", "தொண்ணூறு நாளுக்குள்ள மூணாவது ஸ்ட்ரைக் வந்தா? உங்க சேனலே, நிரந்தரமா நீக்கப்படலாம்!", { sub: "90 நாளுக்குள்ள மூணாவது Strike வந்தா? உங்க சேனலே, நிரந்தரமா நீக்கப்படலாம்!", action: "scared", overlay: { kind: "stamp", text: "STRIKE 3", small: "சேனல் நீக்கம்!" } }),
  L(44, "k7", "calendar", "ஒவ்வொரு ஸ்ட்ரைக்கும், தொண்ணூறு நாள் கழிச்சு தான் போகும். வீடியோவை டெலீட் பண்ணா கூட, ஸ்ட்ரைக் போகாது!", { sub: "ஒவ்வொரு Strike-உம், 90 நாள் கழிச்சு தான் போகும். வீடியோவை Delete பண்ணா கூட, Strike போகாது!", action: "shrug", overlay: { kind: "flow", items: ["எச்சரிக்கை", "Strike 1: 1 வாரம்", "Strike 2: 2 வாரம்", "Strike 3: நீக்கம்"] } }),
  L(45, "k7", "red-card", "ரொம்ப மோசமான தப்புன்னா, எச்சரிக்கையே இல்லாம, ஒரே அடியா சேனலை நீக்கிடுவாங்க.", { action: "surprised", overlay: { kind: "warning", text: "மோசமான தப்பு = உடனே நீக்கம்", small: "எச்சரிக்கை கூட வராது" } }),
  L(46, "k7", "letter", "தப்பா ஸ்ட்ரைக் வந்துச்சுன்னு நினைச்சா, அப்பீல் பண்ணலாம். யூடியூப் திரும்ப ஒரு தடவை சரி பார்க்கும்.", { sub: "தப்பா Strike வந்துச்சுன்னு நினைச்சா, Appeal பண்ணலாம். YouTube திரும்ப ஒரு தடவை சரி பார்க்கும்.", action: "nod", overlay: { kind: "title", text: "Appeal பண்ணலாம்", small: "தப்பான Strike-க்கு" } }),

  // ── Step 7: the money ──
  L(47, "k8", "coins", "இப்போ எல்லாரும் கேட்கிற கேள்வி. யூடியூப்ல, எப்போ காசு வரும்?", { chapter: "எப்போ காசு வரும்?", action: "think", overlay: { kind: "type", text: "எப்போ காசு வரும்?" } }),
  L(48, "k8", "audience", "முதல்ல, யூடியூப் பார்ட்னர் ப்ரோக்ராம்ல சேரணும். அதுக்கு, ஆயிரம் சப்ஸ்க்ரைபர்ஸ் வேணும்.", { sub: "முதல்ல, YouTube Partner Program-ல சேரணும். அதுக்கு, 1,000 Subscribers வேணும்.", action: "point", overlay: { kind: "year", value: 1000, label: "SUBSCRIBERS" } }),
  L(49, "k8", "analytics", "கூடவே, ரெண்டுல ஒண்ணு. கடந்த பன்னிரண்டு மாசத்துல, நாலாயிரம் மணி நேரம் வாட்ச் டைம். இல்லன்னா, கடைசி தொண்ணூறு நாள்ல, ஒரு கோடி ஷார்ட்ஸ் வியூஸ்.", { sub: "கூடவே, ரெண்டுல ஒண்ணு. கடந்த 12 மாசத்துல, 4,000 மணி நேரம் Watch time. இல்லன்னா, கடைசி 90 நாள்ல, 1 கோடி Shorts views.", action: "count", overlay: { kind: "list", items: ["4,000 மணி நேரம் · 12 மாசம்", "அல்லது", "1 கோடி Shorts views · 90 நாள்"] } }),
  L(50, "k8", "vertical-video", "ஒரு விஷயம். ஷார்ட்ஸ் ஃபீட்ல வர்ற வாட்ச் டைம், அந்த நாலாயிரம் மணி நேரத்துல சேராது. ரெண்டும் தனித்தனி வழி.", { sub: "ஒரு விஷயம். Shorts Feed-ல வர்ற Watch time, அந்த 4,000 மணி நேரத்துல சேராது. ரெண்டும் தனித்தனி வழி.", action: "shrug", overlay: { kind: "morph", from: "Shorts நேரம் + Long நேரம்?", to: "தனித்தனி கணக்கு!" } }),
  L(51, "k8", "laptop-ai", "அப்புறம், ஆக்டிவ் ஸ்ட்ரைக் எதுவும் இருக்கக் கூடாது. ஒரு ஆட்சென்ஸ் அக்கவுண்ட் இணைக்கணும். யூடியூப் உங்க சேனலை ஒரு தடவை செக் பண்ணும்.", { sub: "அப்புறம், Active Strike எதுவும் இருக்கக் கூடாது. ஒரு AdSense அக்கவுண்ட் இணைக்கணும். YouTube உங்க சேனலை ஒரு தடவை செக் பண்ணும்.", action: "count", overlay: { kind: "list", items: ["Strike இல்ல", "AdSense இணைப்பு", "சேனல் Review"] } }),
  L(52, "k8", "coins", "சேர்ந்த பிறகு, விளம்பரம், மெம்பர்ஷிப், சூப்பர் தேங்க்ஸ், இப்படிப் பல வழியில வருமானம் வரலாம். எவ்ளோ வரும்னு, யாராலும் உறுதியா சொல்ல முடியாது.", { sub: "சேர்ந்த பிறகு, விளம்பரம், Membership, Super Thanks, இப்படிப் பல வழியில வருமானம் வரலாம். எவ்ளோ வரும்னு, யாராலும் உறுதியா சொல்ல முடியாது.", action: "nod", overlay: { kind: "list", items: ["விளம்பரம்", "Membership", "Super Thanks"] } }),
  L(53, "k8", "scam", "காசு கொடுத்தா வியூஸ், சப்ஸ்க்ரைபர்ஸ் தர்றோம்னு சொல்றவங்களை நம்பாதீங்க. அப்படி வாங்கினா, அதுவும் ரூல்ஸ் மீறல் தான். சேனலுக்கே ஆபத்து.", { action: "scared", overlay: { kind: "warning", text: "வியூஸ் வாங்காதீங்க!", small: "Fake views = ரூல்ஸ் மீறல்" } }),
  L(54, "k8", "rulebook", "இந்த ரூல்ஸ் எல்லாம், யூடியூப்போட சொந்த ஹெல்ப் பக்கத்துல இருக்கு. அப்பப்போ மாறும். இரண்டாயிரத்து இருபத்தேழு பிப்ரவரியிலயும் சில மாற்றங்கள் வருது. அதனால, யூடியூப் ஸ்டுடியோல, ஏர்ன் பக்கத்தை செக் பண்ணிக்கிட்டே இருங்க.", { sub: "இந்த ரூல்ஸ் எல்லாம், YouTube-ஓட சொந்த Help பக்கத்துல இருக்கு. அப்பப்போ மாறும். 2027 பிப்ரவரியிலயும் சில மாற்றங்கள் வருது. அதனால, YouTube Studio-ல, Earn பக்கத்தை செக் பண்ணிக்கிட்டே இருங்க.", action: "read", overlay: { kind: "title", text: "YouTube Studio · Earn", small: "ரூல்ஸ் மாறும், செக் பண்ணுங்க" } }),

  // ── Step 8: the first 30 days ──
  L(55, "k9", "journey", "சரி, இன்னைக்கே ஆரம்பிக்கணும்னா, முதல் முப்பது நாள் என்ன பண்ணணும்? ஒரு சின்ன ப்ளான் சொல்றேன்.", { chapter: "முதல் 30 நாள் ப்ளான்", sub: "சரி, இன்னைக்கே ஆரம்பிக்கணும்னா, முதல் 30 நாள் என்ன பண்ணணும்? ஒரு சின்ன ப்ளான் சொல்றேன்.", action: "idea", overlay: { kind: "year", value: 30, suffix: " நாள்", label: "ப்ளான்" } }),
  L(56, "k9", "phone-hand", "முதல் வாரம்: சேனல் ஆரம்பிச்சு, உங்க டாப்பிக்கை முடிவு பண்ணுங்க. ரூல்ஸை ஒரு தடவை படிங்க.", { action: "count", overlay: { kind: "title", text: "வாரம் 1", small: "சேனல் + டாப்பிக் + ரூல்ஸ்" } }),
  L(57, "k9", "camera-phone", "ரெண்டாவது வாரம்: முதல் மூணு வீடியோ. பர்ஃபெக்டா இல்லைன்னாலும் பரவாயில்ல. போடுங்க!", { action: "excited", overlay: { kind: "title", text: "வாரம் 2", small: "முதல் 3 வீடியோ" } }),
  L(58, "k9", "analytics", "மூணாவது வாரம்: தினமும் ஒரு ஷார்ட். எது அதிகமா பார்க்கப்படுதுன்னு, அனலிட்டிக்ஸ்ல பாருங்க.", { sub: "மூணாவது வாரம்: தினமும் ஒரு Short. எது அதிகமா பார்க்கப்படுதுன்னு, Analytics-ல பாருங்க.", action: "point", overlay: { kind: "title", text: "வாரம் 3", small: "தினமும் 1 Short" } }),
  L(59, "k9", "comments", "நாலாவது வாரம்: கமெண்ட்ஸுக்கு பதில் சொல்லுங்க. பார்க்கிறவங்க கேட்கிறதையே, அடுத்த வீடியோவா பண்ணுங்க.", { action: "nod", overlay: { kind: "title", text: "வாரம் 4", small: "கமெண்ட் = அடுத்த ஐடியா" } }),
  L(60, "k9", "seedling", "முதல் நூறு சப்ஸ்க்ரைபர்ஸ் தான், ரொம்பக் கஷ்டமா இருக்கும். அதுக்கு அப்புறம் தான் வேகம் கூடும். பொறுமை தான், பெரிய ரகசியம்!", { sub: "முதல் 100 Subscribers தான், ரொம்பக் கஷ்டமா இருக்கும். அதுக்கு அப்புறம் தான் வேகம் கூடும். பொறுமை தான், பெரிய ரகசியம்!", action: "proud", overlay: { kind: "stamp", text: "பொறுமை!" } }),

  // ── Goodbye ──
  L(61, "k10", "creator", "ஞாபகம் வச்சுக்கோங்க. உங்க சொந்த ஐடியா, நேர்மையான டைட்டில், ரூல்ஸை மதிச்சு நடந்தா, உங்க சேனல் கண்டிப்பா வளரும்.", { chapter: "டாட்டா!", host: "big", action: "proud", overlay: { kind: "flow", items: ["சொந்த ஐடியா", "நேர்மை", "ரூல்ஸ்", "வளர்ச்சி!"] } }),
  L(62, "k10", "comments", "நீங்க எதைப் பத்தி சேனல் ஆரம்பிக்கப் போறீங்க? கமெண்ட்ல சொல்லுங்க. நான் படிக்கிறேன்!", { action: "think", overlay: { kind: "type", text: "உங்க சேனல் ஐடியா?" } }),
  L(63, "k10", "journey", "அடுத்த வீடியோல எதைப் பத்தி பேசலாம்னும் கமெண்ட்ல சொல்லுங்க. வீடியோ பிடிச்சிருந்தா, சப்ஸ்க்ரைப் பண்ணிக்கோங்க. பை பை! டாட்டா!", { action: "wave", overlay: { kind: "title", text: "பிடிச்சா SUBSCRIBE", small: "டாட்டா!" } }),
];

/** Wikimedia Commons searches for each picture; `file` pins an exact file once one is chosen. Objects over faces, no logos. */
const IMAGES: ExVideo["images"] = {
  creator: { q: "video camera on tripod" },
  "red-card": { q: "referee showing red card" },
  "yellow-card": { q: "referee showing yellow card" },
  referee: { q: "football referee whistle" },
  journey: { q: "road journey sunrise" },
  "phone-hand": { q: "hand holding smartphone" },
  "shop-board": { q: "shop signboard India street" },
  cooking: { q: "Indian cooking kitchen" },
  gaming: { q: "video game controller" },
  study: { q: "student studying books desk" },
  "camera-phone": { q: "smartphone tripod" },
  "window-light": { q: "room window daylight" },
  microphone: { q: "condenser microphone" },
  editing: { q: "video editing software" },
  scroll: { q: "scrolling smartphone" },
  storyboard: { q: "storyboard sketch film" },
  copy: { q: "photocopier" },
  "laptop-ai": { q: "laptop computer desk" },
  calendar: { q: "calendar wall" },
  friends: { q: "friends looking at phone" },
  "vertical-video": { q: "taking photo with smartphone" },
  loop: { q: "roller coaster loop" },
  subtitles: { q: "subtitles on screen" },
  headphones: { q: "headphones music" },
  audience: { q: "audience crowd watching" },
  analytics: { q: "bar chart" },
  rulebook: { q: "law books shelf" },
  "warning-sign": { q: "yellow warning sign" },
  danger: { q: "danger sign cliff edge" },
  children: { q: "children using tablet" },
  copyright: { q: "film reel" },
  letter: { q: "writing a letter pen" },
  coins: { q: "Indian rupee coins" },
  scam: { q: "scam warning" },
  comments: { q: "typing on smartphone" },
  seedling: { q: "seedling sprout" },
};

export const YOUTUBE_START: ExVideo = {
  slug: "15 YouTube Aarambam",
  title: "YouTube ஆரம்பிக்கணுமா? முழு கைடு!",
  lines: LINES,
  images: IMAGES,
  clean: true,
  look: "studio",
  music: "studio",
  shortTag: "YouTube கைடு",
  shortsHookFirst: true,
  thumb: {
    visual: "creator",
    lines: [
      { text: "YOUTUBE ஆரம்பம்", size: 120, fill: "#FFD23F" },
      { text: "முழு கைடு", size: 160, fill: "#F7F7F2" },
      { text: "STRIKE = சேனல் காலி?!", size: 105, fill: "#FF3B5C" },
    ],
  },
  ...HOST_VOICE,
};
