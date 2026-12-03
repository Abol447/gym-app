export const measurementFields = [
  ['weight', 'وزن (کیلوگرم)'],
  ['height', 'قد (سانتی‌متر)'],
  ['armSize', 'دور بازو (سانتی‌متر)'],
  ['chestSize', 'دور سینه (سانتی‌متر)'],
  ['waistSize', 'دور کمر (سانتی‌متر)'],
  ['hipSize', 'دور باسن (سانتی‌متر)'],
  ['thighSize', 'دور ران (سانتی‌متر)'],
  ['calfSize', 'دور ساق (سانتی‌متر)'],
];

export const emptyMeasurements = () => Object.fromEntries(measurementFields.map(([field]) => [field, '']));
