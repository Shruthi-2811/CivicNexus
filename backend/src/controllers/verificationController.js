import { randomUUID } from 'crypto';
import { ObjectId } from 'mongodb';

const parentCollections = {
  grievance: 'grievances',
  initiative: 'initiatives',
  participation: 'participations',
};

export async function reviewVerification(req, res) {
  const { decision, remarks } = req.body;
  if (!['verified', 'rejected'].includes(decision)) {
    return res.status(400).json({ message: 'Decision must be verified or rejected.' });
  }
  const reason = typeof remarks === 'string' ? remarks.trim() : '';
  if (decision === 'rejected' && reason.length < 10) {
    return res.status(400).json({ message: 'Rejected evidence requires a reason of at least 10 characters.' });
  }

  const db = req.app.locals.db;
  const verification = await db.collection('verifications').findOne({ id: req.params.id });
  if (!verification) return res.status(404).json({ message: 'Verification record not found.' });
  if (verification.decision !== 'pending') {
    return res.status(409).json({ message: 'This evidence already has a final decision.' });
  }

  const collectionName = parentCollections[verification.item_type];
  if (!collectionName) return res.status(400).json({ message: 'Unsupported verification item type.' });
  const parent = await db.collection(collectionName).findOne({ id: verification.item_id });
  if (!parent) return res.status(404).json({ message: 'The record associated with this evidence no longer exists.' });
  const now = new Date();
  let newStatus = null;

  if (verification.item_type === 'grievance') {
    if (parent.status !== 'Awaiting Verification') {
      return res.status(409).json({ message: 'This grievance is not awaiting verification.' });
    }
    newStatus = decision === 'verified' ? 'Resolved' : 'In Progress';
    const history = Array.isArray(parent.status_history) ? parent.status_history : [];
    history.push({
      status: newStatus,
      at: now.toISOString(),
      by: req.user.name,
      note: reason || (decision === 'verified' ? 'Completion evidence verified.' : 'Completion evidence was not accepted.'),
    });
    await db.collection('grievances').updateOne({ id: parent.id }, {
      $set: {
        status: newStatus,
        status_history: history,
        updated_at: now.toISOString(),
        ...(decision === 'verified' ? { resolvedAt: now, resolved_at: now.toISOString() } : {}),
      },
    });
    if (decision === 'verified' && parent.assignedResolverId) {
      const resolverFilter = ObjectId.isValid(parent.assignedResolverId)
        ? { $or: [{ id: parent.assignedResolverId }, { _id: new ObjectId(parent.assignedResolverId) }] }
        : { id: parent.assignedResolverId };
      const resolver = await db.collection('resolvers').findOne(resolverFilter);
      if (resolver) {
        await db.collection('resolvers').updateOne({ _id: resolver._id }, {
          $set: { currentWorkload: Math.max(0, (Number(resolver.currentWorkload) || 0) - 1) },
          $inc: { previousResolvedCount: 1 },
        });
      }
    }
  } else if (verification.item_type === 'initiative') {
    if (parent.status !== 'Awaiting Verification') {
      return res.status(409).json({ message: 'This initiative is not awaiting verification.' });
    }
    newStatus = decision === 'verified' ? 'Completed' : 'In Progress';
    const updates = Array.isArray(parent.implementation_updates) ? parent.implementation_updates : [];
    updates.push({
      status: newStatus,
      at: now.toISOString(),
      by: req.user.name,
      note: reason || (decision === 'verified' ? 'Completion evidence verified.' : 'Completion evidence was not accepted.'),
    });
    await db.collection('initiatives').updateOne({ id: parent.id }, {
      $set: { status: newStatus, implementation_updates: updates, updated_at: now.toISOString() },
    });
  } else {
    await db.collection('participations').updateOne({ id: parent.id }, {
      $set: { verification_status: decision, verified_by: req.user.id, verified_at: now },
    });
  }

  const reviewed = {
    decision,
    remarks: reason || null,
    verified_by: req.user.id,
    verified_at: now,
  };
  await db.collection('verifications').updateOne({ id: verification.id }, { $set: reviewed });
  if (verification.submitted_by) {
    await db.collection('notifications').insertOne({
      id: randomUUID(),
      recipient_id: verification.submitted_by,
      userId: verification.submitted_by,
      title: `Verification ${decision}`,
      message: `Completion evidence was ${decision}.${reason ? ` Remarks: ${reason}` : ''}`,
      notification_type: 'verification_decision',
      related_item_id: verification.item_id,
      is_read: false,
      created_at: now.toISOString(),
    });
  }
  await db.collection('audit_logs').insertOne({
    id: randomUUID(),
    actorId: req.user.id,
    action: 'VERIFICATION_REVIEWED',
    entityType: verification.item_type,
    entityId: verification.item_id,
    previousValue: 'pending',
    newValue: decision,
    reason,
    createdAt: now,
  });

  res.json({ message: `Evidence ${decision}.`, verification: { ...verification, ...reviewed }, parentStatus: newStatus });
}
