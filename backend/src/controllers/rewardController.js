import { randomUUID } from 'crypto';

export async function myRewards(req, res) {
  const db = req.app.locals.db;
  const userId = req.user.id;
  const transactions = await db.collection('rewards').find({ userId }).sort({ createdAt: -1 }).toArray();
  const approved = transactions.filter((item) => item.verificationStatus === 'verified');
  res.json({ points: approved.reduce((sum, item) => sum + Number(item.points || 0), 0), transactions });
}
export async function awardReward(req, res) {
  const db = req.app.locals.db;
  const { userId, points, reason, referenceId } = req.body;
  const value = Number(points);
  if (!userId || !reason?.trim() || !Number.isFinite(value) || value < 1 || value > 500) return res.status(400).json({ message: 'Valid user, reason and 1–500 points are required.' });
  if (referenceId) {
    const duplicate = await db.collection('rewards').findOne({ userId, reason: 'Verified community participation', referenceId });
    if (duplicate) return res.status(409).json({ message: 'Points have already been awarded for this participation.' });
  }
  const reward = { id: randomUUID(), userId, points: value, reason: reason.trim(), referenceId: referenceId || null, verificationStatus: 'verified', createdAt: new Date(), approvedBy: req.user.id };
  await db.collection('rewards').insertOne(reward);
  await db.collection('notifications').insertOne({ id: randomUUID(), userId, recipient_id: userId, title: 'Contribution points awarded', message: `${value} points awarded for ${reason.trim()}.`, type: 'points_awarded', read: false, is_read: false, createdAt: new Date(), created_at: reward.createdAt.toISOString() });
  res.status(201).json({ reward });
}
