/**
 * 16 "Paati Veedu Design" — Ulagam Ippo's first 3D Short (the user, 2026-12-15: a Short like a viral
 * Tamil heritage-design Short, but explained with 3D models instead of pictures, same boy voice).
 *
 * Only the narration comes from here (ex-voice); the picture is rendered by scripts/ex3d
 * (three.js scenes, one per `visual` key: pot, pot-cut, zeer, uri, kudhir, muttram, end).
 *
 * Facts kept straight:
 * - A clay pot cools its water by evaporation: water seeps through the pores of the unglazed wall
 *   and evaporates on the outside, taking heat with it (like sweat). It works less in humid weather.
 * - Pot-in-pot cooler ("zeer"): Mohammed Bah Abba, Nigeria, 1990s — wet sand between two pots kept
 *   vegetables fresh for many days; Rolex Award for Enterprise, 2000.
 * - Uri: a rope sling hung from the roof for milk, curd and butter, out of reach of cats and rats;
 *   Krishna's butter-stealing stories and the Uriyadi game on Krishna Jayanthi.
 * - Kudhir: a tall clay/mud grain bin, filled from the top, emptied through a small hole at the
 *   bottom (oldest grain first); neem leaves kept in to keep insects away.
 * - Muttram: the open courtyard in the middle of old Tamil houses (light, air: warm air rises out);
 *   rain falls into it, and some houses stored that water.
 */
import { HOST_VOICE, type ExLine, type ExVideo } from "./explainer";

const L = (n: number, take: string, visual: string, tamil: string): ExLine => ({ n, take, visual, tamil });

const LINES: ExLine[] = [
  // ── Hook: the pot ──
  L(1, "k1", "pot", "ஃப்ரிட்ஜே இல்லாத காலத்துல, வெயில் காலத்துலயும் பாட்டி வீட்டு தண்ணி ஜில்லுனு இருந்துச்சு. எப்படி தெரியுமா?"),
  L(2, "k1", "pot", "கரண்டும் வேணாம், ஐஸும் வேணாம். இந்த ஒரு மண் பானை போதும்!"),

  // ── How the pot cools ──
  L(3, "k2", "pot-cut", "மண் பானையோட சுவர்ல, கண்ணுக்கே தெரியாத குட்டி குட்டி ஓட்டைங்க இருக்கு."),
  L(4, "k2", "pot-cut", "உள்ள இருக்குற தண்ணி, அந்த ஓட்டை வழியா மெதுவா வெளிய கசிஞ்சு, ஆவியா போகுது."),
  L(5, "k2", "pot-cut", "ஆவியா போகும் போது, கூடவே சூட்டையும் எடுத்துட்டு போகுது. அதனால தான் உள்ள இருக்குற தண்ணி குளிருது!"),
  L(6, "k2", "pot-cut", "நம்ம உடம்புல வியர்வை காயும் போது ஜில்லுனு இருக்குல்ல? அதே டெக்னிக் தான்!"),
  L(7, "k2", "pot-cut", "ஆனா மழைக்காலத்துல காத்துல ஈரம் அதிகம். அப்போ கொஞ்சம் கம்மியா தான் குளிரும்."),

  // ── The pot-in-pot cooler ──
  L(8, "k3", "zeer", "இதே ஐடியாவை வெச்சு, நைஜீரியால ஒருத்தர், ரெண்டு பானைக்கு நடுவுல ஈர மணல் வெச்சு, காய்கறியை பல நாள் கெடாம வெச்சார்."),
  L(9, "k3", "zeer", "அந்த கண்டுபிடிப்புக்கு உலக அளவுல விருதே கிடைச்சுது!"),

  // ── Uri ──
  L(10, "k4", "uri", "அடுத்தது உறி! கூரையில இருந்து கயிறுல தொங்குற இந்த கூடை."),
  L(11, "k4", "uri", "பால், தயிர், வெண்ணெய் எல்லாம் இதுல தான். பூனைக்கும் எட்டாது, எலிக்கும் எட்டாது!"),
  L(12, "k4", "uri", "குட்டி கிருஷ்ணன் வெண்ணெய் திருடுன கதையில வர்றதும் இந்த உறி தான். அதான் உறியடி விளையாட்டு!"),

  // ── Kudhir ──
  L(13, "k5", "kudhir", "அப்புறம் குதிர். வீட்டுக்குள்ள ஆள் உயரத்துக்கு நிக்குற பெரிய மண் தொட்டி."),
  L(14, "k5", "kudhir", "அறுவடை நெல்லை மேல இருந்து கொட்டுவாங்க. வேணும்போது கீழ இருக்குற குட்டி ஓட்டை வழியா எடுப்பாங்க."),
  L(15, "k5", "kudhir", "அதனால பழைய நெல் முதல்ல வெளிய வரும், எதுவும் வீணாகாது."),
  L(16, "k5", "kudhir", "பூச்சி வராம இருக்க, உள்ள வேப்பிலையும் போட்டு வைப்பாங்க."),

  // ── Muttram ──
  L(17, "k6", "muttram", "கடைசியா முற்றம். வீட்டு நடுவுல, மேல கூரையே இல்லாத திறந்த இடம்."),
  L(18, "k6", "muttram", "சூடான காத்து மேல போய் வெளிய போயிடும். வீடு முழுக்க வெளிச்சமும் காத்தும் வரும்."),
  L(19, "k6", "muttram", "மழை பெஞ்சா தண்ணி நேரா முற்றத்துக்குள்ள விழும். சில வீடுகள்ல அதை சேமிச்சும் வைப்பாங்க."),

  // ── End ──
  L(20, "k7", "end", "கரண்டும் இல்ல, மெஷினும் இல்ல. ஆனா எல்லாமே செம்ம ஸ்மார்ட் டிசைன்!"),
  L(21, "k7", "end", "உங்க பாட்டி வீட்டுல இதுல எது இருந்துச்சு? கமெண்ட்ல சொல்லுங்க. பிடிச்சிருந்தா சப்ஸ்க்ரைப் பண்ணுங்க!"),
];

export const PAATI_VEEDU: ExVideo = {
  slug: "16 Paati Veedu Design",
  title: "Fridge இல்லாம தண்ணி எப்படி ஜில்லுனு இருந்துச்சு? பாட்டி வீட்டு Design",
  lines: LINES,
  images: {},
  clean: true,
  tall: true,
  ...HOST_VOICE,
};
