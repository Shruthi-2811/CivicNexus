import { randomUUID } from 'crypto';

const schemeStatuses = new Set(['Active', 'Inactive']);
const meetingStatuses = new Set(['Scheduled', 'Completed', 'Cancelled']);

function text(value, field, { required = false, min = 0, max = 2000 } = {}) {
  if (value === undefined || value === null) {
    return required ? { error: `${field} is required.` } : { value: '' };
  }
  if (typeof value !== 'string') return { error: `${field} must be text.` };
  const cleaned = value.trim();
  if (required && cleaned.length < min) {
    return { error: `${field} must contain at least ${min} characters.` };
  }
  if (cleaned.length > max) return { error: `${field} cannot exceed ${max} characters.` };
  return { value: cleaned };
}

function schemeInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'A scheme record is required.' };
  const fields = {
    title: text(body.title, 'Title', { required: true, min: 3, max: 120 }),
    department: text(body.department, 'Department', { required: true, min: 2, max: 120 }),
    village: text(body.village, 'Village', { max: 120 }),
    description: text(body.description, 'Description', { required: true, min: 10 }),
    eligibility: text(body.eligibility, 'Eligibility'),
    benefits: text(body.benefits, 'Benefits'),
    application_process: text(body.application_process, 'Application process'),
    official_url: text(body.official_url, 'Official website', { max: 500 }),
  };
  const invalid = Object.values(fields).find((field) => field.error);
  if (invalid) return invalid;

  const status = body.status === undefined ? 'Active' : body.status;
  if (!schemeStatuses.has(status)) return { error: 'Scheme status must be Active or Inactive.' };
  const officialUrl = fields.official_url.value;
  if (officialUrl) {
    try {
      if (!['http:', 'https:'].includes(new URL(officialUrl).protocol)) throw new Error();
    } catch {
      return { error: 'Provide a valid HTTP or HTTPS official website URL.' };
    }
  }

  return {
    value: Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value])),
    status,
  };
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function meetingInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'A meeting record is required.' };
  const fields = {
    title: text(body.title, 'Title', { required: true, min: 3, max: 120 }),
    meeting_date: text(body.meeting_date, 'Meeting date', { required: true, max: 10 }),
    meeting_time: text(body.meeting_time, 'Meeting time', { max: 5 }),
    venue: text(body.venue, 'Venue', { required: true, min: 3, max: 200 }),
    agenda: text(body.agenda, 'Agenda', { required: true, min: 10 }),
    minutes: text(body.minutes, 'Minutes'),
  };
  const invalid = Object.values(fields).find((field) => field.error);
  if (invalid) return invalid;
  if (!isValidDate(fields.meeting_date.value)) return { error: 'Provide a valid meeting date.' };
  if (fields.meeting_time.value && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.meeting_time.value)) {
    return { error: 'Meeting time must use 24-hour HH:MM format.' };
  }

  const status = body.status === undefined ? 'Scheduled' : body.status;
  if (!meetingStatuses.has(status)) {
    return { error: 'Meeting status must be Scheduled, Completed or Cancelled.' };
  }
  return {
    value: Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value])),
    status,
  };
}

async function list(req, res, collection, sort, filter = {}) {
  const items = await req.app.locals.db.collection(collection)
    .find(filter)
    .project({ created_by: 0 })
    .sort(sort)
    .toArray();
  res.json({ data: items });
}

async function create(req, res, collection, validate, resourceName) {
  const result = validate(req.body);
  if (result.error) return res.status(400).json({ message: result.error });

  const now = new Date().toISOString();
  const item = {
    ...result.value,
    status: result.status,
    id: randomUUID(),
    created_by: req.user.id,
    created_at: now,
    updated_at: now,
  };
  await req.app.locals.db.collection(collection).insertOne(item);
  return res.status(201).json({ data: item, message: `${resourceName} created successfully.` });
}

async function update(req, res, collection, validate, resourceName) {
  const dbCollection = req.app.locals.db.collection(collection);
  const existing = await dbCollection.findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ message: `${resourceName} not found.` });

  const result = validate(req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  await dbCollection.updateOne({ id: req.params.id }, {
    $set: { ...result.value, status: result.status, updated_at: new Date().toISOString() },
  });
  const item = await dbCollection.findOne({ id: req.params.id });
  return res.json({ data: item, message: `${resourceName} updated successfully.` });
}

export function listSchemes(req, res) {
  const filter = ['panchayat_official', 'admin'].includes(req.user.role) ? {} : { status: 'Active' };
  return list(req, res, 'schemes', { created_at: -1 }, filter);
}

export function createScheme(req, res) {
  return create(req, res, 'schemes', schemeInput, 'Scheme');
}

export function updateScheme(req, res) {
  return update(req, res, 'schemes', schemeInput, 'Scheme');
}

export function listMeetings(req, res) {
  return list(req, res, 'gram_sabha_meetings', { meeting_date: 1, meeting_time: 1 });
}

export function createMeeting(req, res) {
  return create(req, res, 'gram_sabha_meetings', meetingInput, 'Meeting');
}

export function updateMeeting(req, res) {
  return update(req, res, 'gram_sabha_meetings', meetingInput, 'Meeting');
}
