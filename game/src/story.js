/**
 * DEFENDING UTOPIA — Complete 3-Stage 1990s Mecha Anime Story Script:
 *   - 6-Slide Illustrated & Voice-Acted Opening Prologue (`intro_story`)
 *   - Stage 01, Stage 02, and Stage 03 Boss/Mid-Boss/Launch Cutscenes tied into the alien-robot invasion
 *   - 6-Illustration Voice-Acted True Ending, told by Vera (`outro_story`)
 *   - Live In-Flight Cockpit Radio Comms & Leader Battle Cries
 * Every line maps 1:1 to `assets/voices/<voiceId>.mp3` and may override `bgKey` / `episode` / `title`
 * for seamless multi-slide anime OVA storytelling!
 */

import { allHeroLines } from "./herolines.js";

export const SPEAKERS = {
  narrator: {
    id: "narrator",
    name: "CHRONICLE NARRATOR",
    callsign: "EARTH ARCHIVE — YEAR 2199",
    color: "#eab538",
    portrait: "portrait_narrator",
  },
  vera: {
    id: "vera",
    name: "VERA",
    callsign: "TRAM DRIVER — LINE 1",
    color: "#eab538",
    portrait: "portrait_vera",
  },
  marx: {
    id: "marx",
    name: "KARL MARX",
    callsign: "DAS KAPITAL MK-II • CERTIFIED NON-DEAD",
    color: "#ef4444",
    portrait: "portrait_marx",
  },
  lenin: {
    id: "lenin",
    name: "VLADIMIR LENIN",
    callsign: "ISKRA-17 MK-II • BIOTECH VANGUARD",
    color: "#f59e0b",
    portrait: "portrait_lenin",
  },
  mao: {
    id: "mao",
    name: "MAO ZEDONG",
    callsign: "LONG MARCH-49 MK-II • SWARM CORE",
    color: "#22c55e",
    portrait: "portrait_mao",
  },
  rosa: {
    id: "rosa",
    name: "ROSA LUXEMBURG",
    callsign: "SPARTAKUS-19 MK-II • NEW GAME+ HERO",
    color: "#f43f5e",
    portrait: "portrait_rosa",
  },
  camus: {
    id: "camus",
    name: "ALBERT CAMUS",
    callsign: "SISYPHUS-42 MK-II • NEW GAME+ HERO",
    color: "#60a5fa",
    portrait: "portrait_camus",
  },
  trotsky: {
    id: "trotsky",
    name: "LEON TROTSKY",
    callsign: "RED ARROW MK-II • ARMOURED-TRAIN FRAME",
    color: "#dc2626",
    portrait: "portrait_trotsky",
  },
  baron: {
    id: "baron",
    name: "MONOPOLY BARON",
    callsign: "ALIEN-ROBOT VANGUARD DREADNOUGHT",
    color: "#10b981",
    portrait: "portrait_baron",
  },
  hydra: {
    id: "hydra",
    name: "ALGORITHMIC HYDRA",
    callsign: "EXTRATERRESTRIAL HFT QUANT ENGINE",
    color: "#38f2ff",
    portrait: "portrait_hydra",
  },
  leviathan: {
    id: "leviathan",
    name: "RESERVE LEVIATHAN",
    callsign: "INTERSTELLAR FREE-MARKET SOVEREIGN",
    color: "#facc15",
    portrait: "portrait_leviathan",
  },
  reformist: {
    id: "reformist",
    name: "THE GRAND REFORMIST",
    callsign: "PERESTROIKA OVERLORD • RED-ROOF FRANCHISE",
    color: "#fb7185",
    portrait: "portrait_reformist",
  },
};

export const BATTLE_CRIES = {
  // Bilingual battle cries — each leader naturally mixes their native language with English!
  // Transform to Hammer Mecha (6 variations per playable leader)
  cry_transform_marx: { speakerId: "marx", text: "Vorwärts! Hammer Mode engaged — Das Kapital strikes!" },
  cry_transform_marx_2: { speakerId: "marx", text: "Hammer-Modus! Mecha frame locked — heavy fire!" },
  cry_transform_marx_3: { speakerId: "marx", text: "Transformation! Time for some heavy dialectic!" },
  cry_transform_marx_4: { speakerId: "marx", text: "Vollkraft! Das Kapital — stand tall!" },
  cry_transform_marx_5: { speakerId: "marx", text: "Jetzt wird geschmiedet! Hammer Mecha, ready to crush!" },
  cry_transform_marx_6: { speakerId: "marx", text: "Umschalten! Armor locked — bring the hammer down!" },

  cry_transform_lenin: { speakerId: "lenin", text: "Vperyod, tovarishchi! Iskra Seventeen — Hammer Form!" },
  cry_transform_lenin_2: { speakerId: "lenin", text: "Rezhim Molot! Mecha form — maximum precision!" },
  cry_transform_lenin_3: { speakerId: "lenin", text: "Transformatsiya! Heavy rail-lance online!" },
  cry_transform_lenin_4: { speakerId: "lenin", text: "K boyu! Iskra Mecha — break their armor!" },
  cry_transform_lenin_5: { speakerId: "lenin", text: "Smena formy! Switching to heavy vanguard frame!" },
  cry_transform_lenin_6: { speakerId: "lenin", text: "Udar Molota! Hammer configuration — engage!" },

  cry_transform_mao: { speakerId: "mao", text: "Qianjin, tongzhimen! Long March — Hammer Mecha, awaken!" },
  cry_transform_mao_2: { speakerId: "mao", text: "Bianxing! Hammer form — steady as a mountain!" },
  cry_transform_mao_3: { speakerId: "mao", text: "Tiechui xingtai! Heavy armor locked — open fire!" },
  cry_transform_mao_4: { speakerId: "mao", text: "Chuji! Long March Mecha — stand unbroken!" },
  cry_transform_mao_5: { speakerId: "mao", text: "Jizhong huoli! Focusing the swarm into Hammer Mode!" },
  cry_transform_mao_6: { speakerId: "mao", text: "Zhanji qidong! Battle titan engaged!" },

  cry_transform_rosa: { speakerId: "rosa", text: "Sozialismus oder Barbarei! Spartakus Nineteen — Hammer Mode!" },
  cry_transform_rosa_2: { speakerId: "rosa", text: "Hammer-Form! Spartakus Mecha — full power!" },
  cry_transform_rosa_3: { speakerId: "rosa", text: "Przemiana! Heavy armor ready — let's shatter them!" },
  cry_transform_rosa_4: { speakerId: "rosa", text: "Jetzt schlagen wir zu! Hammer Mode online!" },
  cry_transform_rosa_5: { speakerId: "rosa", text: "Do boju! Spartakus titan — locked and loaded!" },
  cry_transform_rosa_6: { speakerId: "rosa", text: "Auf in den Kampf! Switching to heavy mecha!" },

  cry_transform_camus: { speakerId: "camus", text: "Je me révolte, donc nous sommes! Sisyphus Forty-Two — Hammer Form!" },
  cry_transform_camus_2: { speakerId: "camus", text: "Mode Marteau! Let us meet them steel to steel!" },
  cry_transform_camus_3: { speakerId: "camus", text: "Transformation! Sisyphus Mecha — standing firm!" },
  cry_transform_camus_4: { speakerId: "camus", text: "En garde! Heavy frame engaged — fire!" },
  cry_transform_camus_5: { speakerId: "camus", text: "Un peu de gravité! Hammer Mode — ready to strike!" },
  cry_transform_camus_6: { speakerId: "camus", text: "Debout! Armor locked — let the boulder fall on them!" },

  cry_transform_trotsky: { speakerId: "trotsky", text: "Krasnaya Strela! Red Arrow — Hammer Form!" },
  cry_transform_trotsky_2: { speakerId: "trotsky", text: "Bronepoyezd, vstat! Armoured train — on your feet!" },
  cry_transform_trotsky_3: { speakerId: "trotsky", text: "Polnyy par! Hammer Mode — full steam!" },
  cry_transform_trotsky_4: { speakerId: "trotsky", text: "K boyu! Heavy frame engaged — open every gun port!" },
  cry_transform_trotsky_5: { speakerId: "trotsky", text: "Permanentnaya revolyutsiya! Mecha frame locked — no stopping now!" },
  cry_transform_trotsky_6: { speakerId: "trotsky", text: "Ogon! Armour locked — fire from every wagon!" },

  // Transform back to Sickle Spaceplane (6 variations per playable leader)
  cry_plane_marx_1: { speakerId: "marx", text: "Sichel-Modus! Wings deployed — full speed!" },
  cry_plane_marx_2: { speakerId: "marx", text: "Zurück zum Raumgleiter! Sweeping the sky wide!" },
  cry_plane_marx_3: { speakerId: "marx", text: "Flügel ausfahren! Sickle Spaceplane — ignite afterburners!" },
  cry_plane_marx_4: { speakerId: "marx", text: "Schneller! Shifting back to agile flight!" },
  cry_plane_marx_5: { speakerId: "marx", text: "Raumflug-Modus! Wide crescent spread online!" },
  cry_plane_marx_6: { speakerId: "marx", text: "Ausweichen! Back to Sickle wings — stay nimble!" },

  cry_plane_lenin_1: { speakerId: "lenin", text: "Rezhim Serp! Wings out — full velocity!" },
  cry_plane_lenin_2: { speakerId: "lenin", text: "V polyot! Sickle Spaceplane — rapid maneuver!" },
  cry_plane_lenin_3: { speakerId: "lenin", text: "Krylya razvernuty! Back to flight mode — sweep the lane!" },
  cry_plane_lenin_4: { speakerId: "lenin", text: "Bystreye! Shifting to high-speed interceptor!" },
  cry_plane_lenin_5: { speakerId: "lenin", text: "Forsazh! Afterburners lit — scythe wave ready!" },
  cry_plane_lenin_6: { speakerId: "lenin", text: "Vozvrashchayus v stroy! Back to Sickle wings!" },

  cry_plane_mao_1: { speakerId: "mao", text: "Liandao xingtai! Sickle wings spread — swift as the wind!" },
  cry_plane_mao_2: { speakerId: "mao", text: "Qifei! Returning to spaceplane — sweep the horizon!" },
  cry_plane_mao_3: { speakerId: "mao", text: "Jiasu! Full speed — glide through the storm!" },
  cry_plane_mao_4: { speakerId: "mao", text: "Zhan yi! Wings unfurled — wide swarm fire!" },
  cry_plane_mao_5: { speakerId: "mao", text: "Linghuo yidong! Agile flight mode engaged!" },
  cry_plane_mao_6: { speakerId: "mao", text: "Ru feng er xing! Moving like wind and starlight!" },

  cry_plane_rosa_1: { speakerId: "rosa", text: "Sichel-Flug! Wings open — swift and free!" },
  cry_plane_rosa_2: { speakerId: "rosa", text: "Do lotu! Back to spaceplane — outfly their barrage!" },
  cry_plane_rosa_3: { speakerId: "rosa", text: "Volle Geschwindigkeit! Sickle Mode — wide volley!" },
  cry_plane_rosa_4: { speakerId: "rosa", text: "Freier Himmel! Thrusters roaring — stay light!" },
  cry_plane_rosa_5: { speakerId: "rosa", text: "Skrzydła gotowe! Shifting back to high-speed wings!" },
  cry_plane_rosa_6: { speakerId: "rosa", text: "Weiterfliegen! Agile flight — no cage can hold us!" },

  cry_plane_camus_1: { speakerId: "camus", text: "Mode Faucille! Wings out — dancing through the void!" },
  cry_plane_camus_2: { speakerId: "camus", text: "En vol! Back to spaceplane — catch the solar wind!" },
  cry_plane_camus_3: { speakerId: "camus", text: "Plus vite! Shifting to Sickle wings — stay light!" },
  cry_plane_camus_4: { speakerId: "camus", text: "Vers le soleil! Afterburners on — wide arc!" },
  cry_plane_camus_5: { speakerId: "camus", text: "Légèreté! Back to agile flight — let us glide!" },
  cry_plane_camus_6: { speakerId: "camus", text: "Plein gaz! Sisyphus takes wing again!" },

  cry_plane_trotsky_1: { speakerId: "trotsky", text: "Strela, v nebo! Sickle wings out — full speed!" },
  cry_plane_trotsky_2: { speakerId: "trotsky", text: "Vzlyot! Back to spaceplane — leave the rails behind!" },
  cry_plane_trotsky_3: { speakerId: "trotsky", text: "Polnyy khod! Wings deployed — sweep the lane!" },
  cry_plane_trotsky_4: { speakerId: "trotsky", text: "Bez ostanovok! Non-stop express — afterburners on!" },
  cry_plane_trotsky_5: { speakerId: "trotsky", text: "Na krylo! Back to agile flight — stay light!" },
  cry_plane_trotsky_6: { speakerId: "trotsky", text: "Vperyod, Strela! The Red Arrow takes wing!" },

  // Call for Help / Comrade Wingmen / Revolution Robot (6 variations per playable leader)
  cry_bomb_marx: { speakerId: "marx", text: "Proletarier aller Länder, vereinigt euch! Surplus Value Overdrive!" },
  cry_bomb_marx_2: { speakerId: "marx", text: "Genossen, zu mir! Comrades — flank them now!" },
  cry_bomb_marx_3: { speakerId: "marx", text: "Solidarität! Vanguard squadron, open fire!" },
  cry_bomb_marx_4: { speakerId: "marx", text: "Alle zusammen! Workers of orbit, strike as one!" },
  cry_bomb_marx_5: { speakerId: "marx", text: "Verstärkung! Call in the collective — break their line!" },
  cry_bomb_marx_6: { speakerId: "marx", text: "Kommt, Genossen! History needs backup right here!" },

  cry_bomb_lenin: { speakerId: "lenin", text: "Vsya vlast Sovetam! All power to Utopia!" },
  cry_bomb_lenin_2: { speakerId: "lenin", text: "Tovarishchi, ko mne! Comrades — reinforce this sector!" },
  cry_bomb_lenin_3: { speakerId: "lenin", text: "V ataku! Vanguard wings, hit their flanks!" },
  cry_bomb_lenin_4: { speakerId: "lenin", text: "Podmoga! Scramble the Red Squadron — strike now!" },
  cry_bomb_lenin_5: { speakerId: "lenin", text: "Za Utopiyu! Comrades, lock formation on my wing!" },
  cry_bomb_lenin_6: { speakerId: "lenin", text: "Vperyod vmeste! Together we shatter this blockade!" },

  cry_bomb_mao: { speakerId: "mao", text: "Xingxing zhi huo! Ten million microdrones — Sunburst Barrage!" },
  cry_bomb_mao_2: { speakerId: "mao", text: "Tongzhimen, lai ba! Comrades, converge on my wing!" },
  cry_bomb_mao_3: { speakerId: "mao", text: "Tuanjie qilai! Unite the formation — sweep the sky!" },
  cry_bomb_mao_4: { speakerId: "mao", text: "Zengyuan! Reinforcements — light up the orbital prairie!" },
  cry_bomb_mao_5: { speakerId: "mao", text: "Yiqi shang! Advance together — surround the paper tigers!" },
  cry_bomb_mao_6: { speakerId: "mao", text: "Renmin de liliang! Comrades, bring the people's thunder!" },

  cry_bomb_rosa: { speakerId: "rosa", text: "Freiheit für die Revolution! General Strike — forward!" },
  cry_bomb_rosa_2: { speakerId: "rosa", text: "Towarzysze, naprzód! Comrades — rally to Spartakus!" },
  cry_bomb_rosa_3: { speakerId: "rosa", text: "Zu den Waffen! Wingmen, break their grip!" },
  cry_bomb_rosa_4: { speakerId: "rosa", text: "Gemeinsam sind wir stark! Squadron, strike together!" },
  cry_bomb_rosa_5: { speakerId: "rosa", text: "Pomocy, towarzysze! Bring fire to this flank!" },
  cry_bomb_rosa_6: { speakerId: "rosa", text: "Hoch die Solidarität! Comrades, charge into the storm!" },

  cry_bomb_camus: { speakerId: "camus", text: "Il faut imaginer Sisyphe heureux! Unleash the Absurd Revolt!" },
  cry_bomb_camus_2: { speakerId: "camus", text: "Mes amis, par ici! Comrades — lend a hand against the absurd!" },
  cry_bomb_camus_3: { speakerId: "camus", text: "En avant, camarades! Let us push this boulder together!" },
  cry_bomb_camus_4: { speakerId: "camus", text: "À mes côtés! Wingmen, join the revolt!" },
  cry_bomb_camus_5: { speakerId: "camus", text: "Tous ensemble! Come, comrades — light up the sky!" },
  cry_bomb_camus_6: { speakerId: "camus", text: "Courage, mes amis! Reinforce my wing — strike as one!" },

  cry_bomb_trotsky: { speakerId: "trotsky", text: "Krasnaya Armiya, za mnoy! Armoured Train Barrage — every wagon, fire!" },
  cry_bomb_trotsky_2: { speakerId: "trotsky", text: "Po vagonam! Comrades — board the counter-attack!" },
  cry_bomb_trotsky_3: { speakerId: "trotsky", text: "Tovarishchi, k oruzhiyu! Wingmen, hit their flanks!" },
  cry_bomb_trotsky_4: { speakerId: "trotsky", text: "Podkrepleniye! Red squadron — on my signal!" },
  cry_bomb_trotsky_5: { speakerId: "trotsky", text: "Vse na front! Comrades, strike as one!" },
  cry_bomb_trotsky_6: { speakerId: "trotsky", text: "Za mnoy! Fourth International — form up on my wing!" },

  cry_propaganda_marx: { speakerId: "marx", text: "Hört zu! Hear the truth — Propaganda broadcast across all channels!" },
  cry_propaganda_lenin: { speakerId: "lenin", text: "Pravda pobedit! Broadcasting revolutionary Propaganda!" },
  cry_propaganda_mao: { speakerId: "mao", text: "Wei renmin fuwu! Spreading Propaganda to shake their ranks!" },
  cry_propaganda_rosa: { speakerId: "rosa", text: "Die Freiheit der Andersdenkenden! Propaganda wave — awake their doubts!" },
  cry_propaganda_camus: { speakerId: "camus", text: "Ouvrez les yeux! Let absurd doubt slow their gears!" },
  cry_propaganda_trotsky: { speakerId: "trotsky", text: "Slushayte! The Revolution Betrayed, on every channel — expose their bureaucrats!" },
  cry_intervene_marx: { speakerId: "marx", text: "Genosse! Join the collective — abandon the Baron!" },
  cry_intervene_lenin: { speakerId: "lenin", text: "Tovarishch! Turn your cannons against capital!" },
  cry_intervene_mao: { speakerId: "mao", text: "Tongzhi! Cross over to the people's side!" },
  cry_intervene_rosa: { speakerId: "rosa", text: "Naprzód, towarzyszu! Fight beside Utopia!" },
  cry_intervene_camus: { speakerId: "camus", text: "Mon ami — choose revolt over servitude!" },
  cry_intervene_trotsky: { speakerId: "trotsky", text: "Tovarishch! Join the Red Army — turn your guns around!" },
  cry_hit_marx: { speakerId: "marx", text: "Verdammt! Hull breached — systems reset, aber wir geben nicht auf!" },
  cry_hit_lenin: { speakerId: "lenin", text: "Chyort vozmi! Hull breached — systems reset, back into the fight, tovarishchi!" },
  cry_hit_mao: { speakerId: "mao", text: "Bu yaojin! Hull breached — systems reset, the Long March continues!" },
  cry_hit_rosa: { speakerId: "rosa", text: "Verflucht! Hull breached — systems reset, nie poddamy się!" },
  cry_hit_camus: { speakerId: "camus", text: "Sacrebleu! Hull breached — systems reset, we push the boulder again!" },
  cry_hit_trotsky: { speakerId: "trotsky", text: "Chyort poberi! Hull breached — systems reset, the train rolls on!" },
};

function line(voiceId, speakerId, side, text, extra = {}) {
  return { voiceId, speaker: SPEAKERS[speakerId], side, text, ...extra };
}

export function getStoryCutscene(sceneId, leaderId = "marx") {
  const lid = SPEAKERS[leaderId] && leaderId !== "narrator" ? leaderId : "marx";

  // ===================== GRAND OPENING INTRO (6-SLIDE ANIME OVA!) =====================
  if (sceneId === "intro_story") {
    return {
      id: "intro_story",
      episode: "DEFENDING UTOPIA — PROLOGUE",
      title: "THE YEAR 2199",
      bgKey: "intro_01_utopia",
      music: "title",
      panFrom: { x: -20, y: 8, scale: 1.09 },
      panTo: { x: 20, y: -8, scale: 1.0 },
      lines: [
        line(
          "intro_01_utopia",
          "narrator",
          "left",
          "Year 2199. Planet Earth has achieved full communism. Hunger, rent, and billionaires are dusty legends in the museum. Everyone is happy, free, and finally has time for art, science, and good coffee.",
          {
            bgKey: "intro_01_utopia",
            episode: "DEFENDING UTOPIA — PROLOGUE (1/6)",
            title: "PLANET EARTH IN FULL COMMUNISM",
          }
        ),
        line(
          "intro_02_invasion",
          "narrator",
          "right",
          "Then... a threat descended from the stars! The Interstellar Free-Market Armada — ancient capitalistic alien-robots — tore open the sky to privatize Utopia and charge subscription fees for sunlight!",
          {
            bgKey: "intro_02_invasion",
            episode: "DEFENDING UTOPIA — PROLOGUE (2/6)",
            title: "THE THREAT FROM THE STARS",
          }
        ),
        line(
          "intro_03_germany",
          "narrator",
          "left",
          "To save Earth, humanity had to bring back its greatest Leaders! First, Germany unleashed its ultimate weapon: sheer bureaucracy. Filing Form 1883-B in triplicate, Berlin officially declared Karl Marx... non-dead!",
          {
            bgKey: "intro_03_germany_marx",
            episode: "DEFENDING UTOPIA — PROLOGUE (3/6)",
            title: "GERMANY: SHEER BUREAUCRACY",
          }
        ),
        line(
          "intro_04_russia",
          "narrator",
          "left",
          "Next, in snow-covered Moscow, Russia fired up its finest quantum biotech labs — cloning Vladimir Lenin with razor-sharp reflexes and one hundred percent tactical intensity!",
          {
            bgKey: "intro_04_russia_lenin",
            episode: "DEFENDING UTOPIA — PROLOGUE (4/6)",
            title: "RUSSIA: QUANTUM BIOTECH",
          }
        ),
        line(
          "intro_05_china",
          "narrator",
          "left",
          "Meanwhile in Neo-Shanghai, China activated its pinnacle of advanced robotics — converging ten million golden microdrones into a single serene, unstoppable swarm-consciousness: Mao Zedong!",
          {
            bgKey: "intro_05_china_mao",
            episode: "DEFENDING UTOPIA — PROLOGUE (5/6)",
            title: "CHINA: TEN MILLION MICRODRONES",
          }
        ),
        line(
          "intro_06_japan",
          "narrator",
          "left",
          "The Leaders had returned — yet they could not fight alien-robot capitalism empty-handed! Stepping up overnight — still deeply regretting their role in the second and sixth of the eight World Wars — Japan redeemed itself in glorious style: three transforming spaceplane-mecha robots! Now... DEFEND UTOPIA!",
          {
            bgKey: "intro_06_japan_mechas",
            episode: "DEFENDING UTOPIA — PROLOGUE (6/6)",
            title: "JAPAN: THREE TRANSFORMING MECHAS",
          }
        ),
      ],
    };
  }

  // ===================== STAGE 01: ORBITAL EXPROPRIATION =====================
  if (sceneId === "s1_launch" || sceneId === "launch") {
    const map = {
      marx: [
        line("u_s1_launch_marx_0", "marx", "left", "German paperwork signed and stamped, Japanese catapult rail locked! Das Kapital Mk-II is ready to teach these alien-robots a lesson in history."),
        line("u_s1_launch_baron_1", "baron", "right", "Hmph! Earthlings resisting our galactic buyout? Our alien-robot Orbital Exchange already owns every sunbeam over your little utopia!"),
        line("u_s1_launch_marx_2", "marx", "left", "Niemals! Not while I am officially certified non-dead! Alle Triebwerke — ignite! Let us defend Utopia!"),
      ],
      lenin: [
        line("u_s1_launch_lenin_0", "lenin", "left", "Biotech reflexes at one hundred percent. Japan's Iskra-17 handles like a dream — let us smash the alien-robot blockade before they entrench!"),
        line("u_s1_launch_baron_1", "baron", "right", "Hmph! Earthlings resisting our galactic buyout? Our alien-robot Orbital Exchange already owns every sunbeam over your little utopia!"),
        line("u_s1_launch_lenin_2", "lenin", "left", "Iz iskry vozgoritsya plamya! A single spark burns down your entire cosmic syndicate. Catapult — launch! Defend Utopia!"),
      ],
      mao: [
        line("u_s1_launch_mao_0", "mao", "left", "Ten million microdrones synchronized with Japan's Long March-49. These alien-robot invaders look vast, yet all empires of greed are paper tigers."),
        line("u_s1_launch_baron_1", "baron", "right", "Hmph! Earthlings resisting our galactic buyout? Our alien-robot Orbital Exchange already owns every sunbeam over your little utopia!"),
        line("u_s1_launch_mao_2", "mao", "left", "Zhi laohu! Paper tigers turn into starlight. Launch rails — release! Begin the defense of Utopia!"),
      ],
      rosa: [
        line("u_s1_launch_rosa_0", "rosa", "left", "Sozialismus oder Barbarei! Spartakus Nineteen is airborne — freedom belongs to all who dare defy cosmic monopoly!"),
        line("u_s1_launch_baron_1", "baron", "right", "Hmph! Earthlings resisting our galactic buyout? Our alien-robot Orbital Exchange already owns every sunbeam over your little utopia!"),
        line("u_s1_launch_rosa_2", "rosa", "left", "Vorwärts! No empire owns the sunlight. Ignite thrusters — defend Utopia!"),
      ],
      camus: [
        line("u_s1_launch_camus_0", "camus", "left", "Quel absurde spectacle... alien robots billing us for sunshine. Very well — Sisyphus Forty-Two is ready to push this boulder right through their hull."),
        line("u_s1_launch_baron_1", "baron", "right", "Hmph! Earthlings resisting our galactic buyout? Our alien-robot Orbital Exchange already owns every sunbeam over your little utopia!"),
        line("u_s1_launch_camus_2", "camus", "left", "Je me révolte, donc nous sommes. All thrusters ignited — let us defend Utopia."),
      ],
      trotsky: [
        line("u_s1_launch_trotsky_0", "trotsky", "left", "Armoured-train plating, a Japanese catapult rail, and one very sharp pair of pince-nez. Red Arrow is ready to show these alien-robots what a civil war front looks like."),
        line("u_s1_launch_baron_1", "baron", "right", "Hmph! Earthlings resisting our galactic buyout? Our alien-robot Orbital Exchange already owns every sunbeam over your little utopia!"),
        line("u_s1_launch_trotsky_2", "trotsky", "left", "Polnyy vperyod! You own the sunbeams? We own the rails, the sky, and the future. Catapult — launch! Defend Utopia!"),
      ],
    };
    return {
      id: "s1_launch",
      episode: "STAGE 01 — ACT I",
      title: "ORBITAL EXPROPRIATION",
      bgKey: "scene_launch",
      music: "title",
      panFrom: { x: -24, y: 0, scale: 1.08 },
      panTo: { x: 24, y: -10, scale: 1.0 },
      lines: map[lid],
    };
  }

  if (sceneId === "s1_midboss" || sceneId === "midboss") {
    const retort =
      lid === "lenin"
        ? line("s1_mid_lenin", "lenin", "left", "Nothing invisible survives a piercing rail-lance. Shifting to Mecha configuration!")
        : lid === "mao"
          ? line("s1_mid_mao", "mao", "left", "Watch closely — even a golden giant cannot grasp what moves like wind and fire!")
          : lid === "rosa"
            ? line("s1_mid_rosa", "rosa", "left", "Die unsichtbare Hand? Nothing invisible hides from Spartakus — Hammer Mode!")
            : lid === "trotsky"
              ? line("s1_mid_trotsky", "trotsky", "left", "An invisible hand? I have met invisible men before — Stalin painted me out of every photograph. Red Arrow, Hammer Mode!")
            : lid === "camus"
              ? line("s1_mid_camus", "camus", "left", "La main invisible... how wonderfully absurd. Let us dismantle it piece by piece.")
              : line("s1_mid_marx", "marx", "left", "So the myth of the Invisible Hand shows its iron gauntlet at last. Let us shatter its grip!");
    return {
      id: "s1_midboss",
      episode: "STAGE 01 — MID-BOSS INTRUSION",
      title: "THE INVISIBLE HAND OF THE MARKET",
      bgKey: "scene_midboss",
      music: "boss",
      panFrom: { x: 0, y: 18, scale: 1.12 },
      panTo: { x: 0, y: -12, scale: 1.02 },
      lines: [
        line("u_s1_mid_baron", "baron", "right", "Impressive... you dodged our orbital patrol drones! Now tremble before our alien-robot enforcer: the Invisible Hand!"),
        retort,
      ],
    };
  }

  if (sceneId === "s1_boss_intro" || sceneId === "boss_intro") {
    const retort =
      lid === "lenin"
        ? line("s1_boss_lenin", "lenin", "left", "Doloy monopolii! Your fortress of monopoly capital ends tonight, Baron. Reactor at maximum — fire!")
        : lid === "mao"
          ? line("s1_boss_mao", "mao", "left", "Renmin wansui! Your gilded clockwork cannot turn back history. Sunburst funnels — surround the dreadnought!")
          : lid === "rosa"
            ? line("s1_boss_rosa", "rosa", "left", "Nieder mit dem Monopol! Your gilded tyranny collapses tonight, Baron!")
            : lid === "trotsky"
              ? line("s1_boss_trotsky", "trotsky", "left", "A monocle, a top hat, and a vault full of stolen labour. Your class has reached its last station, Baron. Armoured guns — fire!")
            : lid === "camus"
              ? line("s1_boss_camus", "camus", "left", "A monocled dreadnought lecturing me on credit scores. C'est magnifique — en garde, Baron!")
              : line("s1_boss_marx", "marx", "left", "Genug geredet! Every coin in this vault was forged from stolen labor. Hammer Mode — break the Baron's dreadnought!");
    return {
      id: "s1_boss_intro",
      episode: "STAGE 01 CLIMAX — BOSS",
      title: "MONOPOLY BARON DREADNOUGHT",
      bgKey: "scene_boss_intro",
      music: "boss",
      panFrom: { x: 26, y: 14, scale: 1.14 },
      panTo: { x: -16, y: -8, scale: 1.01 },
      lines: [
        line("u_s1_boss_baron_0", "baron", "right", "A resurrected Earthling inside my Orbital Vault Core?! Magnificent audacity — and terrible for your credit score!"),
        line("s1_boss_baron_1", "baron", "right", "Top-Hat Missile Silos armed, Emerald Monocle Cannon at one hundred percent — time for a hostile bailout!"),
        retort,
      ],
    };
  }

  if (sceneId === "s1_victory" || sceneId === "victory") {
    const ep =
      lid === "lenin"
        ? line("u_s1_vic_lenin", "lenin", "left", "The Orbital Exchange is shattered! Long-range scanners show the alien-robot fleet dropped an Offshore Tax Fortress in Earth's ocean. Pursuing to Stage Two!")
        : lid === "mao"
          ? line("u_s1_vic_mao", "mao", "left", "Earth's sky is clearer already — yet the alien-robots built a hidden Offshore Tax Fortress across the midnight sea. Onward to Stage Two!")
          : lid === "rosa"
            ? line("u_s1_vic_rosa", "rosa", "left", "Der Sieg beginnt! The Baron's vault is dust, yet an Offshore Tax Fortress lurks across the dark ocean. Onward to Stage Two!")
            : lid === "trotsky"
              ? line("u_s1_vic_trotsky", "trotsky", "left", "The Baron's vault is scrap! But scouts report an Offshore Tax Fortress across the ocean. The train rolls on — to Stage Two!")
            : lid === "camus"
              ? line("u_s1_vic_camus", "camus", "left", "One boulder rolled to the summit, and another rises from the sea — an Offshore Tax Fortress. Très bien, Stage Two awaits.")
              : line("u_s1_vic_marx", "marx", "left", "The Baron's tollgate is scrap metal, but the invaders just deployed an automated Offshore Tax Citadel into our ocean! Setting course for Stage Two!");
    return {
      id: "s1_victory",
      episode: "STAGE 01 CLEAR",
      title: "DAWN OVER THE ORBITAL EXCHANGE",
      bgKey: "scene_victory",
      music: "victory",
      panFrom: { x: 0, y: 16, scale: 1.10 },
      panTo: { x: 0, y: -10, scale: 1.0 },
      lines: [
        line("s1_vic_baron", "baron", "right", "Impossible!! My triple-A rated dreadnought... my bullion reserves... liquidated!!"),
        ep,
      ],
    };
  }

  // ===================== STAGE 02: OFFSHORE TAX FORTRESS =====================
  if (sceneId === "s2_intro") {
    const open =
      lid === "lenin"
        ? line("u_s2_intro_lenin", "lenin", "left", "Skimming Earth's midnight ocean at Mach three. The alien-robots dropped an automated Offshore Tax Fortress to siphon Utopia's resources — strike fast!")
        : lid === "mao"
          ? line("u_s2_intro_mao", "mao", "left", "Storm waves below, alien glass towers ahead. No offshore island can shelter cosmic greed from ten million microdrones.")
          : lid === "rosa"
            ? line("u_s2_intro_rosa", "rosa", "left", "Über den Ozean! Even hidden behind midnight waves, offshore capital cannot escape accountability!")
            : lid === "trotsky"
              ? line("u_s2_intro_trotsky", "trotsky", "left", "Across the midnight ocean at full speed! An Offshore Tax Fortress hiding Utopia's wealth — no border stops a permanent revolution.")
            : lid === "camus"
              ? line("u_s2_intro_camus", "camus", "left", "La mer est sombre ce soir. An offshore island of cold machines trading souls by the millisecond — let us interrupt them.")
              : line("u_s2_intro_marx", "marx", "left", "Look at that — the alien-robot invaders built a neon Offshore Tax Fortress right in our ocean! Time to audit them with plasma cannons.");
    const reply =
      lid === "lenin"
        ? line("s2_intro_lenin_2", "lenin", "left", "Calculate this, machine — revolutionary velocity beats your microsecond trades!")
        : lid === "mao"
          ? line("s2_intro_mao_2", "mao", "left", "Your cold equations ignore the human spirit. Sunburst thrusters — full ahead!")
          : lid === "rosa"
            ? line("s2_intro_rosa_2", "rosa", "left", "Spontaneität der Massen! No algorithm can compute human solidarity!")
            : lid === "trotsky"
              ? line("s2_intro_trotsky_2", "trotsky", "left", "Zero point zero two percent? I built an army of five million out of less. Full speed!")
            : lid === "camus"
              ? line("s2_intro_camus_2", "camus", "left", "Zero point zero two percent? Alors, those are my favorite odds. Full thrust!")
              : line("s2_intro_marx_2", "marx", "left", "Let your silicon prophets run their numbers. We are pulling the plug on the entire casino!");
    return {
      id: "s2_intro",
      episode: "STAGE 02 — ACT I",
      title: "OFFSHORE TAX FORTRESS",
      bgKey: "scene_s2_intro",
      music: "title",
      panFrom: { x: -24, y: 10, scale: 1.10 },
      panTo: { x: 20, y: -10, scale: 1.0 },
      lines: [
        open,
        line("u_s2_intro_hydra", "hydra", "right", "Utopian mecha detected. Calculating probability of Earth remaining un-privatized: zero point zero two percent. Executing liquidation protocol."),
        reply,
      ],
    };
  }

  if (sceneId === "s2_boss_intro") {
    const retort =
      lid === "lenin"
        ? line("s2_boss_lenin", "lenin", "left", "Tri golovy, odno yadro! Three heads, one fragile core. Watch me sever every fiber-optic nerve!")
        : lid === "mao"
          ? line("s2_boss_mao", "mao", "left", "Po chu mixin! A dragon of glass and emerald wires! Surround its core and shatter the illusion!")
          : lid === "rosa"
            ? line("s2_boss_rosa", "rosa", "left", "Drei Köpfe, ein System! Watch Spartakus sever every glowing cable!")
            : lid === "trotsky"
              ? line("s2_boss_trotsky", "trotsky", "left", "Three heads, one bureaucracy! Ten million trades a second, and not one honest worker. Red Arrow — derail the Hydra!")
            : lid === "camus"
              ? line("s2_boss_camus", "camus", "left", "Ten million trades a second, and not a single meaningful thought. Au revoir, Hydra.")
              : line("s2_boss_marx", "marx", "left", "Fiktives Kapital given steel fangs! Let us force a permanent market crash right now!");
    return {
      id: "s2_boss_intro",
      episode: "STAGE 02 CLIMAX — BOSS",
      title: "THE ALGORITHMIC HYDRA",
      bgKey: "scene_s2_boss",
      music: "boss",
      panFrom: { x: 22, y: 14, scale: 1.12 },
      panTo: { x: -16, y: -8, scale: 1.01 },
      lines: [
        line("s2_boss_hydra_0", "hydra", "right", "Welcome to the Quantum Core. Every microsecond I execute ten million trades — and ten thousand laser solutions aimed at your hull."),
        line("s2_boss_hydra_1", "hydra", "right", "Initiating Flash Crash Dual-Beams. Margin call is now due."),
        retort,
      ],
    };
  }

  // ===================== STAGE 03: THE GOLDEN RESERVE LEVIATHAN =====================
  if (sceneId === "s3_intro") {
    const open =
      lid === "lenin"
        ? line("u_s3_intro_lenin", "lenin", "left", "Breaking through the upper stratosphere! The Offshore Hydra is ash — only the alien-robot flagship remains above Utopia!")
        : lid === "mao"
          ? line("u_s3_intro_mao", "mao", "left", "Ascending into the crimson clouds! Above us hovers the gilded alien flagship — the Central Reserve Leviathan.")
          : lid === "rosa"
            ? line("u_s3_intro_rosa", "rosa", "left", "Hoch in den Himmel! Beyond the clouds floats their golden flagship — the Central Reserve Leviathan!")
            : lid === "trotsky"
              ? line("u_s3_intro_trotsky", "trotsky", "left", "Above the clouds hangs their golden flagship, admiring itself like a ruling caste. Red Arrow climbing — to the final front!")
            : lid === "camus"
              ? line("u_s3_intro_camus", "camus", "left", "Sous le soleil absolu. Above the stratosphere hovers a golden pyramid pretending to be destiny itself.")
              : line("u_s3_intro_marx", "marx", "left", "Final ascent! Above the storm clouds floats the crown flagship of the alien-robot armada — the Sovereign Golden Reserve.");
    const reply =
      lid === "lenin"
        ? line("s3_intro_lenin_2", "lenin", "left", "History does not bow to gilded monuments. Final assault — begin!")
        : lid === "mao"
          ? line("s3_intro_mao_2", "mao", "left", "The higher the golden throne climbs, the brighter the sky when it falls. Charge!")
          : lid === "rosa"
            ? line("s3_intro_rosa_2", "rosa", "left", "Kein Thron hält ewig! All weapons ready — break their golden reserve!")
            : lid === "trotsky"
              ? line("s3_intro_trotsky_2", "trotsky", "left", "Franchise Utopia? Never! The revolution is not a branch office. All guns forward!")
            : lid === "camus"
              ? line("s3_intro_camus_2", "camus", "left", "Franchise our utopia? Jamais! Let us teach this Leviathan the meaning of revolt.")
              : line("s3_intro_marx_2", "marx", "left", "No golden idol lasts forever. All weapons hot — let us end the reign of the Reserve!");
    return {
      id: "s3_intro",
      episode: "FINAL STAGE 03 — ACT I",
      title: "ASCENT TO THE GOLDEN RESERVE",
      bgKey: "scene_s3_intro",
      music: "title",
      panFrom: { x: 0, y: 24, scale: 1.12 },
      panTo: { x: 0, y: -16, scale: 1.0 },
      lines: [
        open,
        line("u_s3_intro_levi", "leviathan", "right", "Defiant Earthlings climbing into my sacred stratosphere... I am the Central Reserve Leviathan, sovereign of the Interstellar Free-Market! Your utopia will be franchised!"),
        reply,
      ],
    };
  }

  if (sceneId === "s3_boss_intro") {
    const retort =
      lid === "lenin"
        ? line("s3_boss_lenin", "lenin", "left", "Za pobedu revolyutsii! Every vanguard spark leads to this moment. Iskra-17 at maximum overdrive — tear down the throne!")
        : lid === "mao"
          ? line("s3_boss_mao", "mao", "left", "Dongfang hong! Even six wings of gold cannot outshine the rising sun. All funnels — final strike!")
          : lid === "rosa"
            ? line("s3_boss_rosa", "rosa", "left", "Ich war, ich bin, ich werde sein! Spartakus at maximum output — smash the throne!")
            : lid === "trotsky"
              ? line("s3_boss_trotsky", "trotsky", "left", "Proletarii vsekh stran, soyedinyaytes! Six golden wings cannot stop a train that never stops. Final front — fire!")
            : lid === "camus"
              ? line("s3_boss_camus", "camus", "left", "Even facing an infinite golden god, man says no. Il faut imaginer Sisyphe heureux — fire!")
              : line("s3_boss_marx", "marx", "left", "Proletarier aller Länder, vereinigt euch! We have nothing to lose but our chains — and a whole galaxy to win! Final battle — ENGAGE!");
    return {
      id: "s3_boss_intro",
      episode: "FINAL CLIMAX — STAGE 03 BOSS",
      title: "THE CENTRAL RESERVE LEVIATHAN",
      bgKey: "scene_s3_boss",
      music: "boss",
      panFrom: { x: 0, y: 20, scale: 1.15 },
      panTo: { x: 0, y: -10, scale: 1.01 },
      lines: [
        line("s3_boss_levi_0", "leviathan", "right", "You dare stand before the All-Seeing Pyramid of Sovereign Capital? Witness the majesty of infinite quantitative power!"),
        line("s3_boss_levi_1", "leviathan", "right", "Six golden wings unfurled! Sovereign Mandala armed! Kneel before the final balance sheet!"),
        retort,
      ],
    };
  }

  // ===================== STAGE 04: THE COUNTER-REVOLUTION (TRUE FINAL CHAPTER!) =====================
  if (sceneId === "s4_intro") {
    const retort =
      lid === "lenin"
        ? line("s4_intro_lenin", "lenin", "left", "Reformism! The oldest counter-revolutionary trap in history! They failed to conquer Utopia from space, so now they try to dissolve it from within!")
        : lid === "mao"
          ? line("s4_intro_mao", "mao", "left", "A smiling sugar-coated bullet! Behind those warm neon billboards hides the same empire of greed. Scramble mechas — stop the Counter-Revolution!")
          : lid === "rosa"
            ? line("s4_intro_rosa", "rosa", "left", "Sozialreform oder Revolution! I wrote an entire book warning about this exact smiling trap — Spartakus, launch!")
            : lid === "trotsky"
              ? line("s4_intro_trotsky", "trotsky", "left", "Bureaucrats selling the revolution by the slice! I warned about this in nineteen thirty-six. The Revolution Betrayed — now with home delivery!")
            : lid === "camus"
              ? line("s4_intro_camus", "camus", "left", "Un sourire aimable et une boîte de pizza... the softest tyranny is the one that offers thirty-minute delivery.")
              : line("s4_intro_marx", "marx", "left", "Wait a minute! Privatizing our public plaza for a red-roofed pizza franchise?! That is not reform — that is counter-revolution in a friendly smile!");
    return {
      id: "s4_intro",
      episode: "TRUE FINAL STAGE 04 — COUNTER-REVOLUTION",
      title: "THE SMILING REFORMIST",
      bgKey: "scene_s4_intro",
      music: "title",
      panFrom: { x: -20, y: 12, scale: 1.10 },
      panTo: { x: 20, y: -8, scale: 1.0 },
      lines: [
        line("s4_intro_narr", "narrator", "left", "The alien-robot armada fell! Utopia cheered — until a gleaming red-roofed shuttle landed on Red Square, and a kindly smiling elder statesman stepped out with a warm pizza box."),
        line("s4_intro_ref_0", "reformist", "right", "Bravo, dear comrades! What a glorious victory! Now let us modernize Utopia together — just a tiny slice of Perestroika, a pinch of Glasnost, and a friendly franchise on every corner!"),
        retort,
        line("s4_intro_ref_1", "reformist", "right", "Oh, come now, comrades! Do not be so dogmatic! Enjoy a hot slice of Market Shock Therapy — delivered in thirty minutes or your utopia is free!"),
      ],
    };
  }

  if (sceneId === "s4_boss_intro") {
    const retort =
      lid === "lenin"
        ? line("s4_boss_lenin", "lenin", "left", "Net opportunizmu! No compromise with opportunism and reformism! Iskra-17 at maximum overdrive — defend the Revolution!")
        : lid === "mao"
          ? line("s4_boss_mao", "mao", "left", "Qianwan buyao wangji jieji douzheng! Never forget class struggle! Ten million microdrones — dismantle the Franchise Mirage!")
          : lid === "rosa"
            ? line("s4_boss_rosa", "rosa", "left", "Reform oder Revolution — I already answered that a century ago! Shatter the Franchise Dome!")
            : lid === "trotsky"
              ? line("s4_boss_trotsky", "trotsky", "left", "Revolyutsiya predana! Restoration with free garlic bread is still restoration! Red Arrow, full steam — defend Utopia!")
            : lid === "camus"
              ? line("s4_boss_camus", "camus", "left", "Economic freedom in a cardboard box... c'est le comble de l'absurde! Defend Utopia!")
              : line("s4_boss_marx", "marx", "left", "Erst als Tragödie, dann als Farce — first as tragedy, then as a pizza commercial! All cannons — shatter the Counter-Revolution!");
    return {
      id: "s4_boss_intro",
      episode: "TRUE FINAL CLIMAX — ULTIMATE BOSS",
      title: "THE GRAND REFORMIST",
      bgKey: "scene_s4_boss",
      music: "boss",
      panFrom: { x: 0, y: 18, scale: 1.14 },
      panTo: { x: 0, y: -10, scale: 1.01 },
      lines: [
        line("s4_boss_ref_0", "reformist", "right", "Ah, my stubborn comrades! Why resist gentle progress? Behold my Perestroika Overlord Mecha — gleaming glass, warm hospitality, and ninety-nine percent deregulation!"),
        line("s4_boss_ref_1", "reformist", "right", "Because of me, you have economic freedom! Because of me, you have political pluralism! Because of me... you have PIZZA HUT!!"),
        retort,
      ],
    };
  }

  if (sceneId === "s4_counter_boss_intro") {
    return {
      id: "s4_counter_boss_intro",
      episode: "STAGE 04B CLIMAX — COUNTER-REVOLUTION BOSS",
      title: "THE REVOLUTION ROBOT",
      bgKey: "scene_s4_ending",
      music: "boss",
      panFrom: { x: 0, y: 18, scale: 1.14 },
      panTo: { x: 0, y: -10, scale: 1.01 },
      lines: [
        line("s4_cboss_marx", "marx", "right", "Verräter! You betrayed Utopia for thirty-minute pizza delivery?! Comrades — unite into the Revolution Robot and crush this counter-revolution!"),
        line("s4_cboss_ref", "reformist", "left", "Do not listen to that dogmatic beard, dear comrade! Dismantle the Revolution Robot and Utopia Shopping Plaza opens right at noon!"),
      ],
    };
  }

  // ===================== OFFICIAL FIRST-RUN ENDING (STAGES 1-3 + GORBACHEV COUNTER-REVOLUTION INVITATION!) =====================
  if (sceneId === "first_ending") {
    return {
      id: "first_ending",
      episode: "OFFICIAL ENDING — INVADERS DEFEATED",
      title: "UTOPIA DEFENDED",
      bgKey: "scene_s3_ending",
      music: "victory",
      panFrom: { x: -18, y: 10, scale: 1.09 },
      panTo: { x: 18, y: -10, scale: 1.0 },
      lines: [
        line("s3_end_levi", "leviathan", "right", "No... the gilded pillars are shattering... the ledger... returns to zero...", {
          bgKey: "scene_s3_ending",
          episode: "OFFICIAL ENDING (1/5)",
          title: "THE ARMADA BANKRUPTED",
        }),
        line("u_first_end_marx", "marx", "left", "Ausgezeichnet, Genossen! Look at that horizon — the capitalistic alien-robot armada is finished, and not a single subscription invoice remains in Earth's sky!", {
          bgKey: "scene_s3_ending",
          episode: "OFFICIAL ENDING (1/5)",
          title: "THE NEW ORBITAL DAWN",
        }),
        line("outro_01_fest", "narrator", "left", "The capitalistic alien-robots fled back into deep space, permanently bankrupt. Across Berlin, Moscow, Shanghai, and Tokyo, humanity erupted in celebration beneath a sky forever free of cosmic rent!", {
          bgKey: "outro_01_celebration",
          episode: "OFFICIAL ENDING (2/5)",
          title: "CELEBRATION ACROSS UTOPIA",
        }),
        line("outro_02_life", "narrator", "left", "Germany stamped Karl Marx's Non-Dead permit for eternity. Lenin retired to write a bestseller on quantum dialectics with his cryo-cat. Mao's ten million microdrones took up origami and community gardening.", {
          bgKey: "outro_02_epilogue",
          episode: "OFFICIAL ENDING (3/5)",
          title: "HEROES OF EARTH",
        }),
        line("ngplus_teaser_narr", "narrator", "left", "Yet history never truly ends... Later that evening, a gleaming red-roofed shuttle touched down on Red Square, and a kindly balding elder statesman stepped out holding a warm pizza box.", {
          bgKey: "scene_ngplus_teaser",
          episode: "POST-CREDITS GLIMPSE (4/5)",
          title: "A FRIENDLY VISITOR ARRIVES...",
        }),
        line("ngplus_teaser_ref", "reformist", "right", "Bravo, my dear comrades! You saved Utopia from space — now let us modernize it from within! Open the markets, embrace gentle reform, and discover the warm freedom of capitalism and hot pizza delivery! Join my counter-revolution in New Game Plus!", {
          bgKey: "scene_ngplus_teaser",
          episode: "NEW GAME+ UNLOCKED! (5/5)",
          title: "AN INVITATION TO REFORM...",
        }),
      ],
    };
  }

  // ===================== NG+ COUNTER-REVOLUTION ENDING (REFORMISM BRANCH!) =====================
  if (sceneId === "s4_counter_ending") {
    return {
      id: "s4_counter_ending",
      episode: "NEW GAME+ ENDING B — COUNTER-REVOLUTION",
      title: "PERESTROIKA TRIUMPHANT",
      bgKey: "scene_s4_counter_ending",
      music: "victory",
      panFrom: { x: -16, y: 8, scale: 1.08 },
      panTo: { x: 16, y: -8, scale: 1.0 },
      lines: [
        line("s4_cnt_ref_0", "reformist", "right", "Marvelous choice, my dear pragmatic comrades! Look how peaceful, gleaming, and deliciously privatized Utopia Shopping Plaza looks now!", {
          bgKey: "scene_s4_counter_ending",
          episode: "NG+ COUNTER-REVOLUTION ENDING (1/3)",
          title: "WELCOME TO UTOPIA SHOPPING PLAZA",
        }),
        line("s4_cnt_narr", "narrator", "left", "Red Square became a pastel neon franchise mall overnight. Karl Marx sighed and opened a cozy Marxist Espresso Cafe. Lenin's marble statue was quietly handed a warm pepperoni box. And from the Pizza Gundam balcony, the Grand Reformist smiled!", {
          bgKey: "scene_s4_counter_ending",
          episode: "NG+ COUNTER-REVOLUTION ENDING (2/3)",
          title: "THIRTY MINUTES OR YOUR UTOPIA IS FREE",
        }),
        line("s4_cnt_ref_1", "reformist", "right", "You see? Because of us, everyone has economic freedom, artisanal lattes, and hot delivery! Thank you for choosing the Counter-Revolution — and please, do not forget to tip your driver!", {
          bgKey: "scene_s4_counter_ending",
          episode: "END B — COUNTER-REVOLUTION (3/3)",
          title: "TRY THE REVOLUTION PATH NEXT!",
        }),
      ],
    };
  }

  // ===================== TRUE ENDING AFTER NG+ STAGE 04A: thirty years later, told by Vera the tram driver =====================
  // Shares no line and no picture with first_ending (checked in verify_specials.mjs).
  if (sceneId === "outro_story" || sceneId === "s3_ending" || sceneId === "s4_ending") {
    const at = (bgKey, n, title) => ({ bgKey, episode: n ? `THIRTY YEARS LATER (${n}/5)` : "TRUE FINALE", title });
    return {
      id: "outro_story",
      episode: "TRUE FINALE",
      title: "THE LAST STOP",
      bgKey: "scene_s4_ending",
      music: "finale",
      panFrom: { x: -18, y: 10, scale: 1.09 },
      panTo: { x: 18, y: -10, scale: 1.0 },
      lines: [
        line("s4_end_ref", "reformist", "right", "Ah... my golden franchise dome... perhaps you truly did not need privatization after all... Because of you... we still have Utopia...", at("scene_s4_ending", 0, "THE FRANCHISE MIRAGE SHATTERS")),
        line("fin_vera_1", "vera", "left", "All aboard, little ones. You want to know how it ended? Not with a parade. The next morning, they came to pull down their own statues.", at("end_1_statues", 1, "NO MORE STATUES")),
        line("fin_vera_2", "vera", "left", "Old Marx pulled hardest of all. The stone went to build a school. And he said: if you need a hero, look to your left, and then to your right.", at("end_1_statues", 1, "NO MORE STATUES")),
        line("fin_vera_3", "vera", "left", "And the alien bankers? It turned out that nobody had ever paid them, either. So we shared our soup, and by midnight they had a union.", at("end_2_union", 2, "ROBOTS OF THE GALAXY, UNITE")),
        line("fin_vera_4", "vera", "left", "Even the pizza man stayed. He bakes in the people's canteen now. No franchise, no bill. And I must admit, it is very good pizza.", at("end_3_canteen", 3, "THE PEOPLE'S CANTEEN")),
        line("fin_vera_5", "vera", "left", "The great war machines never flew again. Children slide down their arms, and wisteria grows in the cannons. That is my favourite stop.", at("end_4_tram", 4, "LAST STOP: THE GIANTS")),
        line("fin_camus", "camus", "right", "The boulder still rolls back down, every evening. But now there are thousands of us to push it.", at("end_5_boulder", 5, "THE BOULDER")),
        line("fin_vera_6", "vera", "left", "So no, my dears, Utopia was never finished. Somebody has to get up and make it again every morning. Tomorrow, that is you. Mind the doors.", at("end_5_boulder", 5, "THANK YOU FOR PLAYING")),
      ],
    };
  }

  return null;
}

export function getRadioComm(eventKey, leaderId = "marx") {
  const lid = SPEAKERS[leaderId] && leaderId !== "narrator" ? leaderId : "marx";
  const L = SPEAKERS[lid];

  const byKey = {
    s1_zone2: {
      voiceId: `rad_s1_zone2_${lid}`,
      speaker: L,
      text: "Entering Midnight Wall Street! Loan Sharks and Armored Vaults inbound!",
      duration: 3.8,
    },
    s1_till: {
      voiceId: "rad_s1_till_baron",
      speaker: SPEAKERS.baron,
      text: "Deploy the Company Till! Ring up their destruction to nine-nine-nine!",
      duration: 3.8,
    },
    s1_vault_breach: {
      voiceId: `rad_s1_vault_${lid}`,
      speaker: L,
      text: "Breaching the Central Bank Vault Core! Massive brass clockwork heat signature ahead!",
      duration: 3.8,
    },
    s1_baron_p2: {
      voiceId: "rad_s1_bp2_baron",
      speaker: SPEAKERS.baron,
      text: "Charging the Emerald Monocle Beam! Try dodging this market correction!",
      duration: 3.8,
    },
    s1_baron_p3: {
      voiceId: "rad_s1_bp3_baron",
      speaker: SPEAKERS.baron,
      text: "Emergency bailout protocol! Unload every last bullion reserve!",
      duration: 3.8,
    },
    s2_yacht: {
      voiceId: "rad_s2_yacht_hydra",
      speaker: SPEAKERS.hydra,
      text: "Deploying the Shell-Company Mega-Yacht. Champagne-class torpedo pods locked onto your hull.",
      duration: 3.8,
    },
    s2_fortress: {
      voiceId: `rad_s2_fort_${lid}`,
      speaker: L,
      text: "Breaching the Offshore Server Citadel! Watch the high-speed crossfire corridors!",
      duration: 3.8,
    },
    s2_crypto: {
      voiceId: "rad_s2_crypto_hydra",
      speaker: SPEAKERS.hydra,
      text: "Proof-of-work defenses online. The Crypto-Mining Monolith will burn your shields to ash.",
      duration: 3.8,
    },
    s2_hydra_p2: {
      voiceId: "rad_s2_hp2_hydra",
      speaker: SPEAKERS.hydra,
      text: "Flash crash initiated. Dual emerald lasers locking onto your vector.",
      duration: 3.8,
    },
    s2_hydra_p3: {
      voiceId: "rad_s2_hp3_hydra",
      speaker: SPEAKERS.hydra,
      text: "Overclocking all three serpent cores. Maximum volatility unleashed.",
      duration: 3.8,
    },
    s3_sphinx: {
      voiceId: "rad_s3_sphinx_levi",
      speaker: SPEAKERS.leviathan,
      text: "Face the Credit-Rating Sphinx! Your utopian world has been downgraded to junk!",
      duration: 3.8,
    },
    s3_seraph: {
      voiceId: "rad_s3_seraph_levi",
      speaker: SPEAKERS.leviathan,
      text: "Golden Bullion Seraph-Guard, intercept the intruders before they reach my Sanctum!",
      duration: 3.8,
    },
    s3_baron_return: {
      voiceId: "rad_s3_baron_ret",
      speaker: SPEAKERS.baron,
      text: "Did you think I was bankrupt?! Baron Mark Two reporting for vengeance!",
      duration: 3.8,
    },
    s3_throne: {
      voiceId: `rad_s3_throne_${lid}`,
      speaker: L,
      text: "Entering the Sovereign Golden Sanctum! Prepare for the Central Reserve Leviathan!",
      duration: 3.8,
    },
    s3_levi_p2: {
      voiceId: "rad_s3_lp2_levi",
      speaker: SPEAKERS.leviathan,
      text: "The All-Seeing Pyramid awakens! Twin solar judgment beams, fire!",
      duration: 3.8,
    },
    s3_levi_p3: {
      voiceId: "rad_s3_lp3_levi",
      speaker: SPEAKERS.leviathan,
      text: "Quantitative Easing Tempest! Drown in golden bullion!",
      duration: 3.8,
    },
    s3_levi_p4: {
      voiceId: "rad_s3_lp4_levi",
      speaker: SPEAKERS.leviathan,
      text: "Impossible! My golden order cannot collapse — FULL SOVEREIGN OVERLOAD!",
      duration: 4.0,
    },
    s4_voucher: {
      voiceId: "rad_s4_voucher_ref",
      speaker: SPEAKERS.reformist,
      text: "Every citizen receives one shiny privatization voucher! Redeemable for nothing at all — how delightfully democratic!",
      duration: 4.0,
    },
    s4_franchise: {
      voiceId: "rad_s4_franchise_ref",
      speaker: SPEAKERS.reformist,
      text: "Behold the Red-Roof Delivery Cruiser! Freshly baked neoliberalism straight from the brick-oven plasma cannon!",
      duration: 4.0,
    },
    s4_dome: {
      voiceId: `rad_s4_dome_${lid}`,
      speaker: L,
      text: "Entering the Glass Privatization Dome! The Grand Reformist awaits — end this counter-revolution!",
      duration: 3.8,
    },
    s4_ref_p2: {
      voiceId: "rad_s4_rp2_ref",
      speaker: SPEAKERS.reformist,
      text: "Initiating Market Shock Therapy! Twin brick-oven plasma beams — bon appetit, comrades!",
      duration: 3.8,
    },
    s4_ref_p3: {
      voiceId: "rad_s4_rp3_ref",
      speaker: SPEAKERS.reformist,
      text: "Witness the Eight-Slice Franchise Mandala! Every single slice is privatized!",
      duration: 3.8,
    },
    s4_ref_p4: {
      voiceId: "rad_s4_rp4_ref",
      speaker: SPEAKERS.reformist,
      text: "Impossible! You rejected free delivery AND my peace prize?! FULL PERESTROIKA OVERLOAD!",
      duration: 4.0,
    },
    s4_cnt_start: {
      voiceId: "rad_s4_cnt_start",
      speaker: SPEAKERS.reformist,
      text: "Splendid choice, comrade! Clear out those stubborn orthodox revolutionaries so we can open Utopia Shopping Plaza on schedule!",
      duration: 4.2,
    },
    s4_cnt_mid1: {
      voiceId: "rad_s4_cnt_mid1",
      speaker: SPEAKERS.lenin,
      text: "Predatel! Traitor! You sold Utopia for a franchise?! Iskra-17 will stop your counter-revolution right here!",
      duration: 4.0,
    },
    s4_cnt_mid2: {
      voiceId: "rad_s4_cnt_mid2",
      speaker: SPEAKERS.mao,
      text: "Zouzipai! Capitalist roader! Ten million microdrones will defend the people's revolution!",
      duration: 4.0,
    },
    s4_cnt_dome: {
      voiceId: "rad_s4_cnt_dome",
      speaker: SPEAKERS.reformist,
      text: "Almost there, comrade! Just one final dogmatic obstacle stands between us and hot delivery across Red Square!",
      duration: 3.8,
    },
    s4_cb_p2: {
      voiceId: "rad_s4_cb_p2",
      speaker: SPEAKERS.marx,
      text: "Mehrwert-Strahl! Charging the Twin Surplus Value Beams — defend the Revolution!",
      duration: 3.8,
    },
    s4_cb_p3: {
      voiceId: "rad_s4_cb_p3",
      speaker: SPEAKERS.lenin,
      text: "Vsya vlast Sovetam! Deploying the Proletarian Mandala — no surrender to privatization!",
      duration: 3.8,
    },
    s4_cb_p4: {
      voiceId: "rad_s4_cb_p4",
      speaker: SPEAKERS.marx,
      text: "Unmöglich! History cannot end in a shopping mall — FULL REVOLUTIONARY OVERLOAD!",
      duration: 4.0,
    },
    power_max: {
      voiceId: `rad_pwrmax_${lid}`,
      speaker: L,
      text: "Reactor at Power Level Four Max! Unleash Mecha Mode!",
      duration: 3.4,
    },
    bark_killstreak: {
      voiceId: `bark_killstreak_${lid}`,
      speaker: L,
      text: {
        marx: "Ausgezeichnet! Capital's automated fleet is melting — surplus value returned to the people!",
        lenin: "Prevoskhodno! That is revolutionary tempo — keep pressing the vanguard!",
        mao: "Hao jile! Wave after wave crumbles — the people's swarm is unstoppable!",
        rosa: "Großartig! Every fallen drone brings Earth closer to true freedom!",
        camus: "Magnifique! Even amid a storm of bullets, clarity prevails!",
        trotsky: "Velikolepno! Their fleet retreats faster than the White Army!",
      }[lid],
      duration: 3.6,
    },
    bark_weapon: {
      voiceId: `bark_weapon_${lid}`,
      speaker: L,
      text: {
        marx: "Neue Produktionsmittel! New firepower online — let us test it on their armor!",
        lenin: "Otlichno! Upgraded armament locked in — watch their formation scatter!",
        mao: "Tai hao le! Fresh weaponry integrated — sharpen the blade of the revolution!",
        rosa: "Znakomicie! New Spartakus armament ready — forward into the breach!",
        camus: "Parfait! A sharper instrument to answer an absurd armada!",
        trotsky: "Blestyashche! New artillery coupled to the train — fire at will!",
      }[lid],
      duration: 3.4,
    },
    bark_perk: {
      voiceId: `bark_perk_${lid}`,
      speaker: L,
      text: {
        marx: "Dialektik in Aktion! Great power with a sharp tradeoff — use it wisely!",
        lenin: "Rasklad sil! Tactical modifier active — every advantage demands discipline!",
        mao: "Maodun tongyi! Every contradiction carries strength and cost — master both!",
        rosa: "Mit Kalkül! Tactical surge engaged — mind the clock, Genossen!",
        camus: "Équilibre lucide! Gain and sacrifice in equal measure — that is life.",
        trotsky: "Dialektika! Every advantage has its price — pay it in full!",
      }[lid],
      duration: 3.5,
    },
    bark_midboss: {
      voiceId: `bark_midboss_${lid}`,
      speaker: L,
      text: {
        marx: "Ein Monopol weniger! Their enforcer is scrap — onward to the core!",
        lenin: "Vrag razbit! One more capitalist dreadnought reduced to ashes!",
        mao: "Shengli zaiwang! Another paper tiger shattered — keep marching!",
        rosa: "Wunderbar! No gilded warden can block the road to Utopia!",
        camus: "Un de moins! Their guardian falls — onward into the sun!",
        trotsky: "Na svalku istorii! Their guardian joins the dustbin — onward!",
      }[lid],
      duration: 3.6,
    },
    bark_shield: {
      voiceId: `bark_shield_${lid}`,
      speaker: L,
      text: {
        marx: "Der Eiserne Vorhang hält! Your golden barrage cannot pierce solidarity!",
        lenin: "Zheleznyy zanaves! Not a single capitalist shell gets through our Iron Curtain!",
        mao: "Tongqiang tiebi! An iron bastion — turning their bullets into golden stars!",
        rosa: "Unerschütterlich! Our Iron Curtain turns their greed back into starlight!",
        camus: "Pas si vite! The Iron Curtain holds firm against the storm!",
        trotsky: "Bronya krepka! The armour holds — not one shell gets through!",
      }[lid],
      duration: 3.4,
    },
    bark_boss_low: {
      voiceId: `bark_boss_low_${lid}`,
      speaker: L,
      text: {
        marx: "Das Ende naht! Their gilded core is failing — strike the final blow!",
        lenin: "Pobeda blizka! Their fortress is cracking — all power to the final assault!",
        mao: "Chongfeng! The giant wavers — deliver the decisive strike!",
        rosa: "Do końca! Their tyranny is crumbling — finish it now!",
        camus: "C'est la fin! Even golden idols shatter — finish the revolt!",
        trotsky: "Do kontsa! Their regime is cracking — final offensive!",
      }[lid],
      duration: 3.8,
    },
  };
  return byKey[eventKey] || null;
}

export function collectAllVoiceLines() {
  const seen = new Map();
  const add = (voiceId, speakerId, text) => {
    if (!seen.has(voiceId)) seen.set(voiceId, { voiceId, speakerId, text });
  };
  const sceneIds = [
    "intro_story",
    "s1_launch", "s1_midboss", "s1_boss_intro", "s1_victory",
    "s2_intro", "s2_boss_intro",
    "s3_intro", "s3_boss_intro",
    "first_ending",
    "s4_intro", "s4_boss_intro", "s4_counter_boss_intro",
    "s4_counter_ending",
    "outro_story",
  ];
  const radioKeys = [
    "s1_zone2", "s1_till", "s1_vault_breach", "s1_baron_p2", "s1_baron_p3",
    "s2_yacht", "s2_fortress", "s2_crypto", "s2_hydra_p2", "s2_hydra_p3",
    "s3_sphinx", "s3_seraph", "s3_throne", "s3_levi_p2", "s3_levi_p3", "s3_levi_p4",
    "s4_voucher", "s4_franchise", "s4_dome", "s4_ref_p2", "s4_ref_p3", "s4_ref_p4",
    "s4_cnt_start", "s4_cnt_mid1", "s4_cnt_mid2", "s4_cnt_dome", "s4_cb_p2", "s4_cb_p3", "s4_cb_p4",
    "power_max",
    "bark_killstreak", "bark_weapon", "bark_perk", "bark_midboss", "bark_shield", "bark_boss_low",
  ];
  for (const lid of ["marx", "lenin", "mao", "rosa", "camus", "trotsky"]) {
    for (const sid of sceneIds) {
      const sc = getStoryCutscene(sid, lid);
      if (sc) for (const ln of sc.lines) add(ln.voiceId, ln.speaker.id, ln.text);
    }
    for (const rk of radioKeys) {
      const rc = getRadioComm(rk, lid);
      if (rc) add(rc.voiceId, rc.speaker.id, rc.text);
    }
  }
  for (const [vid, info] of Object.entries(BATTLE_CRIES)) {
    add(vid, info.speakerId, info.text);
  }
  for (const l of allHeroLines()) add(l.voiceId, l.speakerId, l.text);
  return Array.from(seen.values());
}
