// The film footage: one silent video that holds all clips, kept in step with the film's clock.
// footage.js holds the video (built by tools/intro/footage.sh); REEL in timeline.js says which part plays when.
import { REEL } from './timeline.js';
import { FOOTAGE } from './footage.js';

const TOP = 83, BOTTOM = 817;
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export function createReel() {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'auto'; video.setAttribute('aria-hidden', 'true');
  video.style.cssText = 'position:absolute;width:2px;height:2px;opacity:0;pointer-events:none';
  const raw = atob(FOOTAGE), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  video.src = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
  const near = (t) => REEL.find(([from, to]) => t >= from - 2 && t < to), at = (t) => REEL.find(([from, to]) => t >= from && t < to);

  const last = document.createElement('canvas'); let lastPart = null; // the newest frame, shown again if the video has to catch up

  return {
    video,
    // Call once per frame. stepped: a test or the video maker moves the clock by hand, so nothing may play by itself.
    sync(t, stepped) {
      const part = near(t); if (!part) { if (!video.paused) video.pause(); return; }
      const want = part[2] + Math.max(0, t - part[0]);
      if (stepped || t < part[0]) { if (!video.paused) video.pause(); if (!video.seeking && Math.abs(video.currentTime - want) > 0.015) video.currentTime = want; return; }
      if (video.paused) video.play().catch(() => {});
      if (!video.seeking && Math.abs(video.currentTime - want) > 0.3) video.currentTime = want;
    },
    stop() { if (!video.paused) video.pause(); },
    // Fills the frame with the clip. Returns false when there is nothing to show yet.
    draw(c, t, w) {
      const part = at(t); if (!part) return true;
      if (video.readyState >= 2 && !video.seeking) {
        if (last.width !== video.videoWidth) { last.width = video.videoWidth; last.height = video.videoHeight; }
        last.getContext('2d').drawImage(video, 0, 0); lastPart = part;
      } else if (lastPart !== part) return false;
      const vw = last.width, vh = last.height, h = BOTTOM - TOP, s = Math.max(w / vw, h / vh);
      c.save(); c.globalAlpha = Math.min(ease((t - part[0]) / 0.6), ease((part[1] - t) / 0.6)); c.beginPath(); c.rect(800 - w / 2, TOP, w, h); c.clip(); c.imageSmoothingQuality = 'high';
      c.drawImage(last, 800 - (vw * s) / 2, (TOP + BOTTOM - vh * s) / 2, vw * s, vh * s);
      const g = c.createLinearGradient(0, BOTTOM - 170, 0, BOTTOM); g.addColorStop(0, 'rgba(6,8,7,0)'); g.addColorStop(1, 'rgba(6,8,7,.75)'); c.fillStyle = g; c.fillRect(800 - w / 2, BOTTOM - 170, w, 170);
      c.restore(); return true;
    },
  };
}
