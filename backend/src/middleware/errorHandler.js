export function notFound(req, res) {
  res.status(404).json({ message: 'مسیر موردنظر پیدا نشد.' });
}

export function errorHandler(error, req, res, next) {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'حجم فایل ویدئو باید حداکثر ۵۰ مگابایت باشد.' });
  }
  console.error(error);
  res.status(500).json({ message: 'خطایی در سرور رخ داد.' });
}
