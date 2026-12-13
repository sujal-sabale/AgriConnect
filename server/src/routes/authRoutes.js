import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const {
      type = 'farmer',
      name,
      email,
      password,
      location,
      phone,
      shopName,
      shopAddress,
      shopCategory,
      gstNumber,
    } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({
        error: 'Name, valid email, and password (min 6 characters) are required.',
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const cleanType = type === 'shopkeeper' ? 'shopkeeper' : 'farmer';
    const cleanShopName = cleanType === 'shopkeeper' ? (shopName?.trim() || '') : '';
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      passwordHash,
      type: cleanType,
      location: location?.trim() || 'Pune, Maharashtra',
      phone: phone?.trim() || '',
      shopName: cleanShopName,
      shopAddress: cleanType === 'shopkeeper' ? shopAddress?.trim() || '' : '',
      shopCategory: cleanType === 'shopkeeper' ? shopCategory?.trim() || '' : '',
      gstNumber: cleanType === 'shopkeeper' ? gstNumber?.trim().toUpperCase() || '' : '',
      ...(cleanType === 'shopkeeper' && shopCategory?.trim()
        ? { expertise: [shopCategory.trim()] }
        : {}),
    });

    const token = signToken(user);
    return res.status(201).json({ user: user.toSafeJSON(), token });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password, type } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (type && user.type !== type) {
      return res.status(403).json({
        error: `This account is registered as a ${user.type}. Switch to the ${user.type} login tab.`,
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({ user: user.toSafeJSON(), token });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed.' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const allowed = [
      'name',
      'location',
      'phone',
      'shopName',
      'shopAddress',
      'shopCategory',
      'gstNumber',
      'title',
      'experience',
      'techniques',
      'achievements',
      'certifications',
      'bio',
      'expertise',
      'savedSchemes',
      'wishlist',
      'marketFavorites',
      'marketPriceAlerts',
      'aiChats',
    ];
    allowed.forEach((field) => {
      if (req.body?.[field] !== undefined) {
        if (field === 'aiChats' && Array.isArray(req.body.aiChats)) {
          req.user.aiChats = req.body.aiChats.slice(0, 20).map((c) => ({
            ...c,
            messages: Array.isArray(c.messages) ? c.messages.slice(-40) : [],
          }));
        } else {
          req.user[field] = req.body[field];
        }
      }
    });
    await req.user.save();
    return res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Profile update failed.' });
  }
});

router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        error: 'Current password and new password (min 6 characters) are required.',
      });
    }
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await user.save();
    return res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update password.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const cleanEmail = req.body?.email?.trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    const exists = await User.exists({ email: cleanEmail });
    return res.json({
      ok: true,
      message: exists
        ? 'Account found. Password reset links require SMTP email transport configuration on the server.'
        : 'If an account matches this email, reset instructions will be sent once email transport is configured.',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Reset request failed.' });
  }
});

export default router;
