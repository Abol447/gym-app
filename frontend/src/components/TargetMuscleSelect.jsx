import React from 'react';

export default function TargetMuscleSelect({ exercises, value, onChange }) {
  const muscles = [...new Set(exercises.flatMap(exercise => exercise.targetMuscles || []))]
    .sort((a, b) => a.localeCompare(b, 'fa'));
  return <select className="target-muscle-select" aria-label="عضلات هدف" value={value} onChange={event => onChange(event.target.value)}>
      <option value="">عضلات هدف · همه</option>
      {muscles.map(muscle => <option key={muscle} value={muscle}>{muscle}</option>)}
    </select>;
}
