
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Register a new user
export async function registerUser(req, res) {
  try {
    const db = req.app.locals.db;

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.',
      });
    }

    const {
      fullName,
      name,
      email,
      phone,
      password,
      role,
      village,
      ward,
      panchayat,
      district,
      state,
      designation,
      organisationName,
      organisationType,
    } = req.body;

    // Accept either fullName or name
    const userName = (fullName || name || '').trim();
    const normalizedEmail = (email || '').trim().toLowerCase();

    // Validate required fields
    if (!userName || !normalizedEmail || !password || !role) {
      return res.status(400).json({
        message: 'Please provide your name, email, password and role.',
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        message: 'Please enter a valid email address.',
      });
    }

    // Validate password
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      });
    }

    // Validate role
    const allowedRoles = [
      'citizen',
      'panchayat_official',
      'ngo',
    ];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: 'Invalid account role.',
      });
    }

    // Role-specific validation
    if (role === 'panchayat_official' && !designation?.trim()) {
      return res.status(400).json({
        message: 'Please provide your designation.',
      });
    }

    if (
      role === 'ngo' &&
      (!organisationName?.trim() || !organisationType?.trim())
    ) {
      return res.status(400).json({
        message: 'Please provide your organisation name and type.',
      });
    }

    // Check whether email already exists
    const existingUser = await db.collection('users').findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }

    // Hash password using bcrypt
    const hashedPassword = await bcrypt.hash(password, 12);

    // Citizens are automatically verified.
    // Officials and NGOs require administrator verification.
    const verificationStatus =
      role === 'citizen' ? 'verified' : 'pending';

    const now = new Date().toISOString();

    // Create user document
    const newUser = {
      name: userName,
      email: normalizedEmail,
      phone: phone?.trim() || '',
      password: hashedPassword,

      role,

      village: village?.trim() || '',
      ward: ward?.trim() || '',
      panchayat: panchayat?.trim() || '',
      district: district?.trim() || '',
      state: state?.trim() || '',

      designation: designation?.trim() || '',

      organisationName: organisationName?.trim() || '',
      organisationType: organisationType?.trim() || '',

      verification_status: verificationStatus,

      createdAt: now,
      updatedAt: now,
    };

    // Save user in MongoDB
    const result = await db.collection('users').insertOne(newUser);

    return res.status(201).json({
      message: 'Account created successfully.',
      userId: result.insertedId.toString(),
      verification_status: verificationStatus,
    });

  } catch (error) {
    console.error('Registration error:', error);

    // Handle duplicate email database error
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }

    return res.status(500).json({
      message: 'Unable to create account. Please try again.',
    });
  }
}


// Login an existing user
export async function loginUser(req, res) {
  try {
    const db = req.app.locals.db;

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.',
      });
    }

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Please enter your email and password.',
      });
    }

    // JWT secret must be configured in .env
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is missing from environment variables.');

      return res.status(500).json({
        message: 'Authentication configuration error.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Find user in MongoDB
    const user = await db.collection('users').findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    // Compare entered password with stored password hash
    const passwordMatches = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d',
      }
    );

    // Handle older accounts without verification_status
    const verificationStatus =
      user.verification_status ||
      (user.role === 'citizen' ? 'verified' : 'pending');

    // Never send password or password hash to frontend
    const safeUser = {
      id: user._id.toString(),

      name: user.name || user.fullName || '',

      email: user.email,
      phone: user.phone || '',

      role: user.role,

      village: user.village || '',
      ward: user.ward || '',
      panchayat: user.panchayat || '',
      district: user.district || '',
      state: user.state || '',

      designation: user.designation || '',

      organisationName: user.organisationName || '',
      organisationType: user.organisationType || '',

      verification_status: verificationStatus,

      createdAt: user.createdAt || null,
    };

    return res.status(200).json({
      message: 'Login successful.',
      token,
      user: safeUser,
    });

  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      message: 'Unable to login. Please try again.',
    });
  }
}
