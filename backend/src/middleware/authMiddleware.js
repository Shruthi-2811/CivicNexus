
import jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';

const verificationBypassRoles = new Set(['panchayat_official', 'ngo']);

export function isRoleVerificationRequired() {
  if (process.env.NODE_ENV === 'production') return true;
  return String(process.env.REQUIRE_ROLE_VERIFICATION ?? 'true').trim().toLowerCase() !== 'false';
}

export function getEffectiveVerificationStatus(user) {
  const status = user.verification_status || (user.role === 'citizen' ? 'verified' : 'pending');
  if (
    !isRoleVerificationRequired()
    && verificationBypassRoles.has(user.role)
  ) {
    return 'verified';
  }
  return status;
}

export function isAccountVerified(user) {
  return getEffectiveVerificationStatus(user) === 'verified';
}

// 1. Verify JWT and fetch the latest user details from MongoDB
export async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Access denied. Please login.'
      });
    }

    const token = authHeader.split(' ')[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    if (!decoded.userId || !ObjectId.isValid(decoded.userId)) {
      return res.status(401).json({
        message: 'Invalid user token.'
      });
    }

    const db = req.app.locals.db;

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.'
      });
    }

    // Fetch the latest user record from MongoDB
    const user = await db.collection('users').findOne(
      { _id: new ObjectId(decoded.userId) },
      {
        projection: {
          password: 0,
          passwordHash: 0
        }
      }
    );

    if (!user) {
      return res.status(401).json({
        message: 'User account not found.'
      });
    }

    // Use database information instead of trusting token or localStorage data
    const verificationStatus = getEffectiveVerificationStatus(user);

    req.user = {
      id: user._id.toString(),
      name: user.name || user.fullName || '',
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      village: user.village || '',
      panchayat: user.panchayat || '',
      district: user.district || '',
      state: user.state || '',
      designation: user.designation || '',
      organisationName: user.organisationName || '',
      organisationType: user.organisationType || '',
      verification_status: verificationStatus,
      createdAt: user.createdAt
    };

    next();

  } catch (error) {
    console.error('Authentication error:', error);

    return res.status(401).json({
      message: 'Invalid or expired token.'
    });
  }
}


// 2. Require verified accounts for restricted features
export function requireVerifiedAccount(req, res, next) {
  if (!isAccountVerified(req.user)) {
    return res.status(403).json({
      message: 'Your account is awaiting verification.'
    });
  }

  next();
}


// 3. Allow only specified user roles
export function allowRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to access this resource.'
      });
    }

    next();
  };
}
