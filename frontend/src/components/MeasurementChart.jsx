import React, { useEffect, useRef, useState } from 'react';
import { measurementFields } from '../utils/measurementFields.js';
import './MeasurementChart.css';

const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });
const number = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });

export default function MeasurementChart({ measurements = [] }) {
  const [metric, setMetric] = useState('weight');
  const canvas = useRef(null);
  const points = measurements
    .filter(item => item[metric] !== null && item[metric] !== undefined && item[metric] !== '' && Number.isFinite(Number(item[metric])) && Number.isFinite(Date.parse(item.measuredAt)))
    .map(item => ({ id: item.id, time: Date.parse(item.measuredAt), value: Number(item[metric]) }))
    .sort((a, b) => a.time - b.time);
  const label = measurementFields.find(([key]) => key === metric)[1];

  useEffect(() => {
    if (!points.length || !canvas.current) return;
    const element = canvas.current;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let progress = motionPreference.matches ? 1 : 0;
    let frame;
    let disposed = false;
    const start = performance.now();
    function draw() {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) return;
      const ratio = window.devicePixelRatio || 1;
      element.width = width * ratio;
      element.height = height * ratio;
      const context = element.getContext('2d');
      context.scale(ratio, ratio);
      const left = width < 450 ? 48 : 62;
      const right = width - 18;
      const top = 25;
      const bottom = height - 46;
      const values = points.map(point => point.value);
      const low = Math.min(...values);
      const high = Math.max(...values);
      const padding = Math.max((high - low) * 0.15, 1);
      const minimum = Math.max(0, low - padding);
      const maximum = high + padding;
      const first = points[0].time;
      const last = points.at(-1).time;
      const x = point => first === last ? (left + right) / 2 : left + (point.time - first) / (last - first) * (right - left);
      const y = point => bottom - (point.value - minimum) / (maximum - minimum) * (bottom - top);
      context.font = '12px Vazirmatn, Tahoma, sans-serif';
      context.textAlign = 'right';
      for (let index = 0; index <= 4; index++) {
        const position = top + index / 4 * (bottom - top);
        context.strokeStyle = '#e7eaee';
        context.setLineDash([3, 5]);
        context.beginPath(); context.moveTo(left, position); context.lineTo(right, position); context.stroke();
        context.fillStyle = '#5b626d';
        context.fillText(number.format(maximum - index / 4 * (maximum - minimum)), left - 12, position + 4);
      }
      context.setLineDash([]);
      context.save();
      context.beginPath();
      context.rect(left - 12, 0, (right - left + 24) * progress, height);
      context.clip();
      context.globalAlpha = progress;
      const curve = new Path2D();
      curve.moveTo(x(points[0]), y(points[0]));
      points.slice(1).forEach((point, index) => {
        const previous = points[index];
        const middle = (x(previous) + x(point)) / 2;
        curve.bezierCurveTo(middle, y(previous), middle, y(point), x(point), y(point));
      });
      const area = new Path2D(curve);
      area.lineTo(x(points.at(-1)), bottom);
      area.lineTo(x(points[0]), bottom);
      area.closePath();
      const fill = context.createLinearGradient(0, top, 0, bottom);
      fill.addColorStop(0, 'rgba(58, 98, 158, 0.22)');
      fill.addColorStop(0.65, 'rgba(128, 158, 202, 0.08)');
      fill.addColorStop(1, 'rgba(128, 158, 202, 0)');
      context.fillStyle = fill;
      context.fill(area);
      context.save();
      context.strokeStyle = '#234a84';
      context.lineWidth = 3;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.shadowColor = 'rgba(41, 82, 143, 0.24)';
      context.shadowBlur = 9;
      context.shadowOffsetY = 4;
      context.stroke(curve);
      context.restore();
      points.forEach(point => {
        context.beginPath(); context.arc(x(point), y(point), 7, 0, Math.PI * 2);
        context.fillStyle = 'rgba(35, 74, 132, 0.10)'; context.fill();
        context.beginPath(); context.arc(x(point), y(point), 3.5, 0, Math.PI * 2);
        context.fillStyle = '#ffffff'; context.fill();
        context.strokeStyle = '#234a84'; context.lineWidth = 2; context.stroke();
      });
      context.restore();
      context.fillStyle = '#5b626d';
      context.textAlign = 'left';
      context.fillText(date.format(first), left, height - 15);
      if (last !== first) {
        context.textAlign = 'right';
        context.fillText(date.format(last), right, height - 15);
      }
    }
    function animate(now) {
      if (disposed) return;
      const elapsed = Math.min((now - start) / 850, 1);
      progress = motionPreference.matches ? 1 : 1 - (1 - elapsed) ** 3;
      draw();
      if (progress < 1) frame = requestAnimationFrame(animate);
    }
    function finishAnimation() {
      if (!motionPreference.matches) return;
      cancelAnimationFrame(frame);
      progress = 1;
      draw();
    }
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    draw();
    if (progress < 1) frame = requestAnimationFrame(animate);
    motionPreference.addEventListener('change', finishAnimation);
    document.fonts.ready.then(() => { if (!disposed) draw(); });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      motionPreference.removeEventListener('change', finishAnimation);
    };
  }, [measurements, metric]);

  const difference = points.length > 1 ? points.at(-1).value - points[0].value : null;
  return <section className="coach-card measurement-chart">
    <div className="measurement-chart-heading"><h2>روند تغییرات بدن</h2><label>شاخص اندازه‌گیری<select value={metric} onChange={event => setMetric(event.target.value)}>{measurementFields.map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></label></div>
    {!points.length ? <p>هنوز اندازه‌ای برای این شاخص ثبت نشده است.</p> : <>
      <div className="measurement-chart-summary" key={metric}><span>اولین ثبت <b>{number.format(points[0].value)}</b></span><span>آخرین ثبت <b>{number.format(points.at(-1).value)}</b></span>{difference !== null && <span>تغییر <b>{difference > 0 ? '+' : ''}{number.format(difference)}</b></span>}</div>
      <canvas ref={canvas} role="img" aria-label={`نمودار ${label} از ${date.format(points[0].time)} تا ${date.format(points.at(-1).time)}. مقادیر در جدول زیر نمودار در دسترس است.`} />
      {points.length === 1 && <p>برای نمایش روند تغییرات، حداقل دو اندازه‌گیری لازم است.</p>}
      <details><summary>مشاهده مقادیر ثبت‌شده</summary><div className="coach-table"><table><thead><tr><th scope="col">تاریخ ثبت</th><th scope="col">{label}</th></tr></thead><tbody>{points.map(point => <tr key={point.id}><td>{date.format(point.time)}</td><td>{number.format(point.value)}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
}
