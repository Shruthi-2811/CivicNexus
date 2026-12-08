export async function dashboard(req, res) {
  const db = req.app.locals.db;
  const isOfficial = req.user.role === 'panchayat_official' || req.user.role === 'admin';
  const grievanceFilter = {
    ...(isOfficial ? {} : req.user.role === 'citizen' ? { citizen_id: req.user.id } : { _id: { $exists: false } }),
    status: { $ne: 'Withdrawn' },
  };
  const initiativeFilter = isOfficial
    ? {}
    : { status: { $in: ['Approved', 'Seeking Community Participation', 'Seeking NGO/CSR Support', 'Ready for Implementation', 'In Progress', 'Awaiting Verification', 'Completed'] } };
  const participationFilter = isOfficial ? {} : req.user.role === 'citizen' ? { citizen_id: req.user.id } : { _id: { $exists: false } };
  const offerFilter = req.user.role === 'panchayat_official'
    ? {}
    : req.user.role === 'ngo' ? { organisation_id: req.user.id } : { _id: { $exists: false } };
  const [grievances, initiatives, participations, offers, notifications] = await Promise.all([
    db.collection('grievances').find(grievanceFilter).toArray(),
    db.collection('initiatives').find(initiativeFilter).toArray(),
    db.collection('participations').find(participationFilter).toArray(),
    db.collection('support_offers').find(offerFilter).toArray(),
    db.collection('notifications').find({ $or: [{ userId: req.user.id }, { recipient_id: req.user.id }] }).sort({ createdAt: -1 }).limit(10).toArray(),
  ]);
  res.json({ grievances, initiatives, participations, offers, notifications });
}
