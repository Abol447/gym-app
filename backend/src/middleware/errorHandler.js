import multer from 'multer';

export function notFound(req, res) {
  res.status(404).json({ message: 'مسیر موردنظر پیدا نشد.' });
}

export function errorHandler(error, req, res, next) {
  if (error.type === 'entity.too.large' || error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: `حجم فایل ویدئو باید حداکثر ${req.auth?.role === 'coach' ? '۱۰' : '۵۰'} مگابایت باشد.` });
  }
  if (error instanceof multer.MulterError) return res.status(400).json({ message: 'فقط یک فایل ویدئو با نام فیلد video ارسال کنید.' });
  if (error.status === 400) return res.status(400).json({ message: error.message });
  console.error(error);
  res.status(500).json({ message: 'خطایی در سرور رخ داد.' });
}
