import React, { useEffect, useRef } from 'react';
import './LandingPage.css';
import InterfaceIcon from '../components/InterfaceIcon.jsx';

const features = [
  ['برنامه‌ای به اندازه هر شاگرد', 'حرکت، ست، تکرار و روزهای تمرین را مشخص کنید. برای دوره‌های متنوع، هفته‌های مختلف را جداگانه تنظیم کنید.'],
  ['حرکت‌ها، همیشه در دسترس', 'از بانک مشترک همه مربی‌ها استفاده کنید و حرکت‌ها را همراه توضیحات و ویدئو به برنامه اضافه کنید.'],
  ['مسیر پیشرفت، ثبت‌شده', 'اندازه‌های بدنی را همراه هر برنامه ثبت کنید تا اطلاعات دوره‌های قبلی برای بررسی پیشرفت در دسترس باشد.'],
];

export default function LandingPage() {
  const page = useRef(null);
  useEffect(() => {
    const root = page.current;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const preview = root.querySelector('.public-preview');
    let frame = 0;
    function update() {
      frame = 0;
      const hero = root.querySelector('.public-hero').getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, -hero.top / Math.max(hero.height, 1)));
      const distance = window.innerWidth < 700 ? 18 : 60;
      preview.style.transform = preference.matches ? 'none' :
        `translateY(${progress * distance}px) rotate(${progress * -3}deg)`;
      root.style.setProperty('--landing-scroll', preference.matches ? '0px' : `${progress * 90}px`);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    preference.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      preference.removeEventListener('change', schedule);
      preview.style.removeProperty('transform');
      root.style.removeProperty('--landing-scroll');
    };
  }, []);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches || !('IntersectionObserver' in window)) return;
    const sections = page.current.querySelectorAll('main > section, .public-feature-grid article, .public-role-list article, .public-faq details, .public-trial-banner');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('public-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    sections.forEach(section => { section.classList.add('public-reveal'); observer.observe(section); });
    function revealAll() {
      if (preference.matches) {
        sections.forEach(section => section.classList.add('public-revealed'));
        observer.disconnect();
      }
    }
    preference.addEventListener('change', revealAll);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', revealAll);
      sections.forEach(section => section.classList.remove('public-reveal', 'public-revealed'));
    };
  }, []);
  return <div className="public-home" dir="rtl" ref={page}>
    <header className="public-nav"><a className="public-logo" href="/"><img className="gym-logo" src="/training-brand.jpeg" alt="" />مربی من</a><nav aria-label="ناوبری اصلی"><a href="#features">امکانات</a><a href="#panels">پنل‌ها</a><a href="#start">شروع همکاری</a></nav><div><a href="/login">ورود</a><a className="public-button" href="/register">ثبت‌نام مربی ←</a></div></header>
    <main>
      <section className="public-hero">
        <div className="public-hero-copy"><p className="public-eyebrow">برای مربی‌هایی که همراه شاگردند</p><h1>تمرین را بسازید.<br /><span>پیشرفت را همراهی کنید.</span></h1><p className="public-lead">یک فضای مشترک برای مربی و شاگرد. از نوشتن برنامه تمرینی تا نگهداری اطلاعات هر دوره، همه‌چیز منظم و در دسترس.</p><div className="public-hero-actions"><a className="public-button" href="/register">پنل مربی خود را بسازید ←</a><a href="#features">آشنایی با امکانات ↓</a></div></div>
        <div className="public-preview" aria-label="پیش‌نمایش نمونه برنامه تمرینی"><div className="preview-top"><span>پیش‌نمایش پنل مربی</span><span className="preview-mark"><InterfaceIcon name="library" /></span></div><div className="preview-title"><small>برنامه تمرینی نمونه</small><h2>یک شروع قوی، یک مسیر مشخص</h2></div><div className="preview-days"><span>شنبه</span><span>دوشنبه</span><span>چهارشنبه</span></div><div className="preview-table"><div><span>حرکت</span><span>ست × تکرار</span></div><div><b>پرس سینه</b><span>۳ × ۱۲</span></div><div><b>اسکوات</b><span>۴ × ۱۰</span></div><div><b>لت سیم‌کش</b><span>۳ × ۱۲</span></div></div><div className="preview-bottom"><span>اطلاعات هر دوره کنار برنامه</span><b>هفته اول</b></div></div>
      </section>
      <section className="public-features" id="features"><div className="public-section-heading"><p className="public-eyebrow">ابزارهای روزمره مربی</p><h2>وقت بیشتر برای مربی‌گری.</h2><p>برنامه‌ها و اطلاعات شاگردها را در یک مسیر مشخص مدیریت کنید.</p></div><div className="public-feature-grid">{features.map(([title, text], index) => <article key={title}><span className="public-feature-icon"><InterfaceIcon name={["program", "library", "reports"][index]} /></span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
      <section className="public-panels" id="panels"><div><p className="public-eyebrow">مربی و شاگرد، در ارتباط</p><h2>هر کس، فضای خودش.</h2><p>مربی شاگردها را مدیریت و برنامه را آماده می‌کند. شاگرد تمرین‌ها و روند تغییرات بدنش را می‌بیند.</p><a href="/register">ساخت حساب مربی ←</a></div><div className="public-role-list"><article><h3>مربی</h3><p>نوشتن و ویرایش برنامه، انتخاب روز و هفته، ثبت اندازه‌ها و پیوست ویدئوی حرکات.</p></article><article><h3>شاگرد</h3><p>دسترسی به برنامه شخصی، انتخاب هفته و مشاهده جزئیات و ویدئوی هر حرکت.</p></article></div></section>
      <a className="public-trial-banner" href="/register?code=MORABI30">
        <strong>۳۰ روز اعتبار رایگان برای مربیان</strong>
        <bdi>MORABI30</bdi>
        <span>ثبت‌نام با کد ←</span>
      </a>
      <section className="public-start" id="start"><div><p className="public-eyebrow">از اولین شاگرد شروع کنید</p><h2>اولین برنامه را همین‌جا بنویسید.</h2><p>حساب مربی بسازید، شاگرد اضافه کنید و برنامه تمرینی را آماده کنید.</p></div><a className="public-button" href="/register">ثبت‌نام مربی ←</a></section>
      <section className="public-faq"><h2>سؤالات متداول</h2><details><summary>ثبت‌نام برای چه کسی است؟</summary><p>مربی ثبت‌نام می‌کند و پنل اختصاصی می‌گیرد. شاگردها از داخل پنل مربی اضافه می‌شوند.</p></details><details><summary>آیا می‌توان برنامه هفتگی نوشت؟</summary><p>بله. روزهای هر حرکت را انتخاب می‌کنید و در صورت نیاز، برنامه را برای هفته‌های مختلف دوره تنظیم می‌کنید.</p></details><details><summary>چطور شاگرد ویدئوی حرکت را می‌بیند؟</summary><p>مربی ویدئو را به حرکت پیوست می‌کند. شاگرد از داخل برنامه با انتخاب مشاهده ویدئو به آن دسترسی دارد.</p></details></section>
    </main><footer className="public-footer"><a className="public-logo" href="/"><img className="gym-logo" src="/training-brand.jpeg" alt="" />مربی من</a><p>مدیریت شاگردان و برنامه‌نویسی تمرین</p><a href="/login">ورود به پنل ←</a></footer>
  </div>;
}

