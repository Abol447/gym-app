import React from 'react';
import InterfaceIcon from './InterfaceIcon.jsx';

export default function AuthBrandPanel({ title, accent, description }) {
  return <section className="brand-panel login-brand-panel"><a className="brand-mark" href="/" aria-label="صفحه اصلی"><img className="gym-logo" src="/training-brand.jpeg" alt="" /></a><div className="brand-copy"><span className="eyebrow">پنل مربی و شاگرد</span><h1>{title}<br /><span>{accent}</span></h1><p>{description}</p></div><div className="login-brand-preview"><span className="login-preview-icon"><InterfaceIcon name="library" /></span><div><small>نمونه برنامه تمرینی</small><strong>پرس سینه</strong></div><span className="login-preview-sets">۳ ست · ۱۲ تکرار</span></div></section>;
}
