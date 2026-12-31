import React, { useEffect, useRef } from 'react';

const shapes = [
  (x, y) => (Math.abs(y) < 7 && Math.abs(x) < 65) || (Math.abs(x) > 44 && Math.abs(x) < 59 && Math.abs(y) < 42) || (Math.abs(x) > 58 && Math.abs(x) < 70 && Math.abs(y) < 29),
  // Two rounded lobes, a tapered base, stem and leaf make a complete apple.
  (x, y) => {
    const left = ((x + 20) / 36) ** 2 + ((y + 2) / 44) ** 2 < 1;
    const right = ((x - 20) / 36) ** 2 + ((y + 2) / 44) ** 2 < 1;
    const base = (x / 43) ** 2 + ((y - 12) / 43) ** 2 < 1;
    const notch = Math.abs(x) < 10 && y < -28;
    const stem = Math.abs(x - 2) < 3 && y >= -58 && y < -29;
    const leaf = ((x - 21) / 20) ** 2 + ((y + 49) / 8) ** 2 < 1;
    return ((left || right || base) && !notch) || stem || leaf;
  },
  // Supplement tub: lid, neck, rounded body, label and a small medical cross.
  (x, y) => {
    const lid = Math.abs(x) < 49 && y > -64 && y < -49;
    const rim = Math.abs(x) < 45 && y >= -49 && y < -40;
    const body = Math.abs(x) < 43 && y >= -40 && y < 59;
    const roundedBase = y >= 49 && y < 64 && Math.abs(x) < 43 &&
      (Math.abs(x) < 30 || (Math.abs(x) - 30) ** 2 + (y - 49) ** 2 < 14 ** 2);
    const outline = body && (Math.abs(x) > 38 || y < -35 || y > 53);
    const label = body && Math.abs(x) < 34 && y > -17 && y < 34 &&
      (Math.abs(x) > 30 || y < -13 || y > 30);
    const cross = body && ((Math.abs(x) < 4 && y > -6 && y < 22) ||
      (Math.abs(x) < 15 && y > 2 && y < 10));
    return lid || rim || roundedBase || outline || label || cross;
  },
];
const random = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const samples = shapes.map((shape, chapter) => {
  const result = [];
  for (let y = -72; y <= 72; y += 2) for (let x = -76; x <= 76; x += 2) {
    if (shape(x, y) && random(x * 241 + y * 17 + chapter * 31) < .78) {
      // Keep the supplement pack centered in its scene at a readable size.
      result.push(chapter === 2 ? [x * .96, y * .96] : [x, y]);
    }
  }
  // Shuffle before limiting: truncating row order used to remove the apple's lower half.
  return result.sort((a, b) => random(a[0] * 211 + a[1] * 37 + chapter * 71) -
    random(b[0] * 211 + b[1] * 37 + chapter * 71));
});
export const firstShapePoints = samples[0];
const ease = t => t * t * (3 - 2 * t);

export default function ParticleMark() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const section = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches || !ctx) return undefined;
    let frame = 0;
    let visible = false;
    let pointer = null;
    let burst = null;
    let activeCenter = null;
    function draw() {
      frame = 0;
      if (!visible) return;
      const bounds = section.getBoundingClientRect();
      const scenes = [...section.querySelectorAll('.lj-scene')];
      const centers = scenes.map(scene => {
        const r = scene.getBoundingClientRect();
        const previewTop = scene.querySelector('.lj-scene-phone').getBoundingClientRect().top - bounds.top;
        const sceneTop = r.top - bounds.top;
        return { x: r.left - bounds.left + r.width / 2, y: sceneTop + (previewTop - sceneTop) / 2 };
      });
      const width = Math.round(bounds.width);
      const height = Math.round(bounds.height);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      ctx.clearRect(0, 0, width, height);
      const current = Math.max(centers[0].y, Math.min(centers[2].y, -bounds.top + innerHeight * .45));
      let from = current < centers[1].y ? 0 : 1;
      const raw = Math.max(0, Math.min(1, (current - centers[from].y) / (centers[from + 1].y - centers[from].y)));
      const t = reduced.matches ? (raw < .5 ? 0 : 1) : ease(raw);
      activeCenter = {
        x: centers[from].x + (centers[from + 1].x - centers[from].x) * t,
        y: centers[from].y + (centers[from + 1].y - centers[from].y) * t,
      };
      const burstAge = burst ? performance.now() - burst.started : Infinity;
      const burstPower = reduced.matches ? 0 : Math.max(0, 1 - burstAge / 1000);
      if (burst && burstPower === 0) burst = null;
      const count = innerWidth < 700 ? 520 : 1050;
      for (let i = 0; i < count; i++) {
        const a = samples[from][Math.floor(i * samples[from].length / count)];
        const b = samples[from + 1][Math.floor(i * samples[from + 1].length / count)];
        const spread = reduced.matches ? 0 : Math.sin(Math.PI * raw) * (random(i + 50) - .5) * 44;
        let x = activeCenter.x + a[0] * (1 - t) + b[0] * t + spread;
        let y = activeCenter.y + a[1] * (1 - t) + b[1] * t + spread * .5;
        if (pointer && !reduced.matches) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const distance = Math.hypot(dx, dy) || 1;
          if (distance < 58) {
            const push = (1 - distance / 58) * 22;
            x += dx / distance * push;
            y += dy / distance * push;
          }
        }
        if (burstPower) {
          const dx = x - burst.x;
          const dy = y - burst.y;
          const distance = Math.hypot(dx, dy) || 1;
          const push = (75 + random(i + 103) * 55) * burstPower;
          x += dx / distance * push;
          y += dy / distance * push;
        }
        ctx.globalAlpha = .55 + random(i + 8) * .45;
        const apple = from === 1 ? 1 - t : from === 0 ? t : 0;
        ctx.fillStyle = apple > .65
          ? (random(i + 18) > .38 ? '#109b6f' : '#32be91')
          : (random(i + 18) > .5 ? '#7950d8' : '#187ecc');
        const size = 1.1 + random(i + 24) * 1.7;
        ctx.fillRect(x, y, size, size);
      }
      ctx.globalAlpha = 1;
      if (burst) schedule();
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const setPointer = event => {
      if (event.pointerType === 'touch') return;
      const rect = section.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      schedule();
    };
    const clearPointer = () => { pointer = null; schedule(); };
    const scatter = event => {
      if (event.target.closest('a, button, summary') || !activeCenter || reduced.matches) return;
      const rect = section.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (Math.hypot(x - activeCenter.x, y - activeCenter.y) > 105) return;
      burst = { x, y, started: performance.now() };
      schedule();
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(section);
    const visibilityObserver = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) schedule();
      else { cancelAnimationFrame(frame); frame = 0; }
    }, { rootMargin: '250px 0px' });
    visibilityObserver.observe(section);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    section.addEventListener('pointermove', setPointer, { passive: true });
    section.addEventListener('pointerleave', clearPointer);
    section.addEventListener('pointerdown', scatter);
    reduced.addEventListener('change', schedule);
    schedule();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); visibilityObserver.disconnect(); removeEventListener('scroll', schedule); removeEventListener('resize', schedule); section.removeEventListener('pointermove', setPointer); section.removeEventListener('pointerleave', clearPointer); section.removeEventListener('pointerdown', scatter); reduced.removeEventListener('change', schedule); };
  }, []);
  return <canvas ref={canvasRef} className="lj-particle-journey" aria-hidden="true" />;
}
