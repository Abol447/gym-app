import React, { useEffect, useState } from 'react';
import { getOverview } from '../api/public.js';

const fallback = { stats: [{ value: '+۱۲۰', label: 'باشگاه فعال' }, { value: '+۸ هزار', label: 'ورزشکار' }, { value: '+۳۵۰', label: 'مربی حرفه‌ای' }] };
const features = [
  { number: '01', title: 'مدیریت اعضا', text: 'پرونده، وضعیت عضویت و اطلاعات هر ورزشکار را یک‌جا و همیشه در دسترس داشته باشید.' },
  { number: '02', title: 'برنامه تمرینی', text: 'مربی‌ها برنامه‌های دقیق می‌سازند و ورزشکار اجرای هر جلسه را ثبت می‌کند.' },
  { number: '03', title: 'اندازه‌گیری پیشرفت', text: 'تغییرات وزن، ترکیب بدن و رکوردها را در طول زمان واضح و قابل پیگیری ببینید.' },
];

export default function LandingPage() {
  const [overview, setOverview] = useState(fallback);
  useEffect(() => { getOverview().then(setOverview).catch(() => setOverview(fallback)); }, []);
  return <div className="landing-page">
    <header className="site-header"><a className="site-logo" href="/"><span>G</span><b>باشگاه من</b></a><nav><a href="#features">امکانات</a><a href="#workflow">نحوه کار</a><a href="#about">درباره ما</a></nav><a className="header-login" href="/login">ورود به پنل <span>←</span></a></header>
    <main>
      <section className="hero"><div className="hero-content"><span className="hero-kicker"><i /> مدیریت باشگاه، بدون پیچیدگی</span><h1>هر چیزی که برای<br /><em>رشد باشگاه</em> لازم دارید.</h1><p>از برنامه‌ریزی تمرین تا دنبال‌کردن پیشرفت ورزشکار؛ یک فضای یکپارچه برای مدیر، مربی و شاگرد.</p><div className="hero-actions"><a className="primary-cta" href="/login">شروع مدیریت <span>←</span></a><a className="secondary-cta" href="#features">مشاهده امکانات</a></div></div>
        <div className="hero-visual"><div className="visual-glow" /><div className="dashboard-card"><div className="dash-head"><div><small>امروز</small><strong>وضعیت باشگاه</strong></div><span className="dash-avatar">م</span></div><div className="dash-grid"><div className="metric"><small>اعضای فعال</small><b>۲۴۸</b><span>↑ ۱۲٪</span></div><div className="metric"><small>تمرین امروز</small><b>۶۷</b><span>↑ ۸٪</span></div></div><div className="chart-card"><div className="chart-title"><b>روند فعالیت</b><small>این هفته</small></div><div className="bars">{[42,62,50,78,68,91,73].map((height,i) => <i key={i} style={{ height: `${height}%` }} />)}</div></div><div className="member-row"><span className="member-avatar">ع</span><div><b>علی محمدی</b><small>برنامه افزایش حجم</small></div><strong>۸۴٪</strong></div></div><div className="floating-badge"><span>✓</span><div><b>تمرین ثبت شد</b><small>همین الان</small></div></div></div>
      </section>
      <section className="stats-strip">{overview.stats.map((stat) => <div key={stat.label}><b>{stat.value}</b><span>{stat.label}</span></div>)}</section>
      <section className="features-section" id="features"><div className="section-heading"><span className="hero-kicker"><i /> ابزارهای اصلی</span><h2>تمرکز روی ورزش،<br />نه کارهای تکراری.</h2><p>فرآیندهای روزمره باشگاه را ساده کرده‌ایم تا وقت بیشتری برای اعضا و رشد مجموعه داشته باشید.</p></div><div className="feature-grid">{features.map((feature) => <article className="feature-card" key={feature.number}><span>{feature.number}</span><h3>{feature.title}</h3><p>{feature.text}</p><a href="/login">بیشتر بدانید ←</a></article>)}</div></section>
      <section className="workflow" id="workflow"><div><span className="hero-kicker"><i /> یک جریان ساده</span><h2>از ثبت عضو تا دیدن نتیجه</h2></div><ol><li><b>۱</b><span><strong>عضو را اضافه کنید</strong><small>اطلاعات پایه و اهداف ورزشی</small></span></li><li><b>۲</b><span><strong>برنامه بسازید</strong><small>حرکت، ست و تکرار دقیق</small></span></li><li><b>۳</b><span><strong>پیشرفت را ببینید</strong><small>گزارش‌های روشن و کاربردی</small></span></li></ol></section>
      <section className="final-cta" id="about"><span>آماده‌ای باشگاهت را حرفه‌ای‌تر مدیریت کنی؟</span><a href="/login">ورود به سامانه ←</a></section>
    </main><footer><a className="site-logo" href="/"><span>G</span><b>باشگاه من</b></a><p>سامانه یکپارچه مدیریت باشگاه و برنامه تمرینی</p><small>© ۱۴۰۵ باشگاه من</small></footer>
  </div>;
}

