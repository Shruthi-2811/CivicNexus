import express from 'express';
import { randomUUID } from 'crypto';
import { ObjectId } from 'mongodb';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();
const allowedCollections = new Set([
  'grievances',
  'initiatives',
  'participations',
  'support_offers',
  'notifications',
  'reward_transactions',
  'rewards',
  'verifications',
  'resolvers',
  'profiles',
]);
const collectionName = (name) => name === 'profiles' ? 'users' : name;
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const filterableFields = new Set([
  'id', 'status', 'category', 'village', 'ward', 'citizen_id', 'initiative_id',
  'organisation_id', 'recipient_id', 'userId', 'decision', 'item_id', 'item_type',
  'verification_status', 'support_type', 'proposed_by', 'village__like',
]);
const sortableFields = new Set(['created_at', 'updated_at', 'priorityScore', 'status', 'title', 'name']);

router.use(verifyToken);

router.get('/:collection', async (req, res) => {
  const resource = req.params.collection;
  if (!allowedCollections.has(resource)) return res.status(404).json({ message: 'Collection not found.' });
  if (req.user.role === 'panchayat_official'
    && req.user.verification_status !== 'verified'
    && !['profiles', 'notifications'].includes(resource)) {
    return res.status(403).json({ message: 'Your Panchayat account must be verified before accessing administrative records.' });
  }
  if (resource === 'verifications' && (req.user.role !== 'panchayat_official' || req.user.verification_status !== 'verified')) {
    return res.status(403).json({ message: 'Only Panchayat officials can view verifications.' });
  }
  if (resource === 'grievances' && !['citizen', 'panchayat_official', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Grievance records are restricted to citizens, Panchayat officials and administrators.' });
  }
  if (resource === 'participations' && !['citizen', 'panchayat_official'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Participation records are restricted to citizens and Panchayat officials.' });
  }
  if (resource === 'support_offers' && !['ngo', 'panchayat_official'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Support offers are restricted to NGOs and Panchayat officials.' });
  }
  if (resource === 'support_offers' && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your account must be verified to access support offers.' });
  }
  if (['rewards', 'reward_transactions'].includes(resource) && !['citizen', 'panchayat_official'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Reward records are restricted to citizens and Panchayat officials.' });
  }

  const filter = {};
  for (const [key, value] of Object.entries(req.query)) {
    if (['limit', 'order', 'orderDirection', 'mine'].includes(key) || !filterableFields.has(key) || typeof value !== 'string') continue;
    if (key.endsWith('__like')) {
      filter[key.slice(0, -6)] = { $regex: escapeRegex(value), $options: 'i' };
    } else if (typeof value === 'string' && value.includes(',')) {
      filter[key] = { $in: value.split(',') };
    } else {
      filter[key] = value;
    }
  }

  if (resource === 'grievances' && !req.query.status && !req.query.id) {
    filter.status = { $ne: 'Withdrawn' };
  }
  if (resource === 'initiatives'
    && !(['panchayat_official', 'admin'].includes(req.user.role) && req.query.includeDeleted === 'true')) {
    filter.deleted = { $ne: true };
  }
  if (resource === 'grievances' && req.user.role === 'citizen') filter.citizen_id = req.user.id;
  if (resource === 'notifications') filter.$or = [{ userId: req.user.id }, { recipient_id: req.user.id }];
  if (resource === 'participations' && req.user.role === 'citizen') filter.citizen_id = req.user.id;
  if (resource === 'support_offers' && req.user.role === 'ngo') filter.organisation_id = req.user.id;
  if (resource === 'reward_transactions' && req.user.role === 'citizen') filter.citizen_id = req.user.id;
  if (resource === 'rewards' && req.user.role === 'citizen') filter.userId = req.user.id;
  if (resource === 'profiles') {
    delete filter.id;
    filter._id = ObjectId.isValid(req.user.id) ? new ObjectId(req.user.id) : req.user.id;
  }
  if (resource === 'initiatives' && !['panchayat_official', 'admin'].includes(req.user.role)) {
    const publicStatuses = ['Approved', 'Seeking Community Participation', 'Seeking NGO/CSR Support', 'Ready for Implementation', 'In Progress', 'Awaiting Verification', 'Completed'];
    const requestedStatuses = req.query.status ? String(req.query.status).split(',') : publicStatuses;
    const visibleStatuses = requestedStatuses.filter((status) => publicStatuses.includes(status));
    delete filter.status;
    if (req.user.role === 'citizen' && req.query.mine === 'true') {
      filter.$or = [
        { proposed_by: req.user.id },
        { status: { $in: visibleStatuses } },
      ];
    } else {
      filter.status = { $in: visibleStatuses };
    }
  }

  const limit = Math.max(1, Math.min(Number(req.query.limit) || 100, 500));
  const actualName = collectionName(resource);
  let cursor = req.app.locals.db.collection(actualName).find(filter).limit(limit);
  if (sortableFields.has(req.query.order)) {
    cursor = cursor.sort({ [req.query.order]: req.query.orderDirection === 'asc' ? 1 : -1 });
  }
  const items = await cursor.toArray();

  if (resource === 'profiles') {
    return res.json({
      data: items.map((item) => ({
        id: item._id?.toString(),
        full_name: item.name || item.fullName || '',
        email: item.email,
        phone: item.phone || null,
        role: item.role,
        village: item.village || null,
        ward: item.ward || null,
        panchayat: item.panchayat || null,
        district: item.district || null,
        state: item.state || null,
        organisation_name: item.organisationName || null,
        organisation_type: item.organisationType || null,
        designation: item.designation || null,
        verification_status: item.verification_status,
        created_at: item.createdAt,
      })),
    });
  }
  res.json({ data: items });
});

router.post('/:collection', async (req, res) => {
  const collection = req.params.collection;
  if (!allowedCollections.has(collection)) return res.status(404).json({ message: 'Collection not found.' });
  if (['grievances', 'initiatives', 'resolvers', 'profiles'].includes(collection)) {
    return res.status(403).json({ message: 'Use the dedicated endpoint for this resource.' });
  }
  if (collection === 'participations' && req.user.role !== 'citizen') {
    return res.status(403).json({ message: 'Only citizens can join initiatives.' });
  }
  if (collection === 'support_offers' && (req.user.role !== 'ngo' || req.user.verification_status !== 'verified')) {
    return res.status(403).json({ message: 'Only verified NGOs can submit support offers.' });
  }
  if (['reward_transactions', 'rewards', 'verifications', 'notifications'].includes(collection) && req.user.role !== 'panchayat_official') {
    return res.status(403).json({ message: 'Insufficient permissions.' });
  }
  if (['reward_transactions', 'rewards', 'verifications', 'notifications'].includes(collection) && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your account must be verified before this action.' });
  }
  if (collection === 'verifications' && req.user.role !== 'panchayat_official') {
    return res.status(403).json({ message: 'Only Panchayat officials can create verifications.' });
  }

  const now = new Date();
  const item = {
    ...req.body,
    id: randomUUID(),
    created_at: now.toISOString(),
  };
  if (collection === 'participations') {
    if (typeof req.body.initiative_id !== 'string' || !req.body.initiative_id
      || typeof req.body.contribution_description !== 'string'
      || req.body.contribution_description.trim().length < 10) {
      return res.status(400).json({ message: 'Select an initiative and describe your contribution in at least 10 characters.' });
    }
    const initiative = await req.app.locals.db.collection('initiatives').findOne({ id: req.body.initiative_id });
    const joinableStatuses = ['Seeking Community Participation', 'Ready for Implementation', 'In Progress'];
    if (!initiative || !joinableStatuses.includes(initiative.status)) {
      return res.status(409).json({ message: 'This initiative is not currently accepting participants.' });
    }
    const existing = await req.app.locals.db.collection('participations').findOne({
      initiative_id: initiative.id,
      citizen_id: req.user.id,
    });
    if (existing) return res.status(409).json({ message: 'You have already joined this initiative.' });
    item.citizen_id = req.user.id;
    item.status = 'pending';
    item.verification_status = 'not_submitted';
    item.points_awarded = 0;
    item.created_at = now.toISOString();
  } else if (collection === 'support_offers') {
    if (typeof req.body.initiative_id !== 'string' || !req.body.initiative_id
      || !req.body.description?.trim() || req.body.description.trim().length < 10
      || !req.body.proposed_contribution?.trim() || req.body.proposed_contribution.trim().length < 5
      || !req.body.contact_person?.trim() || req.body.contact_person.trim().length < 3) {
      return res.status(400).json({ message: 'Select an initiative and provide a description, contribution and contact person.' });
    }
    const initiative = await req.app.locals.db.collection('initiatives').findOne({ id: req.body.initiative_id });
    if (!initiative || !['Seeking NGO/CSR Support', 'Ready for Implementation', 'In Progress'].includes(initiative.status)) {
      return res.status(409).json({ message: 'This initiative is not currently accepting support offers.' });
    }
    item.organisation_id = req.user.id;
    item.status = 'Submitted';
    item.created_at = now.toISOString();
  } else if (collection === 'reward_transactions') {
    const points = Number(req.body.points);
    if (!Number.isInteger(points) || points < 1 || points > 500 || !req.body.citizen_id || !String(req.body.reason || '').trim()) {
      return res.status(400).json({ message: 'Reward transactions require a citizen, a reason and 1–500 whole points.' });
    }
    const citizen = await req.app.locals.db.collection('users').findOne({ _id: ObjectId.isValid(req.body.citizen_id) ? new ObjectId(req.body.citizen_id) : req.body.citizen_id });
    if (!citizen || citizen.role !== 'citizen') return res.status(404).json({ message: 'Citizen account not found.' });
    item.points = points;
    item.citizen_id = citizen._id.toString();
    item.approved_by = req.user.id;
    item.reason = String(req.body.reason).trim();
  } else if (collection === 'verifications') {
    if (!['grievance', 'initiative', 'participation'].includes(item.item_type) || typeof item.item_id !== 'string' || !item.item_id) {
      return res.status(400).json({ message: 'A valid item type and item ID are required for verification.' });
    }
    item.submitted_by = req.user.id;
    item.decision = 'pending';
    item.verified_by = null;
    item.verified_at = null;
    item.remarks = null;
  } else if (collection === 'notifications') {
    item.recipient_id = item.recipient_id || req.user.id;
  }
  await req.app.locals.db.collection(collection).insertOne(item);
  res.status(201).json({ data: item });
});

router.patch('/:collection/bulk', async (req, res) => {
  if (req.params.collection !== 'notifications') {
    return res.status(403).json({ message: 'Bulk updates are not available for this resource.' });
  }
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  if (!ids.length) return res.status(400).json({ message: 'At least one id is required.' });
  const patch = { ...(req.body.patch || {}), updated_at: new Date().toISOString() };
  if (Object.keys(patch).some((key) => !['is_read', 'read', 'updated_at'].includes(key))) {
    return res.status(400).json({ message: 'Only notification read status can be changed.' });
  }
  const result = await req.app.locals.db.collection('notifications').updateMany(
    { id: { $in: ids }, $or: [{ userId: req.user.id }, { recipient_id: req.user.id }] },
    { $set: patch },
  );
  res.json({ data: { updated: result.modifiedCount } });
});

router.patch('/:collection/:id', async (req, res) => {
  const resource = req.params.collection;
  if (!allowedCollections.has(resource)) return res.status(404).json({ message: 'Collection not found.' });

  if (resource === 'profiles') {
    if (req.params.id !== req.user.id) return res.status(403).json({ message: 'You can only update your own profile.' });
    const editableFields = {
      phone: 'phone',
      village: 'village',
      ward: 'ward',
      district: 'district',
      designation: 'designation',
      organisation_name: 'organisationName',
      organisation_type: 'organisationType',
    };
    const patch = {};
    for (const [input, output] of Object.entries(editableFields)) {
      if (Object.hasOwn(req.body, input)) patch[output] = req.body[input];
    }
    patch.updatedAt = new Date();
    const userId = ObjectId.isValid(req.user.id) ? new ObjectId(req.user.id) : req.user.id;
    await req.app.locals.db.collection('users').updateOne({ _id: userId }, { $set: patch });
    return res.json({ data: { id: req.user.id, ...patch } });
  }

  const collection = collectionName(resource);
  if (collection === 'grievances') {
    return res.status(403).json({ message: 'Use the dedicated grievance status, feedback, or reopening endpoint.' });
  }
  if (collection === 'initiatives') {
    return res.status(403).json({ message: 'Use the dedicated initiative status endpoint.' });
  }
  if (collection === 'participations' && req.user.role !== 'panchayat_official') {
    return res.status(403).json({ message: 'Only Panchayat officials can update participation.' });
  }
  if (['grievances', 'initiatives', 'participations'].includes(collection) && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your account must be verified before this action.' });
  }
  if (['reward_transactions', 'rewards', 'resolvers', 'verifications'].includes(collection)) {
    return res.status(403).json({ message: 'Use the dedicated endpoint for this resource.' });
  }
  if (collection === 'support_offers' && !['ngo', 'panchayat_official'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Insufficient permissions.' });
  }
  if (collection === 'support_offers' && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your account must be verified before this action.' });
  }

  const targetFilter = { id: req.params.id };
  if (collection === 'notifications') {
    targetFilter.$or = [{ userId: req.user.id }, { recipient_id: req.user.id }];
  }
  if (collection === 'support_offers' && req.user.role === 'ngo') {
    targetFilter.organisation_id = req.user.id;
  }
  const current = await req.app.locals.db.collection(collection).findOne(targetFilter);
  if (!current) return res.status(404).json({ message: 'Record not found.' });

  const patch = { ...req.body, updated_at: new Date().toISOString() };
  for (const key of ['_id', 'id', 'citizen_id', 'organisation_id', 'userId', 'recipient_id', 'password', 'passwordHash', 'role', 'verification_status']) {
    delete patch[key];
  }
  if (collection === 'support_offers' && req.user.role === 'ngo') {
    if (Object.keys(patch).some((key) => !['status', 'updated_at'].includes(key)) || patch.status !== 'Withdrawn') {
      return res.status(403).json({ message: 'NGOs may only withdraw their own support offers.' });
    }
    if (current.status !== 'Submitted') return res.status(409).json({ message: 'Only submitted support offers can be withdrawn.' });
  }
  if (collection === 'notifications') {
    const allowedNotificationFields = new Set(['is_read', 'read', 'updated_at']);
    if (Object.keys(patch).some((key) => !allowedNotificationFields.has(key))) {
      return res.status(400).json({ message: 'Only notification read status can be changed.' });
    }
  }
  await req.app.locals.db.collection(collection).updateOne(targetFilter, { $set: patch });
  const item = await req.app.locals.db.collection(collection).findOne(targetFilter);
  res.json({ data: item });
});

export default router;
