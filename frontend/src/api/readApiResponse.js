export async function readApiResponse(response) {
  const body = await response.text();
  let data;
  try { data = JSON.parse(body); }
  catch {
    const messages = {
      413: 'هاست حجم فایل را نپذیرفت. محدودیت آپلود وب‌سرور را بررسی کنید. سقف آپلود مربی ۱۰ مگابایت است.',
      403: 'درخواست توسط سرور رد شد. تنظیمات دسترسی و فایروال هاست را بررسی کنید.',
      502: 'وب‌سرور به برنامه Node.js متصل نشد.',
      504: 'زمان پاسخ سرور تمام شد. محدودیت زمان آپلود هاست را بررسی کنید.',
    };
    const error = new Error(messages[response.status] || `سرور به‌جای JSON پاسخ نامعتبر برگرداند (HTTP ${response.status}). آدرس API و تنظیمات مسیریابی هاست را بررسی کنید.`);
    error.status = response.status;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(data?.message || `درخواست ناموفق بود (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}
