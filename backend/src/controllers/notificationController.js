export async function listNotifications(req, res) {
  const db = req.app.locals.db;
  const items = await db.collection('notifications').find({ $or: [{ userId: req.user.id }, { recipient_id: req.user.id }] }).sort({ createdAt: -1, created_at: -1 }).limit(100).toArray();
  res.json({ notifications: items });
}
export async function markNotificationsRead(req, res) {
  const db = req.app.locals.db;
  const { ids } = req.body;
  const filter = { $or: [{ userId: req.user.id }, { recipient_id: req.user.id }] };
  if (Array.isArray(ids) && ids.length) filter.id = { $in: ids };
  await db.collection('notifications').updateMany(filter, { $set: { read: true, is_read: true } });
  res.json({ message: 'Notifications marked as read.' });
}
