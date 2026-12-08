import { randomUUID } from 'crypto';

const initiativeCategories = new Set([
  'Clean and Green Village',
  'Water Conservation',
  'Waste Management',
  'Public Infrastructure',
  'Education',
  'Health and Hygiene',
  'Environmental Protection',
  'Community Facilities',
  'Livelihood and Skill Development',
  'Other',
]);
const maxImageBytes = 2 * 1024 * 1024;
const publicStatuses = ['Approved', 'Seeking Community Participation', 'Seeking NGO/CSR Support', 'Ready for Implementation', 'In Progress', 'Awaiting Verification', 'Completed'];
const deletableProposalStatuses = ['Submitted', 'Pending Approval', 'Withdrawn'];

function requiredText(body, field, label, min, max) {
  const value = body[field];
  if (typeof value !== 'string') return { error: `${label} is required.` };
  const cleaned = value.trim();
  if (cleaned.length < min) return { error: `${label} must contain at least ${min} characters.` };
  if (cleaned.length > max) return { error: `${label} cannot exceed ${max} characters.` };
  return { value: cleaned };
}

function optionalText(body, field, label, max) {
  const value = body[field];
  if (value === undefined || value === null || value === '') return { value: null };
  if (typeof value !== 'string') return { error: `${label} must be text.` };
  const cleaned = value.trim();
  if (cleaned.length > max) return { error: `${label} cannot exceed ${max} characters.` };
  return { value: cleaned || null };
}

function validateInitiative(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Provide initiative details to submit.' };
  }
  const fields = {
    title: requiredText(body, 'title', 'Title', 5, 150),
    problem_statement: requiredText(body, 'problem_statement', 'Problem statement', 10, 5000),
    proposed_solution: requiredText(body, 'proposed_solution', 'Proposed solution', 10, 5000),
    description: requiredText(body, 'description', 'Description', 20, 10000),
    expected_benefits: requiredText(body, 'expected_benefits', 'Expected benefits', 10, 5000),
    village: requiredText(body, 'village', 'Village', 2, 150),
    beneficiaries: requiredText(body, 'beneficiaries', 'Beneficiaries', 3, 500),
    resource_requirements: requiredText(body, 'resource_requirements', 'Resource requirements', 5, 2000),
    expected_timeline: requiredText(body, 'expected_timeline', 'Expected timeline', 3, 200),
    ward: optionalText(body, 'ward', 'Ward', 100),
    estimated_budget: optionalText(body, 'estimated_budget', 'Estimated budget', 100),
    required_skills: optionalText(body, 'required_skills', 'Required skills', 1000),
  };
  const invalid = Object.values(fields).find((field) => field.error);
  if (invalid) return invalid;

  if (typeof body.category !== 'string' || !initiativeCategories.has(body.category)) {
    return { error: 'Select a valid initiative category.' };
  }

  let imageUrl = null;
  if (body.image_url !== undefined && body.image_url !== null && body.image_url !== '') {
    if (typeof body.image_url !== 'string') return { error: 'The supporting image is invalid.' };
    const imageMatch = body.image_url.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!imageMatch || Buffer.from(imageMatch[2], 'base64').length > maxImageBytes) {
      return { error: 'The supporting image must be a JPG, PNG or WebP under 2 MB.' };
    }
    imageUrl = body.image_url;
  }

  return {
    value: Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value])),
    category: body.category,
    image_url: imageUrl,
  };
}

export async function listInitiatives(req, res) {
  if (req.user.role === 'panchayat_official' && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your Panchayat account must be verified to access administrative records.' });
  }
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.village) filter.village = { $regex: String(req.query.village).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const canIncludeDeleted = ['panchayat_official', 'admin'].includes(req.user.role)
    && req.query.includeDeleted === 'true';
  if (!canIncludeDeleted) filter.deleted = { $ne: true };
  if (!['panchayat_official', 'admin'].includes(req.user.role)) {
    const visibleStatuses = req.query.status
      ? String(req.query.status).split(',').filter((status) => publicStatuses.includes(status))
      : publicStatuses;
    if (req.user.role === 'citizen' && req.query.mine === 'true') {
      delete filter.status;
      filter.$or = [
        { proposed_by: req.user.id },
        { status: { $in: visibleStatuses } },
      ];
    } else {
      filter.status = { $in: visibleStatuses };
    }
  }
  const items = await req.app.locals.db.collection('initiatives').find(filter).sort({ created_at: -1 }).toArray();
  res.json({ initiatives: items });
}
export async function getInitiative(req, res) {
  if (req.user.role === 'panchayat_official' && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your Panchayat account must be verified to access administrative records.' });
  }
  const item = await req.app.locals.db.collection('initiatives').findOne({ id: req.params.id });
  if (!item) return res.status(404).json({ message: 'Initiative not found.' });
  if (item.deleted && req.user.role !== 'admin') return res.status(404).json({ message: 'Initiative not found.' });
  const publiclyVisible = ['Approved', 'Seeking Community Participation', 'Seeking NGO/CSR Support', 'Ready for Implementation', 'In Progress', 'Awaiting Verification', 'Completed'].includes(item.status);
  if (!publiclyVisible && item.proposed_by !== req.user.id && !['panchayat_official', 'admin'].includes(req.user.role)) {
    return res.status(404).json({ message: 'Initiative not found.' });
  }
  res.json({ initiative: item });
}
export async function createInitiative(req, res) {
  const now = new Date();
  const validated = validateInitiative(req.body);
  if (validated.error) return res.status(400).json({ message: validated.error });
  const initiative = {
    ...validated.value,
    category: validated.category,
    image_url: validated.image_url,
    id: randomUUID(),
    initiative_id: `INI-${randomUUID()}`,
    proposed_by: req.user.id,
    status: 'Pending Approval',
    rejection_reason: null,
    panchayat_comments: null,
    coordinator: null,
    approval_history: [{ status: 'Pending Approval', at: now.toISOString(), by: req.user.name }],
    implementation_updates: [],
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    createdAt: now,
    updatedAt: now,
  };
  const db = req.app.locals.db;
  try {
    const result = await db.collection('initiatives').insertOne(initiative);
    if (!result.acknowledged) throw new Error('Database did not acknowledge the initiative insert.');
  } catch (error) {
    console.error('Unable to persist initiative proposal:', error);
    return res.status(500).json({ message: 'Unable to save the initiative proposal. Please try again.' });
  }

  try {
    const officials = await db.collection('users')
      .find({ role: 'panchayat_official', verification_status: 'verified' })
      .project({ _id: 1 })
      .toArray();
    if (officials.length) {
      await db.collection('notifications').insertMany(officials.map((official) => ({
        id: randomUUID(),
        recipient_id: official._id.toString(),
        userId: official._id.toString(),
        title: 'New village initiative proposal',
        message: `A citizen proposed "${initiative.title}" for Panchayat review.`,
        notification_type: 'initiative_submitted',
        related_item_id: initiative.id,
        is_read: false,
        created_at: now.toISOString(),
      })));
    }
  } catch (error) {
    console.error('Initiative was saved, but Panchayat notification delivery failed:', error);
  }

  res.status(201).json({ initiative });
}

export async function withdrawInitiative(req, res) {
  const db = req.app.locals.db;
  const user = req.user;
  if (!db) return res.status(500).json({ message: 'Database is not available.' });
  if (!user?.id) return res.status(401).json({ message: 'Please login before withdrawing a proposal.' });
  if (user.role !== 'citizen') return res.status(403).json({ message: 'Only citizens can withdraw proposals.' });

  const initiative = await db.collection('initiatives').findOne({ id: req.params.id });
  if (!initiative || initiative.proposed_by !== user.id) {
    return res.status(404).json({ message: 'Initiative not found.' });
  }
  if (initiative.status !== 'Pending Approval') {
    return res.status(409).json({ message: 'Only proposals pending approval can be withdrawn.' });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const result = await db.collection('initiatives').updateOne(
    { id: initiative.id, proposed_by: user.id, status: 'Pending Approval' },
    {
      $set: {
        status: 'Withdrawn',
        withdrawn_at: nowIso,
        updated_at: nowIso,
        updatedAt: now,
      },
      $push: {
        approval_history: {
          status: 'Withdrawn',
          at: nowIso,
          by: user.name || 'Citizen',
          note: 'Withdrawn by citizen.',
        },
      },
    },
  );
  if (!result.matchedCount) {
    return res.status(409).json({ message: 'This proposal can no longer be withdrawn because its status changed.' });
  }

  const withdrawnInitiative = await db.collection('initiatives').findOne({ id: initiative.id });
  return res.json({ message: 'Proposal withdrawn successfully.', initiative: withdrawnInitiative });
}

export async function softDeleteInitiative(req, res) {
  const db = req.app.locals.db;
  const user = req.user;
  if (!db) return res.status(500).json({ message: 'Database is not available.' });
  if (!user?.id) return res.status(401).json({ message: 'Please login before deleting a proposal.' });
  if (user.role !== 'citizen') return res.status(403).json({ message: 'Only citizens can delete proposals.' });

  let initiative;
  try {
    initiative = await db.collection('initiatives').findOne({ id: req.params.id });
  } catch (error) {
    console.error('Unable to load initiative for deletion:', error);
    return res.status(500).json({ message: 'Unable to load this proposal. Please try again.' });
  }
  if (!initiative || initiative.proposed_by !== user.id) {
    return res.status(404).json({ message: 'Initiative not found.' });
  }
  if (initiative.deleted) return res.status(409).json({ message: 'This proposal has already been deleted.' });
  if (!deletableProposalStatuses.includes(initiative.status)) {
    return res.status(409).json({ message: 'Only submitted, pending or withdrawn proposals can be deleted.' });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const deletionEvent = {
    status: 'Deleted',
    at: nowIso,
    by: user.name || 'Citizen',
    note: 'Deleted from the citizen account.',
  };
  let result;
  try {
    result = await db.collection('initiatives').updateOne(
      {
        id: initiative.id,
        proposed_by: user.id,
        status: { $in: deletableProposalStatuses },
        deleted: { $ne: true },
      },
      {
        $set: {
          deleted: true,
          deleted_at: nowIso,
          deleted_by: user.id,
          deletedAt: now,
          deletedBy: user.id,
          updated_at: nowIso,
          updatedAt: now,
        },
        $push: {
          deletion_history: deletionEvent,
        },
      },
    );
  } catch (error) {
    console.error('Unable to soft-delete initiative proposal:', error);
    return res.status(500).json({ message: 'Unable to delete this proposal. Please try again.' });
  }
  if (!result.matchedCount) {
    return res.status(409).json({ message: 'This proposal can no longer be deleted because its status changed.' });
  }

  try {
    await db.collection('audit_logs').insertOne({
      id: randomUUID(),
      actorId: user.id,
      action: 'INITIATIVE_DELETED',
      entityType: 'initiative',
      entityId: initiative.id,
      previousValue: { status: initiative.status, deleted: false },
      newValue: { status: initiative.status, deleted: true },
      reason: 'Citizen deleted a pending proposal.',
      createdAt: now,
    });
  } catch (error) {
    console.error('Proposal was soft-deleted, but its audit log could not be written:', error);
  }

  const deletedInitiative = {
    ...initiative,
    deleted: true,
    deleted_at: nowIso,
    deleted_by: user.id,
    deletedAt: now,
    deletedBy: user.id,
    updated_at: nowIso,
    updatedAt: now,
    deletion_history: [...(initiative.deletion_history ?? []), deletionEvent],
  };
  return res.json({ message: 'Proposal deleted successfully.', initiative: deletedInitiative });
}

export async function updateInitiativeStatus(req, res) {
  const { status, comments, rejectionReason, coordinator, completionDescription, evidenceUrl } = req.body;
  const allowed = ['Pending Approval', 'Submitted', 'Under Panchayat Review', 'Approved', 'Rejected', 'Seeking Community Participation', 'Seeking NGO/CSR Support', 'Ready for Implementation', 'In Progress', 'Awaiting Verification', 'Completed', 'On Hold'];
  if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid initiative status.' });
  if (status === 'Rejected' && (typeof rejectionReason !== 'string' || rejectionReason.trim().length < 10)) {
    return res.status(400).json({ message: 'A rejection reason of at least 10 characters is required.' });
  }
  const db = req.app.locals.db;
  const previous = await db.collection('initiatives').findOne({ id: req.params.id });
  if (!previous) return res.status(404).json({ message: 'Initiative not found.' });
  if (previous.deleted) {
    return res.status(409).json({ message: 'Deleted proposals cannot be updated.' });
  }
  if (previous.status === 'Withdrawn') {
    return res.status(409).json({ message: 'Withdrawn proposals cannot be updated.' });
  }
  if (status === 'Completed' && previous.status !== 'Completed') {
    return res.status(409).json({ message: 'Submit completion evidence and use the verification workflow before completing an initiative.' });
  }
  if (status === 'Awaiting Verification' && (typeof completionDescription !== 'string' || completionDescription.trim().length < 10)) {
    return res.status(400).json({ message: 'Provide a completion description of at least 10 characters before requesting verification.' });
  }
  const statusChanged = previous.status !== status;
  if (status === 'Awaiting Verification' && !statusChanged) {
    const pendingEvidence = await db.collection('verifications').findOne({
      item_id: previous.id,
      item_type: 'initiative',
      decision: 'pending',
    });
    if (!pendingEvidence) return res.status(409).json({ message: 'This initiative is awaiting verification but has no pending evidence record.' });
  }
  if (status === 'Awaiting Verification' && statusChanged) {
    const pendingEvidence = await db.collection('verifications').findOne({
      item_id: previous.id,
      item_type: 'initiative',
      decision: 'pending',
    });
    if (pendingEvidence) return res.status(409).json({ message: 'This initiative already has completion evidence awaiting verification.' });
  }
  const now = new Date();
  const isImplementationUpdate = !['Pending Approval', 'Submitted', 'Under Panchayat Review'].includes(previous.status)
    || ['In Progress', 'Awaiting Verification', 'Completed'].includes(status);
  const historyField = isImplementationUpdate ? 'implementation_updates' : 'approval_history';
  const history = Array.isArray(previous[historyField]) ? previous[historyField] : [];
  history.push({ status, at: now.toISOString(), by: req.user.name, note: comments || undefined });
  const updateResult = await db.collection('initiatives').updateOne(
    { id: req.params.id, status: previous.status, deleted: { $ne: true } },
    { $set: {
    status,
    panchayat_comments: comments || previous.panchayat_comments,
    rejection_reason: status === 'Rejected' ? rejectionReason.trim() : previous.status === 'Rejected' ? null : previous.rejection_reason,
    coordinator: coordinator || previous.coordinator || null,
    [historyField]: history,
    ...(typeof completionDescription === 'string' && completionDescription.trim() ? { completion_description: completionDescription.trim() } : {}),
    ...(typeof evidenceUrl === 'string' ? { completion_evidence_url: evidenceUrl.trim() || null } : {}),
    updated_at: now.toISOString(),
    updatedAt: now,
    } },
  );
  if (!updateResult.matchedCount) {
    return res.status(409).json({ message: 'This initiative changed before the decision could be saved. Refresh and try again.' });
  }
  if (status === 'Awaiting Verification' && statusChanged) {
    await db.collection('verifications').insertOne({
      id: randomUUID(),
      item_id: previous.id,
      item_type: 'initiative',
      submitted_by: req.user.id,
      verified_by: null,
      evidence_url: typeof evidenceUrl === 'string' ? evidenceUrl.trim() || null : null,
      description: completionDescription.trim(),
      decision: 'pending',
      remarks: null,
      created_at: now.toISOString(),
      verified_at: null,
    });
  }
  await db.collection('notifications').insertOne({ id: randomUUID(), userId: previous.proposed_by, recipient_id: previous.proposed_by, title: 'Initiative status updated', message: `Your initiative "${previous.title}" is now ${status}.`, type: 'initiative_status', notification_type: 'initiative_status', related_item_id: previous.id, read: false, is_read: false, createdAt: now, created_at: now.toISOString() });
  await db.collection('audit_logs').insertOne({
    id: randomUUID(), actorId: req.user.id, action: 'INITIATIVE_STATUS_UPDATED',
    entityType: 'initiative', entityId: previous.id,
    previousValue: previous.status, newValue: status,
    reason: comments || rejectionReason || '', createdAt: now,
  });
  const initiative = await db.collection('initiatives').findOne({ id: req.params.id });
  res.json({ initiative });
}

export async function joinInitiative(req, res) {
  const db = req.app.locals.db;
  const initiative = await db.collection('initiatives').findOne({ id: req.params.id });
  if (!initiative) return res.status(404).json({ message: 'Initiative not found.' });
  if (!['Seeking Community Participation', 'Ready for Implementation', 'In Progress'].includes(initiative.status)) {
    return res.status(409).json({ message: 'This initiative is not currently accepting participants.' });
  }
  const existing = await db.collection('participations').findOne({ initiative_id: req.params.id, citizen_id: req.user.id });
  if (existing) return res.status(409).json({ message: 'You have already joined this initiative.' });
  const participation = { id: randomUUID(), initiative_id: req.params.id, citizen_id: req.user.id, contribution_type: req.body.contribution_type || 'volunteer_time', contribution_description: req.body.contribution_description || '', status: 'pending', verification_status: 'not_submitted', points_awarded: 0, created_at: new Date().toISOString() };
  await db.collection('participations').insertOne(participation);
  res.status(201).json({ participation });
}
