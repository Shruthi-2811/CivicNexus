function monthKey(date) {
  const value = new Date(date);
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function overview(req, res) {
  const db = req.app.locals.db;
  const items = await db.collection('grievances').find({ status: { $ne: 'Withdrawn' } }).toArray();
  const resolved = items.filter((item) => item.status === 'Resolved');
  const durations = resolved.map((item) => {
    const start = new Date(item.created_at || item.createdAt);
    const end = new Date(item.resolvedAt || item.resolved_at || item.updated_at);
    return Number.isFinite(end - start) ? Math.max(0, (end - start) / 86400000) : null;
  }).filter((value) => value !== null);
  const averageResolutionDays = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;
  res.json({
    recordCount: items.length,
    period: items.length ? { from: items.reduce((min, item) => min < new Date(item.created_at || item.createdAt) ? min : new Date(item.created_at || item.createdAt), new Date(items[0].created_at || items[0].createdAt)), to: new Date() } : null,
    averageResolutionDays,
    pendingCount: items.filter((item) => !['Resolved', 'Rejected'].includes(item.status)).length,
    overdueCount: items.filter((item) => !['Resolved', 'Rejected'].includes(item.status) && (Date.now() - new Date(item.created_at || item.createdAt).getTime()) > 30 * 86400000).length,
  });
}

export async function trends(req, res) {
  const items = await req.app.locals.db.collection('grievances').find({ status: { $ne: 'Withdrawn' } }).toArray();
  const monthly = {};
  for (const item of items) {
    const key = monthKey(item.created_at || item.createdAt);
    monthly[key] = (monthly[key] || 0) + 1;
  }
  const data = Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count }));
  const sufficient = data.length >= 3;
  let direction = 'Insufficient historical data';
  let observedChange = null;
  if (sufficient) {
    const latest = data.at(-1).count;
    const previous = data.at(-2).count;
    observedChange = previous ? Math.round(((latest - previous) / previous) * 100) : null;
    direction = latest > previous ? 'Increasing' : latest < previous ? 'Decreasing' : 'Stable';
  }
  res.json({ recordCount: items.length, monthly: data, sufficient, direction, observedChange, forecastLabel: sufficient ? 'Baseline observed trend; not a validated forecast.' : 'Insufficient historical data for a reliable forecast.' });
}

export async function recurringIssues(req, res) {
  const items = await req.app.locals.db.collection('grievances').find({ status: { $ne: 'Withdrawn' } }).toArray();
  const combinations = {};
  for (const item of items) {
    const key = `${item.category || 'Other'}|${item.village || 'Unknown'}|${item.ward || 'No ward'}`;
    combinations[key] = (combinations[key] || 0) + 1;
  }
  const recurring = Object.entries(combinations).filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]).map(([key, count]) => {
    const [category, village, ward] = key.split('|');
    return { category, village, ward, count };
  });
  res.json({ recordCount: items.length, recurring });
}

export async function preventiveRecommendations(req, res) {
  const db = req.app.locals.db;
  const items = await db.collection('grievances').find({ status: { $ne: 'Withdrawn' } }).toArray();
  const combinations = {};
  for (const item of items) {
    const key = `${item.category || 'Other'}|${item.village || 'Unknown'}|${item.ward || 'No ward'}`;
    combinations[key] = (combinations[key] || 0) + 1;
  }
  const recommendations = Object.entries(combinations).filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([key, count]) => {
    const [category, village, ward] = key.split('|');
    return {
      category, village, ward, count,
      recommendation: `${count} ${category} reports have been recorded in ${village}, ${ward}. Panchayat officials may inspect the affected location and review maintenance requirements.`,
    };
  });
  res.json({ recordCount: items.length, recommendations, sufficient: items.length >= 3, disclaimer: 'Observed patterns only. This is not a validated prediction.' });
}
