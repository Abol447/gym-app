import React from 'react';
import './LandingPage.css';

const features = [
  ['برنامه‌ای به اندازه هر شاگرد', 'حرکت، ست، تکرار و روزهای تمرین را مشخص کنید. برای دوره‌های متنوع، هفته‌های مختلف را جداگانه تنظیم کنید.'],
  ['حرکت‌ها، همیشه در دسترس', 'بانک مشترک باشگاه را بسازید و حرکت‌ها را همراه توضیحات و ویدئو به برنامه اضافه کنید.'],
  ['مسیر پیشرفت، ثبت‌شده', 'اندازه‌های بدنی را همراه هر برنامه ثبت کنید تا اطلاعات دوره‌های قبلی برای بررسی پیشرفت در دسترس باشد.'],
];

export default function LandingPage() {
  return <div className="public-home" dir="rtl">
    <header className="public-nav"><a className="public-logo" href="/"><span>G</span>باشگاه من</a><nav aria-label="ناوبری اصلی"><a href="#features">امکانات</a><a href="#panels">پنل‌ها</a><a href="#start">شروع همکاری</a></nav><div><a href="/login">ورود</a><a className="public-button" href="/register">ثبت‌نام باشگاه ←</a></div></header>
    <main>
      <section className="public-hero">
        <div className="public-hero-copy"><p className="public-eyebrow">برای باشگاهی که با هم می‌سازید</p><h1>تمرین را بسازید.<br /><span>پیشرفت را همراهی کنید.</span></h1><p className="public-lead">یک فضای مشترک برای مدیر باشگاه، مربی و شاگرد. از نوشتن برنامه تمرینی تا نگهداری اطلاعات هر دوره، همه‌چیز منظم و در دسترس.</p><div className="public-hero-actions"><a className="public-button" href="/register">باشگاه خود را بسازید ←</a><a href="#features">آشنایی با امکانات ↓</a></div><p className="public-note">در مرحله دسترسی اولیه، همراه باشگاه‌های آشنا شروع می‌کنیم.</p></div>
        <div className="public-preview" aria-label="پیش‌نمایش نمونه برنامه تمرینی"><div className="preview-top"><span>پیش‌نمایش پنل مربی</span><span className="preview-mark">G</span></div><div className="preview-title"><small>برنامه تمرینی نمونه</small><h2>یک شروع قوی، یک مسیر مشخص</h2></div><div className="preview-days"><span>شنبه</span><span>دوشنبه</span><span>چهارشنبه</span></div><div className="preview-table"><div><span>حرکت</span><span>ست × تکرار</span></div><div><b>پرس سینه</b><span>۳ × ۱۲</span></div><div><b>اسکوات</b><span>۴ × ۱۰</span></div><div><b>لت سیم‌کش</b><span>۳ × ۱۲</span></div></div><div className="preview-bottom"><span>اطلاعات هر دوره کنار برنامه</span><b>هفته اول</b></div></div>
      </section>
      <section className="public-features" id="features"><div className="public-section-heading"><p className="public-eyebrow">ابزارهای روزمره باشگاه</p><h2>وقت بیشتر برای مربی‌گری.</h2><p>برنامه‌ها و اطلاعات شاگردها را در یک مسیر مشخص مدیریت کنید.</p></div><div className="public-feature-grid">{features.map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}</div></section>
      <section className="public-panels" id="panels"><div><p className="public-eyebrow">سه نقش، یک باشگاه</p><h2>هر کس، فضای خودش.</h2><p>مدیر اعضا را سامان می‌دهد، مربی برنامه را آماده می‌کند و شاگرد تمرین‌ها را می‌بیند.</p><a href="/register">شروع با حساب مدیر باشگاه ←</a></div><div className="public-role-list"><article><h3>مدیر باشگاه</h3><p>مدیریت اعضا و مربی‌ها، تخصیص شاگرد، مشاهده برنامه‌ها و مدیریت بانک حرکات.</p></article><article><h3>مربی</h3><p>نوشتن و ویرایش برنامه، انتخاب روز و هفته، ثبت اندازه‌ها و پیوست ویدئوی حرکات.</p></article><article><h3>شاگرد</h3><p>دسترسی به برنامه شخصی، انتخاب هفته و مشاهده جزئیات و ویدئوی هر حرکت.</p></article></div></section>
      <section className="public-start" id="start"><div><p className="public-eyebrow">از باشگاه خودتان شروع کنید</p><h2>اولین برنامه را همین‌جا بنویسید.</h2><p>حساب مدیر بسازید، مربی و شاگرد را اضافه کنید و برنامه تمرینی را آماده کنید.</p></div><a className="public-button" href="/register">ثبت‌نام باشگاه ←</a></section>
      <section className="public-faq"><h2>پیش از شروع</h2><details><summary>ثبت‌نام برای چه کسی است؟</summary><p>مدیر باشگاه ثبت‌نام می‌کند و یک فضای مستقل برای باشگاه می‌سازد. حساب مربی‌ها و شاگردها از داخل پنل مدیریت اضافه می‌شود.</p></details><details><summary>آیا می‌توان برنامه هفتگی نوشت؟</summary><p>بله. روزهای هر حرکت را انتخاب می‌کنید و در صورت نیاز، برنامه را برای هفته‌های مختلف دوره تنظیم می‌کنید.</p></details><details><summary>چطور شاگرد ویدئوی حرکت را می‌بیند؟</summary><p>مربی ویدئو را به حرکت پیوست می‌کند. شاگرد از داخل برنامه با انتخاب مشاهده ویدئو به آن دسترسی دارد.</p></details></section>
    </main><footer className="public-footer"><a className="public-logo" href="/"><span>G</span>باشگاه من</a><p>فضای مشترک مدیریت باشگاه و برنامه تمرینی</p><a href="/login">ورود به پنل ←</a></footer>
  </div>;
}
