import React from 'react';
export default function MemberStats({stats}){const items=[['کل اعضا',stats.total||0],['اعضای فعال',stats.active||0],['غیرفعال',stats.inactive||0],['جدید این ماه',stats.newThisMonth||0]];return <section className="member-stats">{items.map(([label,value])=><article key={label}><span>{label}</span><b>{value}</b></article>)}</section>;}

