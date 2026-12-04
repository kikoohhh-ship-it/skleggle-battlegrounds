// Short chime played when an online game passes the turn to this player.
const TURN_ALERT_URL =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/3d0127bb7c4a135882c098902c47c4f4_skleggle-your-turn.mp3";

let alertEl = null;

export function playTurnAlert() {
  try {
    if (!alertEl) {
      alertEl = new Audio(TURN_ALERT_URL);
      alertEl.preload = "auto";
      alertEl.volume = 0.7;
    }
    alertEl.currentTime = 0;
    alertEl.play().catch(() => {});
  } catch (e) {
    // a blocked playback must never break the turn
  }
}