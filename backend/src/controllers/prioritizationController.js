import { randomUUID } from 'crypto';
import { calculatePriority, getPriorityLevel } from '../services/prioritizationService.js';

export async function listPriorities(req, res) {
  const items = await req.app.locals.db.collection('grievances')
    .find({ status: { $ne: 'Withdrawn' } })
    .sort({ priorityScore: -1, created_at: -1 })
    .toArray();
  res.json({ priorities: items.map((item) => ({
    grievanceId: item.id,
    priorityScore: item.priorityScore,
    priorityLevel: item.priorityLevel,
    priorityBreakdown: item.priorityBreakdown,
    reasons: item.priorityReasons || item.reasons || [],
  })) });
}

export async function getPriority(req, res) {
  const item = await req.app.locals.db.collection('grievances').findOne({ id: req.params.grievanceId });
  if (!item) return res.status(404).json({ message: 'Grievance not found.' });
  res.json({ grievanceId: item.id, priorityScore: item.priorityScore, priorityLevel: item.priorityLevel, priorityBreakdown: item.priorityBreakdown, reasons: item.priorityReasons || item.reasons || [], override: item.priorityOverride || null });
}

export async function recalculatePriority(req, res) {
  const db = req.app.locals.db;
  const item = await db.collection('grievances').findOne({ id: req.params.grievanceId });
  if (!item) return res.status(404).json({ message: 'Grievance not found.' });
  if (item.status === 'Withdrawn') return res.status(409).json({ message: 'Withdrawn grievances cannot be reprioritized.' });
  const result = calculatePriority({ ...item, createdAt: item.created_at });
  const recalculation = {
    calculatedAt: new Date(),
    previousScore: item.priorityScore,
    newScore: result.priorityScore,
    actorId: req.user.id,
  };
  await db.collection('grievances').updateOne({ id: item.id }, {
    $set: {
      ...result,
      priorityReasons: result.reasons,
      priorityOverride: null,
      priorityRecalculationHistory: [...(item.priorityRecalculationHistory || []), recalculation],
      updated_at: new Date().toISOString(),
    },
  });
  await db.collection('audit_logs').insertOne({
    id: randomUUID(), actorId: req.user.id, action: 'PRIORITY_RECALCULATED', entityType: 'grievance',
    entityId: item.id, previousValue: { priorityScore: item.priorityScore, priorityLevel: item.priorityLevel },
    newValue: result, createdAt: new Date(),
  });
  res.json({ grievanceId: item.id, ...result });
}

export async function overridePriority(req, res) {
  const { revisedScore, reason } = req.body;
  const score = Number(revisedScore);
  if (!Number.isFinite(score) || score < 0 || score > 100) return res.status(400).json({ message: 'Revised score must be between 0 and 100.' });
  if (!reason?.trim()) return res.status(400).json({ message: 'Override reason is required.' });
  const db = req.app.locals.db;
  const item = await db.collection('grievances').findOne({ id: req.params.grievanceId });
  if (!item) return res.status(404).json({ message: 'Grievance not found.' });
  if (item.status === 'Withdrawn') return res.status(409).json({ message: 'Withdrawn grievances cannot be reprioritized.' });
  const override = { originalScore: item.priorityScore, revisedScore: score, reason: reason.trim(), overriddenBy: req.user.id, overriddenAt: new Date() };
  const level = getPriorityLevel(score);
  const overrideHistory = [...(item.priorityOverrideHistory || []), {
    ...override,
    originalScore: item.priorityOverride?.originalScore ?? item.priorityScore,
    previousScore: item.priorityScore,
  }];
  await db.collection('grievances').updateOne({ id: item.id }, {
    $set: { priorityScore: score, priorityLevel: level, priorityOverride: override, priorityOverrideHistory: overrideHistory, updated_at: new Date().toISOString() },
  });
  await db.collection('audit_logs').insertOne({ id: randomUUID(), actorId: req.user.id, action: 'PRIORITY_OVERRIDDEN', entityType: 'grievance', entityId: item.id, previousValue: item.priorityScore, newValue: score, reason, createdAt: new Date() });
  res.json({ grievanceId: item.id, priorityScore: score, priorityLevel: level, override });
}
