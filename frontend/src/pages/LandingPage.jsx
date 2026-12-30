import React, { useEffect, useRef, useState } from 'react';
import './LandingPage.css';
import './LandingJourney.css';
import InterfaceIcon from '../components/InterfaceIcon.jsx';

const chapters = [
  { icon: 'library', label: 'تمرین', title: 'هر حرکت، یک قدم جلوتر.', text: 'برنامه اختصاصی بنویسید؛ از روزهای تمرین و تعداد ست‌ها تا سوپرست و ویدئوی اجرای حرکت. شاگرد برنامه‌اش را همان‌جا همراه دارد.', tag: 'از برنامه‌ریزی تا ثبت هر ست', rows: [['پرس سینه', '۳ ست × ۱۲ تکرار'], ['اسکوات', '۴ ست × ۱۰ تکرار'], ['لت سیم‌کش', '۳ ست × ۱۲ تکرار']] },
  { icon: 'nutrition', label: 'تغذیه و مکمل', title: 'کنار هر تمرین، یک برنامه کامل.', text: 'وعده‌های غذایی و برنامه مکمل و ویتامین را برای هر شاگرد تنظیم کنید. همه برنامه‌ها در پنل شخصی او، مرتب و در دسترس‌اند.', tag: 'برنامه روزانه، واضح و منظم', rows: [['صبحانه', 'وعده اول روز'], ['ناهار', 'وعده اصلی'], ['مکمل و ویتامین', 'طبق برنامه مربی']] },
  { icon: 'reports', label: 'پیشرفت', title: 'تلاش‌ها دیده می‌شوند.', text: 'شاگرد ست‌ها، وزن و تکرار واقعی را ثبت می‌کند. مربی گزارش جلسات و تغییرات اندازه‌های بدنی را می‌بیند تا برای قدم بعدی تصمیم بگیرد.', tag: 'هر جلسه، بخشی از مسیر شما', rows: [['جلسه تمرینی', 'پایان‌یافته'], ['ست‌های ثبت‌شده', '۱۲ ست'], ['مدت تمرین', '۴۵ دقیقه']] },
];
const features = [
  ['person', 'هر شاگرد، یک فضای شخصی', 'برنامه‌ها و اطلاعات هر شاگرد را جدا و منظم مدیریت کنید.'],
  ['library', 'بانک حرکات و ویدئو', 'حرکت را انتخاب کنید و اجرای آن را در پیش‌نمایش ببینید.'],
  ['calendar', 'برنامه‌ریزی روز و هفته', 'برنامه هر روز را متناسب با دوره تمرینی بچینید.'],
  ['nutrition', 'برنامه غذایی', 'وعده‌های هر روز را کنار برنامه تمرینی قرار دهید.'],
  ['capsule', 'مکمل و ویتامین', 'برنامه مکمل‌ها را در بخش اختصاصی تنظیم کنید.'],
  ['reports', 'گزارش جلسات', 'از ست‌های ثبت‌شده تا روند تغییرات بدن را دنبال کنید.'],
];

function Demo({ chapter = 0 }) {
  const item = chapters[chapter];
  return <div className="lj-demo">
    <div className="lj-demo-top"><img src="/training-brand.jpeg" alt="" /><span>مربی من<small>پنل شاگرد · پیش‌نمایش نمونه</small></span><InterfaceIcon name="menu" /></div>
    <div className="lj-demo-greeting"><small>برای یک قدم بهتر آماده‌ای؟</small><h3>امروز، نوبت توست.</h3><span><InterfaceIcon name="calendar" /> برنامه شخصی من</span></div>
    <div className="lj-demo-tabs">{chapters.map((c, i) => <span key={c.label} className={i === chapter ? 'is-active' : ''}><InterfaceIcon name={c.icon} />{c.label}</span>)}</div>
    <div className="lj-demo-heading"><b>{item.tag}</b><span className="lj-status">فعال</span></div>
    {item.rows.map(([name, detail], i) => <div className="lj-demo-row" key={name}><span className="lj-demo-icon"><InterfaceIcon name={chapter === 0 ? 'library' : item.icon} /></span><div><b>{name}</b><small>{detail}</small></div><span className="lj-row-number">{['۰۱', '۰۲', '۰۳'][i]}</span></div>)}
    {chapter === 2 ? <div className="lj-chart" aria-label="نمودار نمایشی پیشرفت">{[32, 48, 40, 65, 58, 84, 95].map((h,i) => <span key={i} style={{ height: h + '%' }} />)}</div> : <div className="lj-demo-bottom"><InterfaceIcon name="check" />{chapter === 0 ? 'تمرین با برنامه، پیشرفت با استمرار' : 'همه‌چیز کنار برنامه تمرینی'}</div>}
  </div>;
}

export default function LandingPage() {
  const root = useRef(null);
  const journey = useRef(null);
  const [active, setActive] = useState(0);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const previous = document.title;
    document.title = 'مربی من | تمرین، تغذیه و پیشرفت';
    return () => { document.title = previous; };
  }, []);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = journey.current;
      const rect = el.getBoundingClientRect();
      const available = rect.height - window.innerHeight;
      const p = Math.max(0, Math.min(1, -rect.top / Math.max(1, available)));
      setActive(Math.min(2, Math.floor(p * 3)));
      root.current.style.setProperty('--journey-progress', p);
      root.current.style.setProperty('--hero-shift', motion.matches ? '0px' : `${Math.min(window.scrollY * .16, 100)}px`);
      root.current.style.setProperty('--scene-tilt', motion.matches ? '0deg' : `${Math.sin(p * Math.PI * 4) * 3}deg`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); motion.removeEventListener('change', schedule); };
  }, []);
  return <div className="lj-page" dir="rtl" ref={root}>
    <a className="lj-skip" href="#landing-main">رفتن به محتوای اصلی</a>
    <header className="lj-nav"><a href="/" className="lj-brand"><img src="/training-brand.jpeg" alt="" />مربی من</a><nav className={menu ? 'is-open' : ''} aria-label="منوی اصلی"><a href="#journey" onClick={() => setMenu(false)}>مسیر همراهی</a><a href="#features" onClick={() => setMenu(false)}>امکانات</a><a href="#start" onClick={() => setMenu(false)}>شروع کنیم</a></nav><div className="lj-nav-actions"><a href="/login">ورود</a><a href="/register" className="lj-button">ساخت حساب مربی<InterfaceIcon name="arrow" /></a><button className="lj-menu" aria-label={menu ? 'بستن منو' : 'باز کردن منو'} aria-expanded={menu} onClick={() => setMenu(!menu)}><InterfaceIcon name={menu ? 'close' : 'menu'} /></button></div></header>
    <main id="landing-main">
      <section className="lj-hero"><div className="lj-orbit lj-orbit-one" aria-hidden="true" /><div className="lj-orbit lj-orbit-two" aria-hidden="true" /><div className="lj-hero-copy"><span className="lj-eyebrow"><span /> همراه مربی. کنار شاگرد.</span><h1>برنامه از تو.<br /><em>پیشرفت، با هم.</em></h1><p>تمرین، تغذیه و مسیر پیشرفت شاگردهایت را یک‌جا مدیریت کن. وقت کمتری برای کارهای پراکنده؛ تمرکز بیشتر روی مربی‌گری.</p><div className="lj-hero-actions"><a href="/register" className="lj-button">شروع مربی‌گری من<InterfaceIcon name="arrow" /></a><a href="#journey" className="lj-text-link">ببین چطور کار می‌کند <span>↓</span></a></div><div className="lj-hero-tags"><span><InterfaceIcon name="check" />مناسب موبایل</span><span><InterfaceIcon name="check" />پنل اختصاصی شاگرد</span></div></div><div className="lj-hero-art"><div className="lj-art-halo" /><div className="lj-floating lj-floating-one"><InterfaceIcon name="reports" /><span>هر جلسه، یک قدم جلوتر<small>گزارش تمرین کنار برنامه</small></span></div><div className="lj-phone"><Demo /></div><div className="lj-floating lj-floating-two"><span className="lj-floating-check"><InterfaceIcon name="check" /></span><span>همه برنامه‌ها، یک‌جا<small>تمرین · تغذیه · مکمل</small></span></div></div><a href="#journey" className="lj-scroll-hint">مسیر را دنبال کن <span>↓</span></a></section>
      <div className="lj-ribbon" aria-hidden="true"><span>تمرین هوشمند</span><i>✦</i><span>همراهی مستمر</span><i>✦</i><span>پیشرفت قابل مشاهده</span><i>✦</i><span>یک فضای مشترک</span></div>
      <section className="lj-journey" id="journey" ref={journey} aria-label="آشنایی با مسیر تمرین، تغذیه و پیشرفت"><div className="lj-journey-sticky"><div className="lj-journey-copy"><span className="lj-eyebrow">از اولین برنامه تا قدم بعدی</span><div className="lj-chapter-tabs">{chapters.map((c,i) => <a href={`#chapter-${i}`} key={c.label} aria-current={active === i ? 'step' : undefined}><span>{new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2 }).format(i + 1)}</span>{c.label}</a>)}</div><div className="lj-chapter-text">{chapters.map((c,i) => <article key={c.label} className={active === i ? 'is-active' : ''} aria-hidden={active !== i}><span className="lj-feature-icon"><InterfaceIcon name={c.icon} /></span><h2>{c.title}</h2><p>{c.text}</p></article>)}</div><div className="lj-progress" aria-hidden="true"><span /></div><span className="lj-journey-note">با اسکرول، ادامه مسیر را ببین ↓</span></div><div className="lj-scene"><div className="lj-scene-ring" /><div className="lj-scene-phone"><Demo chapter={active} /></div><span className="lj-scene-label">پیش‌نمایش امکانات مربی من</span></div></div>{chapters.map((c,i) => <span className="lj-chapter-anchor" id={`chapter-${i}`} key={i} style={{top:`${i * 30}%`}} />)}</section>
      <section className="lj-features" id="features"><div className="lj-section-title"><span className="lj-eyebrow">کمتر پراکنده، بیشتر متمرکز</span><h2>ابزارهای تو، برای یک مربی‌گری بهتر.</h2><p>از برنامه‌نویسی تا بررسی جلسه؛ تمام مسیر در یک فضای مشترک.</p></div><div className="lj-feature-grid">{features.map(([icon,title,text],i) => <article key={title}><span className="lj-feature-icon"><InterfaceIcon name={icon} /></span><small>{new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2 }).format(i + 1)}</small><h3>{title}</h3><p>{text}</p></article>)}</div></section>
      <section className="lj-start" id="start"><span className="lj-eyebrow">شروعش ساده است</span><h2>شاگرد بعدی‌ات را<br />با یک برنامه بهتر همراه کن.</h2><div className="lj-steps">{['حساب مربی بساز', 'شاگردت را اضافه کن', 'اولین برنامه را بنویس'].map((s,i)=><span key={s}><b>{new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2 }).format(i + 1)}</b>{s}</span>)}</div><a className="lj-button" href="/register">ساخت حساب مربی<InterfaceIcon name="arrow" /></a><a className="lj-offer" href="/register?code=MORABI30">۳۰ روز اعتبار رایگان با کد <bdi>MORABI30</bdi></a></section>
      <section className="lj-faq"><div><span className="lj-eyebrow">قبل از شروع</span><h2>شاید سؤال تو هم باشد.</h2></div><div>{[['شاگرد چطور وارد می‌شود؟','مربی حساب خود را می‌سازد و شاگرد را از داخل پنل اضافه می‌کند. شاگرد با اطلاعات حسابش وارد پنل شخصی می‌شود.'],['فقط برنامه تمرینی می‌توان نوشت؟','علاوه بر تمرین، برنامه غذایی و مکمل و ویتامین هم در بخش‌های اختصاصی قابل تنظیم‌اند.'],['گزارش تمرین چطور ثبت می‌شود؟','شاگرد جلسه را شروع می‌کند، وزن و تکرار واقعی هر ست را وارد می‌کند و در پایان جلسه گزارش آن برای بررسی در دسترس است.']].map(([q,a])=><details key={q}><summary>{q}<InterfaceIcon name="chevronDown" /></summary><p>{a}</p></details>)}</div></section>
    </main><footer className="lj-footer"><a className="lj-brand" href="/"><img src="/training-brand.jpeg" alt="" />مربی من</a><p>یک مسیر مشترک برای تمرین و پیشرفت.</p><a href="/login">ورود به پنل ←</a></footer>
  </div>;
}

