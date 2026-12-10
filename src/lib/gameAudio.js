// Short chime played when an online game passes the turn to this player.
const TURN_ALERT_URL =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/3d0127bb7c4a135882c098902c47c4f4_skleggle-your-turn.mp3";

// Per-hero sounds for their basic attack, tactical and ultimate.
const HERO_SOUNDS = {
  uno: {
    // Uno's Lucky Roll passive: a 1 on his team's own turn counts as a 6
    passive:
      "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/c3c99a7eb1f3404e7e266102a01c0ed3_uno-passive.mp3"
  },
  ambrosia: {
    basicAttack:
      "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/defd2feaaa19bc2a5725c8bc2c2c1b5e_ambrosia-basic-attack.mp3",
    tactical:
      "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/d26cf50ab1549926e373a69f7cbd5f4f_ambrosia-tactical.mp3",
    ultimate:
      "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/daea885d2db5b58c8f8c7c000a9c4057_ambrosia-ultimate.mp3"
  },
  upgrade_master: {
    basicAttack:
      "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/de546e8cf43bdd7edb11e640f87550c7_upgrademaster-basicAttack.mp3",
    tactical:
      "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/8390c9397e694869e91123aa15853a6b_upgrademaster-tactical.mp3",
    ultimate:
      "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/d6d62f2aed75745a0406316d5980ab4f_upgrademaster-ultimate.mp3"
  }
};

const players = {};
const baseVolumes = {};
// master loudness chosen with the volume slider, already run through the curve
let master = 1;

// The slider is not a linear volume knob: cubing it makes the low end genuinely
// quiet, so a setting near zero is barely audible instead of still loud.
export function masterCurve(v) {
  const x = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
  return x * x * x;
}

const level = (base) => Math.min(1, Math.max(0, base * master));

// the audio toggle's slider drives every game sound too
export function setMasterVolume(v) {
  master = masterCurve(v);
  Object.entries(baseVolumes).forEach(([url, base]) => {
    const audio = players[url];
    if (audio) audio.volume = level(base);
  });
}

function play(url, volume) {
  if (!url) return;
  try {
    if (!players[url]) {
      const audio = new Audio(url);
      audio.preload = "auto";
      players[url] = audio;
    }
    const audio = players[url];
    baseVolumes[url] = volume;
    audio.volume = level(volume);
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } catch (e) {
    // a blocked playback must never break the game
  }
}

export function playTurnAlert() {
  play(TURN_ALERT_URL, 0.7);
}

export function playHeroSound(defId, kind) {
  const src = (HERO_SOUNDS[defId] || {})[kind];
  if (src) play(src, 0.8);
}