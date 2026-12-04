import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

// The uploaded track, served from the app's public file storage.
const TRACK_URL =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/a0e29088ddc7e2d392d4a65119a9c435_skleggle-theme.mp3";
const STORAGE_KEY = "skleggle_bg_audio";

const AudioSettings = createContext({ enabled: false, toggle: () => {} });

// One audio element for the whole app: it keeps playing across page changes and
// pauses while an active game is on screen.
export function AudioProvider({ children }) {
  const location = useLocation();
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "on";
    } catch (e) {
      return false;
    }
  });
  const audioRef = useRef(null);

  const getAudio = () => {
    if (!audioRef.current) {
      const audio = new Audio(TRACK_URL);
      audio.loop = true;
      audio.volume = 0.35;
      audio.preload = "auto";
      audioRef.current = audio;
    }
    return audioRef.current;
  };

  // an active game has its own soundscape — the theme plays everywhere else
  const inActiveGame = location.pathname.startsWith("/game/");

  useEffect(() => {
    const audio = getAudio();
    if (enabled && !inActiveGame) audio.play().catch(() => {});
    else audio.pause();
  }, [enabled, inActiveGame]);

  useEffect(() => () => {
    if (audioRef.current) audioRef.current.pause();
  }, []);

  // called straight from the click, so the browser allows playback to start
  const toggle = () => {
    const next = !enabled;
    try {
      localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch (e) {
      // private mode: the setting simply won't persist
    }
    setEnabled(next);
    const audio = getAudio();
    if (next) audio.play().catch(() => {});
    else audio.pause();
  };

  return <AudioSettings.Provider value={{ enabled, toggle }}>{children}</AudioSettings.Provider>;
}

export function useAudio() {
  return useContext(AudioSettings);
}