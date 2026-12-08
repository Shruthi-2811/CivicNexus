
import { randomUUID } from 'crypto';
import { ObjectId } from 'mongodb';
import { calculatePriority } from '../services/prioritizationService.js';
import { similarity } from '../services/duplicateDetectionService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Submit a new grievance
export async function createGrievance(req, res) {
  try {
    const db = req.app.locals.db;
    const user = req.user;

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.',
      });
    }

    const {
      title,
      description,
      category,
      suggested_category,
      priority_suggestion,
      village,
      ward,
      location,
      latitude,
      longitude,
      image_url,
      is_anonymous,
    } = req.body;

    if (
      !title ||
      !description ||
      !category ||
      !village ||
      !location
    ) {
      return res.status(400).json({
        message: 'Please provide all required grievance details.',
      });
    }

    const now = new Date().toISOString();

    const grievance = {
      id: randomUUID(),
      complaint_id: `CN-${Date.now()}`,
      citizen_id: user.id,

      title,
      description,
      category,
      suggested_category: suggested_category || null,
      priority_suggestion: priority_suggestion || null,

      village,
      ward: ward || null,
      location,

      latitude: latitude ?? null,
      longitude: longitude ?? null,

      image_url: image_url || null,
      is_anonymous: Boolean(is_anonymous),
      severity: req.body.severity || 'Medium',
      peopleAffected: Number(req.body.peopleAffected) || 0,
      healthSafetyImpact: Number(req.body.healthSafetyImpact) || 0,
      vulnerablePopulationImpact: Number(req.body.vulnerablePopulationImpact) || 0,
      recurrenceCount: Number(req.body.recurrenceCount) || 0,

      assigned_to: null,
      department: null,

      status: 'Submitted',
      official_remarks: null,
      resolution_evidence_url: null,
      resolution_description: null,
      feedback_rating: null,
      feedback_comment: null,

      status_history: [
        {
          status: 'Submitted',
          at: now,
          by: user.name || 'Citizen',
        },
      ],

      created_at: now,
      updated_at: now,
    };

    const priority = calculatePriority({
      ...grievance,
      createdAt: now,
    });
    Object.assign(grievance, priority);
    grievance.priorityReasons = priority.reasons;

    await db.collection('grievances').insertOne(grievance);

    // Create a notification for the citizen
    await db.collection('notifications').insertOne({
      id: randomUUID(),
      recipient_id: user.id,
      title: 'Grievance submitted',
      message: `Your complaint "${title}" has been submitted and is now awaiting Panchayat review.`,
      notification_type: 'grievance_submitted',
      related_item_id: grievance.id,
      is_read: false,
      created_at: now,
    });

    return res.status(201).json({
      message: 'Grievance submitted successfully.',
      grievance,
    });

  } catch (error) {
    console.error('Create grievance error:', error);

    return res.status(500).json({
      message: 'Unable to submit grievance.',
    });
  }
}

// Find possible duplicate grievances in the same village
export async function findDuplicateGrievances(req, res) {
  try {
    const db = req.app.locals.db;

    const village = req.query.village;
    const title = req.query.title;
    const description = req.query.description || '';
    const category = req.query.category;

    if (!village || !title) {
      return res.status(400).json({
        message: 'Village and title are required.',
      });
    }

    const candidates = await db.collection('grievances')
      .find({ village: { $regex: `^${escapeRegex(village)}$`, $options: 'i' }, status: { $nin: ['Resolved', 'Rejected', 'Withdrawn'] } })
      .project({
        _id: 0,
        id: 1,
        complaint_id: 1,
        title: 1,
        description: 1,
        category: 1,
        location: 1,
        created_at: 1,
      })
      .toArray();

    const threshold = 0.45;
    const duplicates = candidates
      .map((item) => {
        const textScore = similarity(`${title} ${description}`, `${item.title} ${item.description || ''}`);
        const categoryScore = category && item.category?.toLowerCase() === category.toLowerCase() ? 1 : 0;
        const matchScore = Math.round((textScore * 0.65 + categoryScore * 0.35) * 100);
        return { ...item, matchScore };
      })
      .filter((item) => item.matchScore >= threshold * 100)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 3);

    return res.status(200).json({
      duplicates,
    });

  } catch (error) {
    console.error('Find duplicates error:', error);

    return res.status(500).json({
      message: 'Unable to check duplicate grievances.',
    });
  }
}

export async function getMyGrievances(req, res) {
  const db = req.app.locals.db;
  const items = await db.collection('grievances')
    .find({ citizen_id: req.user.id, status: { $ne: 'Withdrawn' } })
    .sort({ created_at: -1 })
    .toArray();
  res.json({ grievances: items });
}

export async function getGrievances(req, res) {
  const db = req.app.locals.db;
  const { status, category, village, ward } = req.query;
  const filter = { status: { $ne: 'Withdrawn' } };
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (village) filter.village = village;
  if (ward) filter.ward = ward;
  if (req.user.role === 'citizen') filter.citizen_id = req.user.id;

  const items = await db.collection('grievances')
    .find(filter)
    .sort({ priorityScore: -1, created_at: -1 })
    .toArray();
  res.json({ grievances: items });
}

export async function withdrawGrievance(req, res) {
  const db = req.app.locals.db;
  const user = req.user;

  if (!db) return res.status(500).json({ message: 'Database is not available.' });
  if (!user?.id) return res.status(401).json({ message: 'Please login before withdrawing a grievance.' });
  if (user.role !== 'citizen') return res.status(403).json({ message: 'Only citizens can withdraw grievances.' });

  const grievance = await db.collection('grievances').findOne({ id: req.params.id });
  if (!grievance) return res.status(404).json({ message: 'Grievance not found.' });
  if (grievance.citizen_id !== user.id) {
    return res.status(403).json({ message: 'You can only withdraw your own grievances.' });
  }

  const eligibleStatuses = ['Submitted', 'Pending'];
  const assignmentFields = ['assigned_to', 'assignedResolverId', 'assignedDepartment', 'department'];
  const isUnassigned = assignmentFields.every((field) => (
    grievance[field] == null || grievance[field] === ''
  ));
  if (!eligibleStatuses.includes(grievance.status) || !isUnassigned) {
    return res.status(409).json({
      message: 'Only unassigned grievances in Submitted or Pending status can be withdrawn.',
    });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const note = 'Withdrawn by citizen.';
  const history = Array.isArray(grievance.status_history) ? grievance.status_history : [];
  history.push({ status: 'Withdrawn', at: nowIso, by: user.name || 'Citizen', note });

  const unassignedConditions = assignmentFields.map((field) => ({
    $or: [
      { [field]: null },
      { [field]: { $exists: false } },
      { [field]: '' },
    ],
  }));
  const result = await db.collection('grievances').updateOne(
    {
      id: grievance.id,
      citizen_id: user.id,
      status: { $in: eligibleStatuses },
      $and: unassignedConditions,
    },
    {
      $set: {
        status: 'Withdrawn',
        withdrawn_at: nowIso,
        status_history: history,
        updated_at: nowIso,
      },
    },
  );
  if (!result.matchedCount) {
    return res.status(409).json({
      message: 'This grievance can no longer be withdrawn because its status or assignment changed.',
    });
  }

  await db.collection('status_history').insertOne({
    grievanceId: grievance.id,
    previousStatus: grievance.status,
    newStatus: 'Withdrawn',
    changedBy: user.id,
    note,
    createdAt: now,
  });
  await db.collection('audit_logs').insertOne({
    id: randomUUID(),
    actorId: user.id,
    action: 'GRIEVANCE_WITHDRAWN',
    entityType: 'grievance',
    entityId: grievance.id,
    previousValue: { status: grievance.status },
    newValue: { status: 'Withdrawn' },
    reason: note,
    createdAt: now,
  });

  const updatedGrievance = await db.collection('grievances').findOne({ id: grievance.id });
  return res.json({ message: 'Grievance withdrawn successfully.', grievance: updatedGrievance });
}

export async function getGrievance(req, res) {
  const db = req.app.locals.db;
  const item = await db.collection('grievances').findOne({ id: req.params.id });
  if (!item) return res.status(404).json({ message: 'Grievance not found.' });
  if (req.user.role === 'citizen' && item.citizen_id !== req.user.id) {
    return res.status(403).json({ message: 'You can only view your own grievances.' });
  }
  if (!['citizen', 'panchayat_official'].includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have permission to view grievance details.' });
  }
  res.json({ grievance: item });
}

export async function updateGrievanceStatus(req, res) {
  const db = req.app.locals.db;
  const { status, assignedDepartment, assignedTo, note, resolutionDescription, resolutionEvidenceUrl } = req.body;
  const allowed = ['Submitted', 'Under Review', 'Accepted', 'Assigned', 'In Progress', 'Awaiting Verification', 'Resolved', 'Rejected', 'Reopened'];
  if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid grievance status.' });
  if (status === 'Rejected' && !String(note || '').trim()) {
    return res.status(400).json({ message: 'A reason is required when rejecting a grievance.' });
  }
  if (status === 'Awaiting Verification' && (typeof resolutionDescription !== 'string' || resolutionDescription.trim().length < 10)) {
    return res.status(400).json({ message: 'Provide a completion description of at least 10 characters before requesting verification.' });
  }

  const previous = await db.collection('grievances').findOne({ id: req.params.id });
  if (!previous) return res.status(404).json({ message: 'Grievance not found.' });
  if (previous.status === 'Withdrawn') {
    return res.status(409).json({ message: 'Withdrawn grievances cannot be updated.' });
  }
  if (status === 'Resolved' && previous.status !== 'Resolved') {
    return res.status(409).json({ message: 'Submit completion evidence and use the verification workflow before resolving a grievance.' });
  }

  const now = new Date();
  const history = Array.isArray(previous.status_history) ? previous.status_history : [];
  const assignmentChanged = (assignedTo ?? previous.assigned_to ?? null) !== (previous.assigned_to ?? null)
    || (assignedDepartment ?? previous.department ?? null) !== (previous.department ?? null);
  const statusChanged = status !== previous.status;
  if (status === 'Awaiting Verification' && !statusChanged) {
    const pendingEvidence = await db.collection('verifications').findOne({
      item_id: previous.id,
      item_type: 'grievance',
      decision: 'pending',
    });
    if (!pendingEvidence) {
      return res.status(409).json({ message: 'This grievance is awaiting verification but has no pending evidence record.' });
    }
  }
  if (status === 'Awaiting Verification' && statusChanged) {
    const pendingEvidence = await db.collection('verifications').findOne({
      item_id: previous.id,
      item_type: 'grievance',
      decision: 'pending',
    });
    if (pendingEvidence) return res.status(409).json({ message: 'This grievance already has completion evidence awaiting verification.' });
  }
  if (statusChanged || assignmentChanged) {
    history.push({ status, at: now.toISOString(), by: req.user.name, note });
  }
  const previousResolverId = previous.assignedResolverId;
  const resolverFilter = previousResolverId && ObjectId.isValid(previousResolverId)
    ? { $or: [{ id: previousResolverId }, { _id: new ObjectId(previousResolverId) }] }
    : { id: previousResolverId };
  if (status === 'Resolved' && previous.status !== 'Resolved' && previousResolverId) {
    const resolver = await db.collection('resolvers').findOne(resolverFilter);
    if (resolver) {
      await db.collection('resolvers').updateOne({ _id: resolver._id }, {
        $set: { currentWorkload: Math.max(0, (Number(resolver.currentWorkload) || 0) - 1) },
        $inc: { previousResolvedCount: 1 },
      });
    }
  } else if (status === 'Reopened' && previous.status === 'Resolved' && previousResolverId) {
    const resolver = await db.collection('resolvers').findOne(resolverFilter);
    if (resolver) await db.collection('resolvers').updateOne({ _id: resolver._id }, { $inc: { currentWorkload: 1 } });
  }
  await db.collection('grievances').updateOne(
    { id: req.params.id },
    {
      $set: {
        status,
        assignedResolverId: previous.assignedResolverId || null,
        assignedDepartment: assignedDepartment || previous.assignedDepartment || null,
        assigned_to: assignedTo || assignedDepartment || previous.assigned_to || null,
        department: assignedDepartment || previous.department || null,
        official_remarks: note || previous.official_remarks,
        ...(typeof resolutionDescription === 'string' ? { resolution_description: resolutionDescription.trim() } : {}),
        ...(typeof resolutionEvidenceUrl === 'string' ? { resolution_evidence_url: resolutionEvidenceUrl.trim() || null } : {}),
        status_history: history,
        updated_at: now.toISOString(),
        ...(status === 'Resolved' ? { resolvedAt: now, resolved_at: now.toISOString() } : {}),
      },
    },
  );
  if (status === 'Awaiting Verification' && statusChanged) {
    await db.collection('verifications').insertOne({
      id: randomUUID(),
      item_id: previous.id,
      item_type: 'grievance',
      submitted_by: req.user.id,
      verified_by: null,
      evidence_url: typeof resolutionEvidenceUrl === 'string' ? resolutionEvidenceUrl.trim() || null : null,
      description: resolutionDescription.trim(),
      decision: 'pending',
      remarks: null,
      created_at: now.toISOString(),
      verified_at: null,
    });
  }
  if (statusChanged) {
    await db.collection('status_history').insertOne({
      grievanceId: req.params.id,
      previousStatus: previous.status,
      newStatus: status,
      changedBy: req.user.id,
      note: note || '',
      createdAt: now,
    });
  }
  if (statusChanged || assignmentChanged) {
    await db.collection('notifications').insertOne({
      id: randomUUID(),
      userId: previous.citizen_id,
      recipient_id: previous.citizen_id,
      title: `Grievance ${previous.complaint_id} updated`,
      message: statusChanged
        ? `Status changed to ${status}${note ? `: ${note}` : '.'}`
        : `Your grievance assignment was updated${note ? `: ${note}` : '.'}`,
      type: 'status_updated',
      notification_type: 'grievance_status',
      related_item_id: previous.id,
      read: false,
      is_read: false,
      createdAt: now,
      created_at: now.toISOString(),
    });
  }
  if (statusChanged || assignmentChanged) {
    await db.collection('audit_logs').insertOne({
      id: randomUUID(),
      actorId: req.user.id,
      action: statusChanged ? 'GRIEVANCE_STATUS_UPDATED' : 'GRIEVANCE_ASSIGNMENT_UPDATED',
      entityType: 'grievance',
      entityId: previous.id,
      previousValue: { status: previous.status, assignedTo: previous.assigned_to || null },
      newValue: { status, assignedTo: assignedTo || assignedDepartment || previous.assigned_to || null },
      reason: note || '',
      createdAt: now,
    });
  }
  const grievance = await db.collection('grievances').findOne({ id: req.params.id });
  res.json({ grievance });
}

export async function submitGrievanceFeedback(req, res) {
  const { rating, comment } = req.body;
  if (!['satisfied', 'not_satisfied'].includes(rating)) {
    return res.status(400).json({ message: 'Select a valid feedback rating.' });
  }
  if (comment != null && (typeof comment !== 'string' || comment.length > 2000)) {
    return res.status(400).json({ message: 'Feedback comments must be 2,000 characters or fewer.' });
  }

  const db = req.app.locals.db;
  const grievance = await db.collection('grievances').findOne({ id: req.params.id });
  if (!grievance) return res.status(404).json({ message: 'Grievance not found.' });
  if (grievance.citizen_id !== req.user.id) return res.status(403).json({ message: 'You can only leave feedback on your own grievance.' });
  if (grievance.status !== 'Resolved') return res.status(409).json({ message: 'Feedback is available after a grievance is resolved.' });
  if (grievance.feedback_rating) return res.status(409).json({ message: 'Feedback has already been submitted for this grievance.' });

  const now = new Date();
  await db.collection('grievances').updateOne({ id: grievance.id }, {
    $set: { feedback_rating: rating, feedback_comment: comment?.trim() || null, feedback_submitted_at: now, updated_at: now.toISOString() },
  });
  await db.collection('audit_logs').insertOne({
    id: randomUUID(), actorId: req.user.id, action: 'GRIEVANCE_FEEDBACK_SUBMITTED',
    entityType: 'grievance', entityId: grievance.id, newValue: { rating }, createdAt: now,
  });
  res.json({ message: 'Feedback submitted.', feedback_rating: rating, feedback_comment: comment?.trim() || null });
}

export async function requestGrievanceReopen(req, res) {
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  if (reason.length < 10 || reason.length > 2000) {
    return res.status(400).json({ message: 'The reopening reason must be between 10 and 2,000 characters.' });
  }
  const db = req.app.locals.db;
  const grievance = await db.collection('grievances').findOne({ id: req.params.id });
  if (!grievance) return res.status(404).json({ message: 'Grievance not found.' });
  if (grievance.citizen_id !== req.user.id) return res.status(403).json({ message: 'You can only reopen your own grievance.' });
  if (grievance.status !== 'Resolved' || grievance.feedback_rating !== 'not_satisfied') {
    return res.status(409).json({ message: 'A grievance can be reopened after resolution when feedback reports an unsatisfactory outcome.' });
  }

  const now = new Date();
  const history = Array.isArray(grievance.status_history) ? grievance.status_history : [];
  history.push({ status: 'Reopened', at: now.toISOString(), by: req.user.name, note: reason });
  await db.collection('grievances').updateOne({ id: grievance.id }, {
    $set: { status: 'Reopened', status_history: history, reopen_reason: reason, updated_at: now.toISOString() },
  });
  if (grievance.assignedResolverId) {
    const resolverFilter = ObjectId.isValid(grievance.assignedResolverId)
      ? { $or: [{ id: grievance.assignedResolverId }, { _id: new ObjectId(grievance.assignedResolverId) }] }
      : { id: grievance.assignedResolverId };
    const resolver = await db.collection('resolvers').findOne(resolverFilter);
    if (resolver) await db.collection('resolvers').updateOne({ _id: resolver._id }, { $inc: { currentWorkload: 1 } });
  }
  await db.collection('status_history').insertOne({
    grievanceId: grievance.id, previousStatus: grievance.status, newStatus: 'Reopened',
    changedBy: req.user.id, note: reason, createdAt: now,
  });
  await db.collection('notifications').insertOne({
    id: randomUUID(), recipient_id: req.user.id, userId: req.user.id,
    title: `Reopening requested for ${grievance.complaint_id}`,
    message: 'Your request to reopen this grievance has been recorded for Panchayat review.',
    notification_type: 'grievance_reopened', related_item_id: grievance.id, is_read: false, created_at: now.toISOString(),
  });
  await db.collection('audit_logs').insertOne({
    id: randomUUID(), actorId: req.user.id, action: 'GRIEVANCE_REOPEN_REQUESTED',
    entityType: 'grievance', entityId: grievance.id, reason, createdAt: now,
  });
  res.json({ message: 'Reopening request submitted.' });
}
