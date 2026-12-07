const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = require('../prisma/client');

const normalizeEmail = (email) => (email || '').trim().toLowerCase();

const hashResetToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const generateToken = (id) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '30d',
  });
};

const isValidPasswordLength = (pwd) =>
  typeof pwd === 'string' && pwd.length >= 6 && pwd.length <= 128;

// @desc    Register a new user
// @route   POST /api/auth/signup
// @access  Public
const signup = async (req, res) => {
  const { name, email, contact, password } = req.body;
  const normalizedEmail = normalizeEmail(email);

  if (!name?.trim() || !normalizedEmail || !password) {
    return res.status(400).json({ message: 'Please provide name, email, and password' });
  }

  if (!isValidPasswordLength(password)) {
    return res.status(400).json({ message: 'Password must be between 6 and 128 characters long' });
  }

  try {
    const userExists = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        contact: contact ? String(contact).trim() : null,
        password: hashedPassword,
      },
    });

    res.status(201).json({
      id: user.id,
      name: user.name,
      email: user.email,
      contact: user.contact,
      role: user.role,
      token: generateToken(user.id),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create account' });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail || typeof password !== 'string' || !password || password.length > 128) {
    return res.status(400).json({ message: 'Please provide email and password' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (user && (await bcrypt.compare(password, user.password))) {
      res.json({
        id: user.id,
        name: user.name,
        email: user.email,
        contact: user.contact,
        role: user.role,
        token: generateToken(user.id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Authentication failed' });
  }
};

// @desc    Request password reset code
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);

  if (!normalizedEmail) {
    return res.status(400).json({ message: 'Email is required' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.json({
        message: 'If an account exists for that email, a reset code has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(8).toString('hex').toUpperCase();
    const hashedToken = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: hashedToken,
        passwordResetExpires: expiresAt,
      },
    });

    const isProd =
      process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
    const canReturnDemoToken = !isProd && user.role !== 'admin';

    res.json({
      message: 'Reset code generated. It expires in 15 minutes.',
      ...(canReturnDemoToken ? { resetToken: rawToken } : {}),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate password reset code' });
  }
};

// @desc    Reset password using reset token
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res) => {
  const { email, token, newPassword } = req.body;
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail || !token || !newPassword) {
    return res.status(400).json({ message: 'Email, reset code, and new password are required' });
  }

  if (!isValidPasswordLength(newPassword)) {
    return res.status(400).json({ message: 'New password must be between 6 and 128 characters long' });
  }

  try {
    const hashedToken = hashResetToken(String(token).trim().toUpperCase());
    const user = await prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        passwordResetToken: hashedToken,
        passwordResetExpires: { gt: new Date() },
      },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetExpires: null,
      },
    });

    res.json({ message: 'Password has been reset successfully. You can now sign in.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reset password' });
  }
};

// @desc    Get current user's profile and summary stats
// @route   GET /api/auth/me
// @access  Private
const getMyProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const [user, vehiclesCount, histories, upcomingBookingsCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          contact: true,
          role: true,
          createdAt: true,
        },
      }),
      prisma.vehicle.count({ where: { ownerId: userId } }),
      prisma.reservationHistory.findMany({
        where: { userId },
        select: { fee: true, paymentStatus: true },
      }),
      prisma.booking.count({
        where: {
          userId,
          status: { in: ['ACTIVE', 'SCHEDULED'] },
        },
      }),
    ]);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const totalSpent = histories
      .filter((h) => h.paymentStatus === 'Paid')
      .reduce((sum, h) => sum + (h.fee || 0), 0);
    const unpaidCount = histories.filter((h) => h.paymentStatus !== 'Paid').length;

    res.json({
      ...user,
      stats: {
        totalTrips: histories.length,
        totalSpent,
        vehicleCount: vehiclesCount,
        upcomingBookingsCount,
        unpaidCount,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
};

// @desc    Update current user's profile or password
// @route   PUT /api/auth/me
// @access  Private
const updateMyProfile = async (req, res) => {
  const userId = req.user.id;
  const { name, contact, currentPassword, newPassword } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const updateData = {};
    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: 'Name cannot be empty' });
      }
      updateData.name = name.trim();
    }
    if (contact !== undefined) {
      updateData.contact = contact ? contact.trim() : null;
    }

    if (newPassword !== undefined && newPassword !== '') {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password' });
      }
      const matches = await bcrypt.compare(currentPassword, user.password);
      if (!matches) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }
      if (!isValidPasswordLength(newPassword)) {
        return res.status(400).json({ message: 'New password must be between 6 and 128 characters long' });
      }
      const salt = await bcrypt.genSalt(10);
      updateData.password = await bcrypt.hash(newPassword, salt);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        contact: true,
        role: true,
        createdAt: true,
      },
    });

    res.json({
      ...updated,
      message: newPassword ? 'Profile and password updated.' : 'Profile updated.',
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile' });
  }
};

module.exports = {
  signup,
  login,
  forgotPassword,
  resetPassword,
  getMyProfile,
  updateMyProfile,
  normalizeEmail,
};
