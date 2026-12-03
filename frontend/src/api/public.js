const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
export async function getOverview() {
  const response = await fetch(`${API_URL}/public/overview`);
  if (!response.ok) throw new Error('اطلاعات صفحه دریافت نشد.');
  return response.json();
}
