import { randomUUID } from 'crypto';
import { ObjectId } from 'mongodb';
import { matchResolver } from '../services/resolverMatchingService.js';

export async function listResolvers(req, res) {
  if (req.user.role === 'panchayat_official' && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your Panchayat account must be verified to access resolver records.' });
  }
  const db = req.app.locals.db;
  const items = await db.collection('resolvers').find({}).sort({ name: 1 }).toArray();
  res.json({ resolvers: items });
}
export async function createResolver(req, res) {
  const db = req.app.locals.db;
  const { name, resolverType, supportedCategories, serviceVillages, serviceWards, availability, workloadCapacity } = req.body;
  if (!name?.trim()) return res.status(400).json({ message: 'Resolver name is required.' });
  if (![supportedCategories, serviceVillages, serviceWards].every((values) => values === undefined || (Array.isArray(values) && values.every((value) => typeof value === 'string')))) {
    return res.status(400).json({ message: 'Resolver categories and service areas must be arrays of strings.' });
  }
  const capacity = Number(workloadCapacity ?? 10);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
    return res.status(400).json({ message: 'Workload capacity must be a whole number between 1 and 100.' });
  }
  if (availability && !['Available', 'Limited', 'Unavailable'].includes(availability)) {
    return res.status(400).json({ message: 'Availability must be Available, Limited, or Unavailable.' });
  }
  const resolver = {
    id: randomUUID(), name: name.trim(), resolverType: resolverType || 'Panchayat department',
    supportedCategories: supportedCategories || [], serviceVillages: serviceVillages || [], serviceWards: serviceWards || [],
    availability: availability || 'Available', currentWorkload: 0, workloadCapacity: capacity,
    previousResolvedCount: 0, averageResolutionTime: null, active: true, verified: true, createdAt: new Date(), updatedAt: new Date(),
  };
  const result = await db.collection('resolvers').insertOne(resolver);
  res.status(201).json({ resolver: { ...resolver, _id: result.insertedId } });
}
export async function getRecommendations(req, res) {
  const db = req.app.locals.db;
  const grievance = await db.collection('grievances').findOne({ id: req.params.grievanceId });
  if (!grievance) return res.status(404).json({ message: 'Grievance not found.' });
  if (grievance.status === 'Withdrawn') return res.status(409).json({ message: 'Withdrawn grievances cannot be assigned.' });
  const candidates = await db.collection('resolvers').find({ active: true, verified: true }).toArray();
  const recommendations = candidates.map((resolver) => ({ resolver, ...matchResolver(grievance, resolver) }))
    .filter((recommendation) => recommendation.suitable)
    .sort((a, b) => b.matchScore - a.matchScore).slice(0, 3);
  await db.collection('resolver_recommendations').deleteMany({ grievanceId: grievance.id });
  if (recommendations.length) {
    await db.collection('resolver_recommendations').insertMany(recommendations.map((item) => ({
      id: randomUUID(), grievanceId: grievance.id, resolverId: item.resolver.id || item.resolver._id.toString(),
      matchScore: item.matchScore, matchingBreakdown: item.matchingBreakdown,
      recommendationReason: item.recommendationReason, createdAt: new Date(), selected: false,
    })));
  }
  res.json({
    recommendations: recommendations.map(({ resolver, ...rest }) => ({
      resolverId: resolver.id || resolver._id.toString(),
      resolverName: resolver.name,
      resolverType: resolver.resolverType,
      currentWorkload: resolver.currentWorkload,
      workloadCapacity: resolver.workloadCapacity,
      availability: resolver.availability,
      ...rest,
    })),
    manualAssignmentRequired: recommendations.length === 0,
  });
}
export async function assignResolver(req, res) {
  const { grievanceId, resolverId, note } = req.body;
  if (!grievanceId || !resolverId) return res.status(400).json({ message: 'Grievance and resolver are required.' });
  const db = req.app.locals.db;
  const grievance = await db.collection('grievances').findOne({ id: grievanceId });
  const resolverFilter = ObjectId.isValid(resolverId) ? { $or: [{ id: resolverId }, { _id: new ObjectId(resolverId) }] } : { id: resolverId };
  const resolver = await db.collection('resolvers').findOne(resolverFilter);
  if (!grievance) return res.status(404).json({ message: 'Grievance not found.' });
  if (!resolver) return res.status(404).json({ message: 'Resolver not found.' });
  const status = req.body.status || 'Assigned';
  const allowedStatuses = ['Submitted', 'Under Review', 'Accepted', 'Assigned', 'In Progress', 'Awaiting Verification', 'Resolved', 'Rejected', 'Reopened'];
  if (!allowedStatuses.includes(status)) return res.status(400).json({ message: 'Invalid grievance status.' });
  if (status === 'Resolved' && grievance.status !== 'Resolved') {
    return res.status(409).json({ message: 'Submit completion evidence and use the verification workflow before resolving a grievance.' });
  }
  if (!resolver.active || !resolver.verified) return res.status(400).json({ message: 'Only active, verified resolvers can receive assignments.' });
  if (status === 'Rejected' && !String(note || '').trim()) {
    return res.status(400).json({ message: 'A reason is required when rejecting a grievance.' });
  }
  if (status === 'Awaiting Verification' && (typeof req.body.resolutionDescription !== 'string' || req.body.resolutionDescription.trim().length < 10)) {
    return res.status(400).json({ message: 'Provide a completion description of at least 10 characters before requesting verification.' });
  }
  const existingResolverId = grievance.assignedResolverId;
  const previousStatus = grievance.status;
  const isOpen = (value) => !['Resolved', 'Rejected'].includes(value);
  const previousResolverFilter = existingResolverId && ObjectId.isValid(existingResolverId)
    ? { $or: [{ id: existingResolverId }, { _id: new ObjectId(existingResolverId) }] }
    : { id: existingResolverId };
  const previousResolver = existingResolverId ? await db.collection('resolvers').findOne(previousResolverFilter) : null;
  const resolverChanged = existingResolverId !== resolverId;
  const shouldCountWorkload = isOpen(status);
  if (status === 'Awaiting Verification' && previousStatus !== status) {
    const pendingEvidence = await db.collection('verifications').findOne({
      item_id: grievance.id,
      item_type: 'grievance',
      decision: 'pending',
    });
    if (pendingEvidence) return res.status(409).json({ message: 'This grievance already has completion evidence awaiting verification.' });
  }
  if (resolverChanged && shouldCountWorkload && Number(resolver.currentWorkload) >= Number(resolver.workloadCapacity)) {
    return res.status(409).json({ message: 'This resolver has reached workload capacity. Choose another resolver or assign manually.' });
  }
  const now = new Date();
  const nextStatusHistory = [
    ...(grievance.status_history || []),
    { status, at: now.toISOString(), by: req.user.name, note: note || `Assigned to ${resolver.name}.` },
  ];
  const assignmentHistory = [
    ...(grievance.resolverAssignmentHistory || []),
    { previousResolverId: existingResolverId || null, resolverId, assignedBy: req.user.id, assignedAt: now },
  ];
  await db.collection('grievances').updateOne({ id: grievanceId }, { $set: {
    assignedResolverId: resolverId,
    assignedDepartment: resolver.name,
    assigned_to: resolver.name,
    status,
    ...(typeof req.body.resolutionDescription === 'string' ? { resolution_description: req.body.resolutionDescription.trim() } : {}),
    ...(typeof req.body.resolutionEvidenceUrl === 'string' ? { resolution_evidence_url: req.body.resolutionEvidenceUrl.trim() || null } : {}),
    status_history: nextStatusHistory,
    resolverAssignmentHistory: assignmentHistory,
    updated_at: now.toISOString(),
  } });
  if (status === 'Awaiting Verification' && previousStatus !== status) {
    await db.collection('verifications').insertOne({
      id: randomUUID(),
      item_id: grievanceId,
      item_type: 'grievance',
      submitted_by: req.user.id,
      verified_by: null,
      evidence_url: typeof req.body.resolutionEvidenceUrl === 'string' ? req.body.resolutionEvidenceUrl.trim() || null : null,
      description: req.body.resolutionDescription.trim(),
      decision: 'pending',
      remarks: null,
      created_at: now.toISOString(),
      verified_at: null,
    });
  }
  const wasOpen = isOpen(previousStatus);
  const oldResolverWorkloadChange = (resolverChanged ? 0 : Number(wasOpen)) - Number(wasOpen);
  const newResolverWorkloadChange = Number(shouldCountWorkload) - (resolverChanged ? 0 : Number(wasOpen));
  if (previousResolver && oldResolverWorkloadChange !== 0) {
    await db.collection('resolvers').updateOne({ _id: previousResolver._id }, {
      $set: { currentWorkload: Math.max(0, (Number(previousResolver.currentWorkload) || 0) + oldResolverWorkloadChange) },
    });
  }
  if (newResolverWorkloadChange !== 0) {
    await db.collection('resolvers').updateOne({ _id: resolver._id }, {
      $set: { currentWorkload: Math.max(0, (Number(resolver.currentWorkload) || 0) + newResolverWorkloadChange) },
    });
  }
  if (status === 'Resolved' && previousStatus !== 'Resolved') {
    await db.collection('resolvers').updateOne({ _id: resolver._id }, { $inc: { previousResolvedCount: 1 } });
  }
  await db.collection('resolver_recommendations').updateMany({ grievanceId, selected: true }, { $set: { selected: false } });
  await db.collection('resolver_recommendations').updateOne({ grievanceId, resolverId }, { $set: { selected: true, reviewedBy: req.user.id } });
  await db.collection('audit_logs').insertOne({
    id: randomUUID(), actorId: req.user.id, action: 'RESOLVER_ASSIGNED', entityType: 'grievance',
    entityId: grievanceId, previousValue: existingResolverId || null, newValue: resolverId,
    reason: note || 'Official approved resolver assignment.', createdAt: now,
  });
  if (previousStatus !== status) {
    await db.collection('status_history').insertOne({
      grievanceId,
      previousStatus,
      newStatus: status,
      changedBy: req.user.id,
      note: note || `Assigned to ${resolver.name}.`,
      createdAt: now,
    });
  }
  await db.collection('notifications').insertOne({
    id: randomUUID(),
    recipient_id: grievance.citizen_id,
    userId: grievance.citizen_id,
    title: `Grievance ${grievance.complaint_id} updated`,
    message: `Your grievance was assigned to ${resolver.name} and moved to ${status}.`,
    notification_type: 'grievance_status',
    related_item_id: grievanceId,
    is_read: false,
    created_at: now.toISOString(),
  });
  res.json({ message: 'Resolver assigned successfully.', grievanceId, resolverId, status });
}
