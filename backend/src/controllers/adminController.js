import { randomUUID } from 'crypto';
import { ObjectId } from 'mongodb';

export async function listUsers(req, res) {
  const status = req.query.status === 'pending' ? 'pending' : null;
  const filter = status ? { verification_status: status } : {};
  const users = await req.app.locals.db.collection('users')
    .find(filter, { projection: { password: 0, passwordHash: 0 } })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();
  res.json({
    users: users.map((user) => ({
      id: user._id.toString(),
      name: user.name || user.fullName || '',
      email: user.email,
      role: user.role,
      village: user.village || '',
      organisationName: user.organisationName || '',
      verification_status: user.verification_status || (user.role === 'citizen' ? 'verified' : 'pending'),
      createdAt: user.createdAt,
    })),
  });
}

export async function reviewUser(req, res) {
  const { verification_status: status, reason } = req.body;
  if (!['verified', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be verified or rejected.' });
  }
  const reviewReason = typeof reason === 'string' ? reason.trim() : '';
  if (status === 'rejected' && !reviewReason) {
    return res.status(400).json({ message: 'A reason is required when rejecting an account.' });
  }
  const userId = req.params.id;
  if (!ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid user ID.' });

  const db = req.app.locals.db;
  const id = new ObjectId(userId);
  const user = await db.collection('users').findOne({ _id: id });
  if (!user) return res.status(404).json({ message: 'User not found.' });
  if (!['panchayat_official', 'ngo'].includes(user.role)) {
    return res.status(400).json({ message: 'Only official and NGO accounts require verification.' });
  }

  const previousStatus = user.verification_status || 'pending';
  if (previousStatus !== 'pending') {
    return res.status(409).json({ message: 'Only pending accounts can be reviewed.' });
  }

  const updatedAt = new Date();
  const update = {
    $set: {
      verification_status: status,
      accountStatus: status === 'verified' ? 'active' : 'rejected',
      updatedAt,
      ...(status === 'rejected' ? { verification_reason: reviewReason } : {}),
    },
  };
  if (status === 'verified') update.$unset = { verification_reason: '' };

  const result = await db.collection('users').updateOne({
    _id: id,
    $or: [
      { verification_status: 'pending' },
      { verification_status: { $exists: false } },
    ],
  }, update);
  if (!result.matchedCount) {
    return res.status(409).json({ message: 'Only pending accounts can be reviewed.' });
  }

  await db.collection('audit_logs').insertOne({
    id: randomUUID(),
    actorId: req.user.id,
    action: 'USER_VERIFICATION_UPDATED',
    entityType: 'user',
    entityId: userId,
    previousValue: previousStatus,
    newValue: status,
    reason: reviewReason,
    createdAt: updatedAt,
  });
  res.json({ message: `Account ${status}.`, id: userId, verification_status: status });
}
