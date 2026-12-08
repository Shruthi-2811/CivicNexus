
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import {
  getEffectiveVerificationStatus,
  isRoleVerificationRequired,
} from '../middleware/authMiddleware.js';

// REGISTER USER
export async function registerUser(req, res) {
  try {
    const db = req.app.locals.db;

    const {
      name,
      fullName,
      email,
      phone,
      password,
      role,
      village,
      panchayat,
      district,
      state,
      designation,
      organisationName,
      organisationType
    } = req.body;

    const userName = (typeof name === 'string' && name.trim()
      ? name
      : typeof fullName === 'string' ? fullName : '').trim();
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    const allowedRoles = [
      'citizen',
      'panchayat_official',
      'ngo'
    ];

    if (!userName || !normalizedEmail || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required.'
      });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.'
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: 'Please select a valid user role.'
      });
    }

    const hasRequiredText = (value, minimumLength = 1) =>
      typeof value === 'string' && value.trim().length >= minimumLength;
    if (['panchayat_official', 'ngo'].includes(role)
      && ![village, panchayat, district, state].every((value) => hasRequiredText(value, 2))) {
      return res.status(400).json({
        message: 'Village, Panchayat, district and state are required for verification accounts.'
      });
    }

    if (role === 'panchayat_official' && !hasRequiredText(designation)) {
      return res.status(400).json({
        message: 'Official designation is required.'
      });
    }

    if (role === 'ngo'
      && (!hasRequiredText(organisationName) || !hasRequiredText(organisationType))) {
      return res.status(400).json({
        message: 'Organisation name and type are required.'
      });
    }

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.'
      });
    }

    const users = db.collection('users');

    const existingUser = await users.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const verificationStatus =
      role === 'citizen' || !isRoleVerificationRequired()
        ? 'verified'
        : 'pending';

    const newUser = {
      name: userName,
      email: normalizedEmail,
      phone: typeof phone === 'string' ? phone.trim() : '',
      password: hashedPassword,
      role,
      village: typeof village === 'string' ? village.trim() : '',
      panchayat: typeof panchayat === 'string' ? panchayat.trim() : '',
      district: typeof district === 'string' ? district.trim() : '',
      state: typeof state === 'string' ? state.trim() : '',
      designation: typeof designation === 'string' ? designation.trim() : '',
      organisationName: typeof organisationName === 'string' ? organisationName.trim() : '',
      organisationType: typeof organisationType === 'string' ? organisationType.trim() : '',
      verification_status: verificationStatus,
      createdAt: new Date()
    };

    const result = await users.insertOne(newUser);

    return res.status(201).json({
      message: 'Registration successful!',
      userId: result.insertedId.toString(),
      verification_status: verificationStatus
    });

  } catch (error) {
    console.error('Registration error:', error);

    return res.status(500).json({
      message: 'Registration failed. Please try again.'
    });
  }
}


// LOGIN USER
export async function loginUser(req, res) {
  try {
    const db = req.app.locals.db;
    const { email, password } = req.body;

    const normalizedEmail = (email || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        message: 'Email and password are required.'
      });
    }

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.'
      });
    }

    const user = await db.collection('users').findOne({
      email: normalizedEmail
    });

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured.');
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    // Compatibility for accounts created before verification
    // status was added.
    const verificationStatus = getEffectiveVerificationStatus(user);

    const safeUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      village: user.village,
      panchayat: user.panchayat,
      district: user.district,
      state: user.state,
      designation: user.designation,
      organisationName: user.organisationName,
      organisationType: user.organisationType,
      verification_status: verificationStatus,
      verification_reason: user.verification_reason || null,
      createdAt: user.createdAt
    };

    return res.status(200).json({
      message: 'Login successful!',
      token,
      user: safeUser
    });

  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      message: 'Login failed. Please try again.'
    });
  }
}
