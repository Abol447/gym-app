import React from 'react';

export default function TargetMuscleSelect({ exercises, value, onChange }) {
  const muscles = [...new Set(exercises.flatMap(exercise => exercise.targetMuscles || []))]
    .sort((a, b) => a.localeCompare(b, 'fa'));
  return <label>عضلات هدف
    <select value={value} onChange={event => onChange(event.target.value)}>
      <option value="">همه عضلات</option>
      {muscles.map(muscle => <option key={muscle} value={muscle}>{muscle}</option>)}
    </select>
  </label>;
}
