import React, { useState } from 'react';
import { weekdays } from '../utils/weekdays.js';

export default function NutritionMeals({ meals }) {
  const [day, setDay] = useState(meals.find(meal => meal.day)?.day || 'sat');
  const daily = meals.some(meal => meal.day);
  const visibleMeals = meals.filter(meal => !meal.day || meal.day === day);
  return <>
    {daily && <div className="program-day-tabs" role="group" aria-label="روز برنامه غذایی">
      {weekdays.map(([value, label]) => <button type="button" key={value} aria-pressed={day === value} onClick={() => setDay(value)}>{label}</button>)}
    </div>}
    {!visibleMeals.length && <p>برای این روز وعده‌ای ثبت نشده است.</p>}
    {visibleMeals.map((meal, index) => <article key={index} className="nutrition-meal">
      <h4>{meal.title}</h4><p>{meal.instructions}</p>
    </article>)}
  </>;
}
