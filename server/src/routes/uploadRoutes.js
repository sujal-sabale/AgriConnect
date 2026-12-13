import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype.startsWith('image/') ||
      file.mimetype === 'application/pdf';
    if (!ok) {
      return cb(new Error('Only image or PDF uploads are allowed.'));
    }
    return cb(null, true);
  },
});

async function uploadToCloudinary(file) {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'agriconnect';
  const sigStr = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(sigStr).digest('hex');

  const form = new FormData();
  const blob = new Blob([file.buffer], { type: file.mimetype });
  form.append('file', blob, file.originalname || 'upload');
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`,
    { method: 'POST', body: form }
  );
  if (!res.ok) {
    throw new Error(`Cloudinary upload failed (${res.status})`);
  }
  const json = await res.json();
  return json.secure_url || json.url;
}

router.post('/', requireAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file attached.' });
    }

    let cloudinaryUrl = null;
    try {
      cloudinaryUrl = await uploadToCloudinary(req.file);
    } catch (cloudErr) {
      console.warn('Cloudinary upload fallback to local disk:', cloudErr?.message || cloudErr);
    }
    if (cloudinaryUrl) {
      return res.status(201).json({ url: cloudinaryUrl, provider: 'cloudinary' });
    }

    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const safeName = (req.file.originalname || 'file')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .slice(-60);
    const filename = `${Date.now()}-${safeName}`;
    await fs.writeFile(path.join(UPLOADS_DIR, filename), req.file.buffer);

    const origin = `${req.protocol}://${req.get('host')}`;
    return res.status(201).json({
      url: `${origin}/uploads/${filename}`,
      provider: 'local-server',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'File upload failed.' });
  }
});

export default router;
