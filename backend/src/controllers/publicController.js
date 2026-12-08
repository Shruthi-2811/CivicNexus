const PUBLIC_INITIATIVE_STATUSES = [
  'Approved',
  'Seeking Community Participation',
  'Seeking NGO/CSR Support',
  'Ready for Implementation',
  'In Progress',
  'Awaiting Verification',
  'Completed',
];

export async function overview(req, res) {
  const db = req.app.locals.db;
  if (!db) return res.status(503).json({ message: 'Public information is temporarily unavailable.' });

  const [grievances, initiatives, recentInitiatives] = await Promise.all([
    db.collection('grievances').find({ status: { $ne: 'Withdrawn' } }).toArray(),
    db.collection('initiatives').find({ status: { $in: PUBLIC_INITIATIVE_STATUSES } }).toArray(),
    db.collection('initiatives')
      .find({ status: { $in: PUBLIC_INITIATIVE_STATUSES } })
      .sort({ created_at: -1 })
      .limit(3)
      .toArray(),
  ]);

  res.json({
    statistics: {
      grievancesReported: grievances.length,
      grievancesResolved: grievances.filter((item) => item.status === 'Resolved').length,
      publishedInitiatives: initiatives.length,
    },
    recentInitiatives: recentInitiatives.map((item) => ({
      id: item.id,
      initiative_id: item.initiative_id,
      title: item.title,
      category: item.category,
      village: item.village,
      status: item.status,
      created_at: item.created_at,
    })),
  });
}
