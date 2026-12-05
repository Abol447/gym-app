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
    function draw() {
      const width = element.clientWidth;
      const height = 300;
      const ratio = window.devicePixelRatio || 1;
      element.width = width * ratio;
      element.height = height * ratio;
      const context = element.getContext('2d');
      context.scale(ratio, ratio);
      const left = 62;
      const right = width - 25;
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
        context.strokeStyle = '#e5ece6';
        context.beginPath(); context.moveTo(left, position); context.lineTo(right, position); context.stroke();
        context.fillStyle = '#5b6d62';
        context.fillText(number.format(maximum - index / 4 * (maximum - minimum)), left - 12, position + 4);
      }
      context.strokeStyle = '#146044';
      context.lineWidth = 2.5;
      context.beginPath();
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(x(point), y(point));
        else context.lineTo(x(point), y(point));
      });
      context.stroke();
      points.forEach(point => {
        context.beginPath(); context.arc(x(point), y(point), 4, 0, Math.PI * 2);
        context.fillStyle = '#146044'; context.fill();
      });
      context.fillStyle = '#5b6d62';
      context.textAlign = 'left';
      context.fillText(date.format(first), left, height - 15);
      if (last !== first) {
        context.textAlign = 'right';
        context.fillText(date.format(last), right, height - 15);
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    draw();
    document.fonts.ready.then(() => { if (element.isConnected) draw(); });
    return () => observer.disconnect();
  }, [measurements, metric]);

  const difference = points.length > 1 ? points.at(-1).value - points[0].value : null;
  return <section className="coach-card measurement-chart">
    <div className="measurement-chart-heading"><h2>روند تغییرات بدن</h2><label>شاخص اندازه‌گیری<select value={metric} onChange={event => setMetric(event.target.value)}>{measurementFields.map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></label></div>
    {!points.length ? <p>هنوز اندازه‌ای برای این شاخص ثبت نشده است.</p> : <>
      <div className="measurement-chart-summary"><span>اولین ثبت <b>{number.format(points[0].value)}</b></span><span>آخرین ثبت <b>{number.format(points.at(-1).value)}</b></span>{difference !== null && <span>تغییر <b>{difference > 0 ? '+' : ''}{number.format(difference)}</b></span>}</div>
      <canvas ref={canvas} role="img" aria-label={`نمودار ${label} از ${date.format(points[0].time)} تا ${date.format(points.at(-1).time)}. مقادیر در جدول زیر نمودار در دسترس است.`} />
      {points.length === 1 && <p>برای نمایش روند تغییرات، حداقل دو اندازه‌گیری لازم است.</p>}
      <details><summary>مشاهده مقادیر ثبت‌شده</summary><div className="coach-table"><table><thead><tr><th scope="col">تاریخ ثبت</th><th scope="col">{label}</th></tr></thead><tbody>{points.map(point => <tr key={point.id}><td>{date.format(point.time)}</td><td>{number.format(point.value)}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
}
