import React, { useEffect, useState } from 'react';
import './LandingJourney.css';
import InterfaceIcon from '../components/InterfaceIcon.jsx';
import ParticleMark from '../components/ParticleMark.jsx';
import LandingLoader from '../components/LandingLoader.jsx';

const steps = [
  { eyebrow: 'مربی برنامه می‌سازد', title: 'برنامه را دقیق و روشن بچین.', text: 'برای هر شاگرد روز تمرین، حرکت، ست، تکرار و استراحت را مشخص کن. پیش از افزودن حرکت، ویدئوی اجرای آن را ببین.' },
  { eyebrow: 'شاگرد تمرین می‌کند', title: 'شاگرد می‌داند امروز چه کند.', text: 'شاگرد برنامه روز را در گوشی باز می‌کند، اجرای حرکت را می‌بیند و وزن و تکرار واقعی هر ست را ثبت می‌کند.' },
  { eyebrow: 'مربی نتیجه را می‌بیند', title: 'جلسه به گزارش تبدیل می‌شود.', text: 'پس از پایان تمرین، مربی ست‌های ثبت‌شده و روند اندازه‌های بدنی را بررسی می‌کند و برای قدم بعدی تصمیم می‌گیرد.' },
];
const features = [
  ['person', 'فضای شخصی شاگرد', 'برنامه‌ها و مشخصات هر شاگرد جدا و منظم در دسترس‌اند.'],
  ['library', 'بانک حرکت و ویدئو', 'حرکت را جست‌وجو و پیش از افزودن، اجرای آن را مشاهده کن.'],
  ['nutrition', 'برنامه غذایی', 'وعده‌های هر روز را در کنار برنامه تمرینی تنظیم کن.'],
  ['capsule', 'مکمل و ویتامین', 'دستور مکمل‌ها در بخش اختصاصی خود ثبت می‌شود.'],
];

function Preview({ type = 0 }) {
  const labels = ['برنامه تمرینی شنبه', 'جلسه تمرین امروز', 'گزارش جلسه شاگرد'];
  return <div className="lj-preview" aria-label={`نمونه نمایشی ${labels[type]}`}>
    <div className="lj-preview-head"><span className="lj-preview-brand"><img src="/training-brand.jpeg" width="32" height="32" alt="" />پایدار</span><span>{type === 1 ? 'پنل شاگرد' : 'پنل مربی'}</span></div>
    <div className="lj-preview-body">
      <div className="lj-preview-title"><small>نمونه نمایشی</small><strong>{labels[type]}</strong></div>
      {type === 0 && <>
        <div className="lj-preview-pills"><span className="is-selected">شنبه</span><span>دوشنبه</span><span>چهارشنبه</span></div>
        <div className="lj-preview-list">{[['پرس سینه', '۳ ست · ۱۲ تکرار'], ['اسکوات', '۴ ست · ۱۰ تکرار'], ['لت سیم‌کش', '۳ ست · ۱۲ تکرار']].map(([name, detail], index) => <div key={name}><span className="lj-preview-index">۰{index + 1}</span><span><b>{name}</b><small>{detail}</small></span><InterfaceIcon name="eye" /></div>)}</div>
        <div className="lj-preview-foot"><InterfaceIcon name="check" />آماده برای شاگرد</div>
      </>}
      {type === 1 && <>
        <div className="lj-session-progress"><span>پرس سینه</span><b>۲ از ۳ ست</b></div><div className="lj-session-track"><span /></div>
        <div className="lj-session-exercise"><span className="lj-preview-index"><InterfaceIcon name="library" /></span><span><b>پرس سینه</b><small>ویدئوی اجرای حرکت در دسترس است</small></span><InterfaceIcon name="eye" /></div>
        <div className="lj-session-fields"><span><small>وزن واقعی</small><b>۴۰ کیلوگرم</b></span><span><small>تکرار واقعی</small><b>۱۲ تکرار</b></span></div>
        <div className="lj-preview-foot"><InterfaceIcon name="check" />ست دوم ثبت شد</div>
      </>}
      {type === 2 && <>
        <div className="lj-report-stats"><span><small>ست‌های ثبت‌شده</small><b>۱۲</b></span><span><small>مدت جلسه</small><b>۴۵ دقیقه</b></span></div>
        <div className="lj-report-chart" role="img" aria-label="نمودار نمونه روند جلسات تمرینی">{[36, 50, 45, 63, 70, 86, 100].map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}</div>
        <div className="lj-report-note"><InterfaceIcon name="reports" />گزارش جلسه کنار روند تغییرات بدن</div>
      </>}
    </div>
  </div>;
}

export default function LandingPage() {
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const previous = document.title;
    document.title = 'پایدار | مدیریت تمرین، تغذیه و پیشرفت شاگردان';
    return () => { document.title = previous; };
  }, []);
  useEffect(() => {
    if (!menu) return undefined;
    const onKeyDown = event => { if (event.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menu]);
  return <div className="lj-page" dir="rtl">
    <LandingLoader />
    <a className="lj-skip" href="#landing-main">رفتن به محتوای اصلی</a>
    <header className="lj-nav">
      <a href="/" className="lj-brand"><img src="/training-brand.jpeg" width="42" height="42" alt="" />پایدار</a>
      <nav className={menu ? 'is-open' : ''} id="lj-main-nav" aria-label="منوی اصلی">
        <a href="#journey" onClick={() => setMenu(false)}>مسیر همراهی</a><a href="#features" onClick={() => setMenu(false)}>امکانات</a><a href="#start" onClick={() => setMenu(false)}>شروع کنیم</a>
        <a className="lj-mobile-register" href="/register?code=MORABI30">ساخت حساب مربی</a>
      </nav>
      <div className="lj-nav-actions"><a href="/login">ورود</a><a href="/register?code=MORABI30" className="lj-button">ساخت حساب مربی<InterfaceIcon name="arrow" /></a><button type="button" className="lj-menu" aria-label={menu ? 'بستن منو' : 'باز کردن منو'} aria-controls="lj-main-nav" aria-expanded={menu} onClick={() => setMenu(value => !value)}><InterfaceIcon name={menu ? 'close' : 'menu'} /></button></div>
    </header>
    <main id="landing-main">
      <section className="lj-hero">
        <div className="lj-hero-copy"><span className="lj-eyebrow">برای مربی‌هایی که با شاگردشان پیش می‌روند</span><h1>برنامه‌ریزی تمرین.<br /><em>پیگیری پیشرفت.</em></h1><p>پایدار یک فضای مشترک برای مربی و شاگرد است: برنامه تمرین، تغذیه و مکمل را بساز؛ شاگرد جلسه‌اش را ثبت کند و تو نتیجه را ببین.</p>
          <div className="lj-hero-actions"><a href="/register?code=MORABI30" className="lj-button">ساخت حساب مربی<InterfaceIcon name="arrow" /></a><a href="#journey" className="lj-text-link">نحوه کار را ببین <span aria-hidden="true">↓</span></a></div><p className="lj-hero-offer">۳۰ روز اعتبار رایگان با کد <bdi>MORABI30</bdi></p>
        </div>
        <div className="lj-hero-art"><div className="lj-art-halo" aria-hidden="true" /><div className="lj-phone"><Preview /></div><span className="lj-hero-art-caption">نمونه‌ای از برنامه‌ریزی مربی در پایدار</span></div>
      </section>
      <section className="lj-journey" id="journey" aria-labelledby="journey-title"><ParticleMark />
        <div className="lj-journey-intro"><span className="lj-eyebrow">یک مسیر، سه کار روشن</span><h2 id="journey-title">از برنامه تا نتیجه، کنار هم.</h2><p>هر مرحله کار مشخصی را برای مربی یا شاگرد ساده‌تر می‌کند.</p></div>
        {steps.map((step, index) => <article className="lj-journey-step" key={step.title}>
          <div className="lj-journey-copy"><span className="lj-step-number">۰{index + 1} / ۰۳</span><span className="lj-step-label">{step.eyebrow}</span><h3>{step.title}</h3><p>{step.text}</p></div>
          <div className="lj-scene"><div className="lj-scene-phone"><Preview type={index} /></div></div>
        </article>)}
      </section>
      <section className="lj-features" id="features" aria-labelledby="features-title"><div className="lj-section-title"><span className="lj-eyebrow">ابزارهای کنار برنامه</span><h2 id="features-title">هر چیزی سر جای خودش.</h2><p>امکانات هر شاگرد در پنل شخصی او جمع می‌شوند تا برنامه گم نشود.</p></div><div className="lj-feature-grid">{features.map(([icon, title, text]) => <article key={title}><span className="lj-feature-icon"><InterfaceIcon name={icon} /></span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
      <section className="lj-start" id="start" aria-labelledby="start-title"><span className="lj-eyebrow">شروع کار</span><h2 id="start-title">اولین برنامه شاگردت را بساز.</h2><div className="lj-steps">{['حساب مربی بساز', 'شاگردت را اضافه کن', 'برنامه را تنظیم کن'].map((step, index) => <span key={step}><b>۰{index + 1}</b>{step}</span>)}</div><a className="lj-button" href="/register?code=MORABI30">ساخت حساب مربی<InterfaceIcon name="arrow" /></a><p className="lj-start-offer">کد <bdi>MORABI30</bdi> هنگام ثبت‌نام اعمال می‌شود و ۳۰ روز اعتبار رایگان می‌دهد.</p></section>
      <section className="lj-faq" aria-labelledby="faq-title"><div className="lj-section-title"><span className="lj-eyebrow">پرسش‌های رایج</span><h2 id="faq-title">قبل از شروع بدان.</h2></div><div className="lj-faq-list">{[
        ['شاگرد چطور وارد می‌شود؟', 'مربی شاگرد را از داخل پنل اضافه می‌کند. شاگرد با اطلاعات حساب خودش وارد پنل شخصی می‌شود.'],
        ['فقط برنامه تمرینی می‌توان نوشت؟', 'در کنار تمرین، برنامه غذایی و مکمل و ویتامین هم بخش اختصاصی دارند.'],
        ['گزارش تمرین چطور ثبت می‌شود؟', 'شاگرد جلسه را شروع می‌کند، وزن و تکرار واقعی هر ست را وارد می‌کند و در پایان، گزارش جلسه برای مربی در دسترس است.'],
        ['اعتبار رایگان چگونه فعال می‌شود؟', 'از دکمه ساخت حساب مربی در همین صفحه وارد ثبت‌نام شوید. کد MORABI30 از قبل در فرم قرار می‌گیرد و ۳۰ روز اعتبار رایگان فعال می‌کند.'],
      ].map(([question, answer]) => <details key={question}><summary>{question}<InterfaceIcon name="chevronDown" /></summary><p>{answer}</p></details>)}</div></section>
    </main>
    <footer className="lj-footer">
      <div className="lj-footer-main">
        <div className="lj-footer-about">
          <a className="lj-brand" href="/"><img src="/training-brand.jpeg" width="42" height="42" alt="" />پایدار</a>
          <p>برنامه‌ریزی و پیگیری تمرین، در یک فضای مشترک.</p>
        </div>
        <div className="lj-footer-support" aria-label="راه‌های ارتباط با پشتیبانی">
          <strong>با پشتیبانی در ارتباط باش</strong>
          <div className="lj-support-links">
            <a href="https://t.me/paydarsys_ir" target="_blank" rel="noopener noreferrer"><span className="lj-support-icon"><InterfaceIcon name="telegram" /></span><span><small>تلگرام</small><bdi>@paydarsys_ir</bdi></span></a>
            <a href="tel:+989331699608"><span className="lj-support-icon"><InterfaceIcon name="phone" /></span><span><small>تماس تلفنی</small><bdi>09331699608</bdi></span></a>
          </div>
        </div>
      </div>
      <div className="lj-footer-bottom"><span>پایدار، همراه مسیر تمرین تو.</span><a href="/login">ورود به پنل <InterfaceIcon name="arrow" /></a></div>
    </footer>
  </div>;
}
