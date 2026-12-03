import React from 'react';

const bars = [48, 65, 56, 82, 70, 92, 76];
const days = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export default function ActivityChart() {
  return <article className="admin-panel" id="reports">
    <div className="admin-panel-title"><div><small>وضعیت تمرین‌ها</small><h3>فعالیت این هفته</h3></div><span>۷ روز اخیر</span></div>
    <div className="admin-chart">{bars.map((height, index) => <div key={days[index]}><i style={{ height: `${height}%` }} /><small>{days[index]}</small></div>)}</div>
    <div className="chart-summary"><span><i /> تمرین تکمیل‌شده</span><b>۳۸۴ جلسه</b></div>
  </article>;
}
