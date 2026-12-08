import { config } from '../config.js';

export async function sendSms(recipient, text) {
  const { apiKey, lineNumber } = config.sms;
  if (!apiKey) throw Object.assign(new Error('کلید سرویس پیامک تنظیم نشده است.'), { status: 503 });
  const response = await fetch('https://api.iranpayamak.com/ws/v1/sms/simple', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Api-Key': apiKey },
    body: JSON.stringify({
      text,
      recipients: [recipient],
      line_number: lineNumber,
      number_format: 'english',
    }),
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!response) throw Object.assign(new Error('ارتباط با سرویس پیامک برقرار نشد.'), { status: 502 });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== 'success') {
    throw Object.assign(new Error('ارسال پیامک ناموفق بود.'), { status: 502 });
  }
}
