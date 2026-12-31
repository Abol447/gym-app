import React, { useEffect, useRef, useState } from 'react';

const ease = value => value * value * (3 - 2 * value);
const random = value => {
  const result = Math.sin(value * 127.1) * 43758.5453;
  return result - Math.floor(result);
};

export default function LandingLoader() {
  const [phase, setPhase] = useState(() => {
    try { return sessionStorage.getItem('paydar-intro-seen') ? 'done' : 'loading'; }
    catch { return 'loading'; }
  });
  const markRef = useRef(null);
  const canvasRef = useRef(null);
  const progressRef = useRef(null);

  useEffect(() => {
    if (phase === 'done') return undefined;
    let cancelled = false;
    let readyTimer;
    let imageTimeout;
    let frame = 0;
    let target;

    function finish() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (target) target.style.opacity = '';
      if (!cancelled) {
        try { sessionStorage.setItem('paydar-intro-seen', '1'); } catch { /* Storage can be unavailable. */ }
        setPhase('done');
      }
    }

    function startParticleFlight() {
      if (cancelled) return;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      target = document.querySelector('.lj-nav .lj-brand img');
      if (reduced || !target || !markRef.current?.naturalWidth || !canvasRef.current) {
        finish();
        return;
      }
      const targetRect = target.getBoundingClientRect();
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      const width = innerWidth;
      const height = innerHeight;
      canvas.width = width;
      canvas.height = height;
      const source = document.createElement('canvas');
      source.width = 104;
      source.height = 104;
      const sample = source.getContext('2d', { willReadFrequently: true });
      sample.drawImage(markRef.current, 0, 0, 104, 104);
      const pixels = sample.getImageData(0, 0, 104, 104).data;
      const sourcePoints = [];
      for (let y = 2; y < 102; y += 3) for (let x = 2; x < 102; x += 3) {
        const index = (y * 104 + x) * 4;
        if (Math.max(pixels[index], pixels[index + 1], pixels[index + 2]) > 75) {
          sourcePoints.push([x - 52, y - 52, pixels[index], pixels[index + 1], pixels[index + 2]]);
        }
      }
      if (!sourcePoints.length) { finish(); return; }
      const targetX = targetRect.left + targetRect.width / 2;
      const targetY = targetRect.top + targetRect.height / 2;
      const startedFlight = performance.now();
      const duration = 950;
      const count = Math.min(440, sourcePoints.length);
      target.style.opacity = '0';
      setPhase('flying');

      function animate(now) {
        if (cancelled) return;
        const progress = Math.min(1, (now - startedFlight) / duration);
        const moved = ease(progress);
        target.style.opacity = String(Math.max(0, Math.min(1, (progress - .78) / .22)));
        context.clearRect(0, 0, width, height);
        for (let i = 0; i < count; i++) {
          const origin = sourcePoints[Math.floor(i * sourcePoints.length / count)];
          const swirl = Math.sin(Math.PI * progress) * (random(i + 4) - .5) * 50;
          const scaled = 1 - moved + moved * targetRect.width / 104;
          const x = width / 2 + (targetX - width / 2) * moved + origin[0] * scaled + swirl;
          const y = height / 2 + (targetY - height / 2) * moved + origin[1] * scaled + swirl * .5;
          context.globalAlpha = .65 + random(i + 18) * .35;
          context.fillStyle = `rgb(${origin[2]}, ${origin[3]}, ${origin[4]})`;
          const dot = 1.8 - moved * .8;
          context.fillRect(x, y, dot, dot);
        }
        context.globalAlpha = 1;
        if (progress < 1) frame = requestAnimationFrame(animate);
        else finish();
      }
      frame = requestAnimationFrame(animate);
    }

    const mark = markRef.current;
    const imageReady = mark?.decode?.().catch(() => {}) || Promise.resolve();
    Promise.race([imageReady, new Promise(resolve => { imageTimeout = setTimeout(resolve, 260); })]).then(() => {
      if (cancelled) return;
      clearTimeout(imageTimeout);
      if (progressRef.current) progressRef.current.style.width = '100%';
      readyTimer = setTimeout(startParticleFlight, 160);
    });
    return () => {
      cancelled = true;
      clearTimeout(readyTimer);
      clearTimeout(imageTimeout);
      cancelAnimationFrame(frame);
      if (target) target.style.opacity = '';
    };
  }, []);

  if (phase === 'done') return null;
  return <div className={`lj-loader lj-loader-${phase}`} aria-hidden="true">
    <div className="lj-loader-backdrop" />
    <img ref={markRef} className="lj-loader-mark" src="/training-brand.jpeg" alt="" />
    <canvas ref={canvasRef} className="lj-loader-particles" />
    <div className="lj-loader-progress"><div className="lj-loader-track"><div ref={progressRef} className="lj-loader-fill" /></div></div>
  </div>;
}
