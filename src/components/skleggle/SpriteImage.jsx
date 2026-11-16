import React, { useEffect, useState } from "react";

// Sprite art ships as flat single-colour images. This removes that background
// (flood-filled in from the border, so enclosed light areas like white fur
// survive) and renders the sprite with real transparency on the board.
const cache = new Map();

function keyOut(src) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onerror = reject;
    img.onload = () => {
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, W, H);
      const px = data.data;
      const at = (x, y) => (y * W + x) * 4;

      const corners = [at(0, 0), at(W - 1, 0), at(0, H - 1), at(W - 1, H - 1)];
      // already transparent art needs no keying
      const cornerAlpha = corners.reduce((a, j) => a + px[j + 3], 0) / 4;
      if (cornerAlpha < 20) {
        resolve(src);
        return;
      }
      const bg = [0, 1, 2].map((c) => corners.reduce((a, j) => a + px[j + c], 0) / 4);
      const isBg = (j) =>
        Math.abs(px[j] - bg[0]) < 60 && Math.abs(px[j + 1] - bg[1]) < 60 && Math.abs(px[j + 2] - bg[2]) < 60;

      const seen = new Uint8Array(W * H);
      const xs = [];
      const ys = [];
      for (let x = 0; x < W; x += 1) {
        xs.push(x, x);
        ys.push(0, H - 1);
      }
      for (let y = 0; y < H; y += 1) {
        xs.push(0, W - 1);
        ys.push(y, y);
      }
      while (xs.length) {
        const x = xs.pop();
        const y = ys.pop();
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const k = y * W + x;
        if (seen[k]) continue;
        const j = k * 4;
        if (!isBg(j)) continue;
        seen[k] = 1;
        px[j + 3] = 0;
        xs.push(x + 1, x - 1, x, x);
        ys.push(y, y, y + 1, y - 1);
      }
      ctx.putImageData(data, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.src = src;
  });
}

export default function SpriteImage({ src, alt = "", className, style }) {
  const [resolved, setResolved] = useState(() => (src ? cache.get(src) : null));

  useEffect(() => {
    if (!src) return undefined;
    if (cache.has(src)) {
      setResolved(cache.get(src));
      return undefined;
    }
    let alive = true;
    keyOut(src)
      .then((url) => {
        cache.set(src, url);
        if (alive) setResolved(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [src]);

  return <img src={resolved || src} alt={alt} className={className} style={style} loading="lazy" />;
}