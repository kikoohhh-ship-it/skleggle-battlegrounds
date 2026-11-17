import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

// Pip layout for a six-sided die (x, y on a 3×3 grid).
const PIPS = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]
};

function Face({ value }) {
  const pips = PIPS[Math.min(6, Math.max(1, value))] || PIPS[1];
  return (
    <div
      className="relative rounded-lg bg-[hsl(var(--theme-card-background-1))] border-2 border-[hsl(var(--theme-border-border-2))] shadow-lg"
      style={{ width: 42, height: 42, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "repeat(3, 1fr)", padding: 4 }}
    >
      {[0, 1, 2].map((y) =>
        [0, 1, 2].map((x) => {
          const on = pips.some(([px, py]) => px === x && py === y);
          return (
            <span
              key={x + "-" + y}
              className="rounded-full"
              style={{ background: on ? "#1F2937" : "transparent", width: 7, height: 7, justifySelf: "center", alignSelf: "center" }}
            />
          );
        })
      )}
    </div>
  );
}

// Shows the dice the engine just rolled, then fades away.
export default function DiceTray({ rolls }) {
  const [shown, setShown] = useState([]);
  const lastIdRef = useRef(0);
  const startedRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!rolls) return;
    if (!startedRef.current) {
      startedRef.current = true;
      lastIdRef.current = rolls.length ? rolls[rolls.length - 1].id : 0;
      return;
    }
    const fresh = rolls.filter((r) => (r.id || 0) > lastIdRef.current);
    if (!fresh.length) return;
    lastIdRef.current = fresh[fresh.length - 1].id;
    setShown(fresh.slice(-4));
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setShown([]), 4500);
  }, [rolls]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-2">
      <AnimatePresence>
        {shown.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.9 }}
            className="flex items-end gap-2 bg-black/70 rounded-2xl px-4 py-3 shadow-2xl"
          >
            {shown.map((r, i) => (
              <motion.div
                key={r.id + "-" + i}
                initial={{ rotate: -20, scale: 0.4 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 14, delay: i * 0.05 }}
                className="flex flex-col items-center gap-1"
              >
                <Face value={r.v} />
                <span className="text-[10px] font-bold text-white/80">d{r.sides || 6} · {r.v}</span>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}