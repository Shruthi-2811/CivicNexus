import { randomUUID } from 'crypto';
import { mkdir } from 'fs/promises';
import path from 'path';
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import { ObjectId } from 'mongodb';

const defaultData = { collections: {} };

function normalize(value) {
  if (value && typeof value.toHexString === 'function') return value.toHexString();
  return value;
}

function equal(left, right) {
  return JSON.stringify(normalize(left)) === JSON.stringify(normalize(right));
}

function valueAtPath(value, key) {
  return key.split('.').reduce((current, segment) => current?.[segment], value);
}

function matchesValue(actual, expected, options = '') {
  if (expected && typeof expected.toHexString === 'function') return equal(actual, expected);
  if (expected instanceof RegExp) return expected.test(String(actual ?? ''));
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    if ('$in' in expected) return expected.$in.some((item) => Array.isArray(actual) ? actual.some((entry) => equal(entry, item)) : equal(actual, item));
    if ('$nin' in expected) return !expected.$nin.some((item) => Array.isArray(actual) ? actual.some((entry) => equal(entry, item)) : equal(actual, item));
    if ('$ne' in expected) return !equal(actual, expected.$ne);
    if ('$exists' in expected) return expected.$exists ? actual !== undefined : actual === undefined;
    if ('$gt' in expected) return actual > expected.$gt;
    if ('$gte' in expected) return actual >= expected.$gte;
    if ('$lt' in expected) return actual < expected.$lt;
    if ('$lte' in expected) return actual <= expected.$lte;
    if ('$type' in expected) {
      const actualType = actual === null ? 'null' : Array.isArray(actual) ? 'array' : typeof actual;
      return actualType === expected.$type;
    }
    if ('$regex' in expected) {
      const regex = new RegExp(expected.$regex, expected.$options || options);
      return regex.test(String(actual ?? ''));
    }
    return Object.entries(expected).every(([key, value]) => matchesValue(actual?.[key], value));
  }
  if (Array.isArray(actual)) return actual.some((item) => equal(item, expected));
  return equal(actual, expected);
}

function matches(document, filter = {}) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === '$or') return expected.some((condition) => matches(document, condition));
    if (key === '$and') return expected.every((condition) => matches(document, condition));
    return matchesValue(valueAtPath(document, key), expected);
  });
}

function applyProjection(document, projection) {
  if (!projection) return structuredClone(document);
  const entries = Object.entries(projection);
  const inclusions = entries.filter(([, enabled]) => Boolean(enabled)).map(([key]) => key);
  if (inclusions.length) {
    const result = {};
    for (const key of inclusions) {
      const value = valueAtPath(document, key);
      if (value !== undefined) result[key] = structuredClone(value);
    }
    if (projection._id !== 0 && document._id !== undefined) result._id = structuredClone(document._id);
    return result;
  }
  const result = structuredClone(document);
  for (const [key, enabled] of entries) if (!enabled) delete result[key];
  return result;
}

class LocalCursor {
  constructor(documents) {
    this.documents = documents;
    this.limitValue = Infinity;
    this.sortFields = null;
    this.projection = null;
  }

  sort(fields) {
    this.sortFields = fields;
    return this;
  }

  limit(count) {
    this.limitValue = Math.max(0, Number(count) || 0);
    return this;
  }

  project(projection) {
    this.projection = projection;
    return this;
  }

  async toArray() {
    let rows = [...this.documents];
    if (this.sortFields) {
      rows.sort((left, right) => {
        for (const [field, direction] of Object.entries(this.sortFields)) {
          const a = valueAtPath(left, field);
          const b = valueAtPath(right, field);
          if (equal(a, b)) continue;
          if (a == null) return -1 * direction;
          if (b == null) return 1 * direction;
          const compared = a instanceof Date && b instanceof Date ? a.getTime() - b.getTime() : String(a).localeCompare(String(b), undefined, { numeric: true });
          if (compared) return compared * direction;
        }
        return 0;
      });
    }
    return rows.slice(0, this.limitValue).map((document) => applyProjection(document, this.projection));
  }
}

class LocalCollection {
  constructor(database, name) {
    this.database = database;
    this.name = name;
    this.uniqueFields = [];
  }

  get documents() {
    this.database.data.collections[this.name] ||= [];
    return this.database.data.collections[this.name];
  }

  async createIndexes(indexes) {
    this.uniqueFields = indexes
      .filter((index) => index.unique)
      .map((index) => ({
        fields: Object.keys(index.key),
        partialFilterExpression: index.partialFilterExpression,
      }));
    return indexes.map((index) => ({ name: index.name || Object.keys(index.key).join('_') }));
  }

  find(filter = {}) {
    return new LocalCursor(this.documents.filter((document) => matches(document, filter)));
  }

  async findOne(filter = {}, options = {}) {
    const document = this.documents.find((item) => matches(item, filter));
    return document ? applyProjection(document, options.projection) : null;
  }

  async insertOne(document) {
    const newDocument = structuredClone(document);
    const insertedId = newDocument._id ? normalize(newDocument._id) : new ObjectId().toHexString();
    newDocument._id = insertedId;
    for (const { fields, partialFilterExpression } of this.uniqueFields) {
      if (partialFilterExpression && !matches(newDocument, partialFilterExpression)) continue;
      const values = fields.map((field) => valueAtPath(newDocument, field));
      if (values.every((value) => value !== undefined && value !== null) && this.documents.some((item) =>
        (!partialFilterExpression || matches(item, partialFilterExpression)) &&
        fields.every((field, index) => equal(valueAtPath(item, field), values[index]))
      )) {
        const error = new Error(`Duplicate value for unique fields "${fields.join(', ')}".`);
        error.code = 11000;
        throw error;
      }
    }
    await this.database.update(() => {
      this.documents.push(newDocument);
    });
    return { acknowledged: true, insertedId };
  }

  async insertMany(documents) {
    const insertedIds = {};
    for (const [index, document] of documents.entries()) {
      const result = await this.insertOne(document);
      insertedIds[index] = result.insertedId;
    }
    return { acknowledged: true, insertedCount: documents.length, insertedIds };
  }

  async updateOne(filter, update) {
    const document = this.documents.find((item) => matches(item, filter));
    if (!document) return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
    await this.database.update(() => this.applyUpdate(document, update));
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
  }

  async updateMany(filter, update) {
    const documents = this.documents.filter((item) => matches(item, filter));
    if (documents.length) await this.database.update(() => documents.forEach((item) => this.applyUpdate(item, update)));
    return { acknowledged: true, matchedCount: documents.length, modifiedCount: documents.length };
  }

  async deleteMany(filter) {
    const before = this.documents.length;
    await this.database.update(() => {
      this.database.data.collections[this.name] = this.documents.filter((item) => !matches(item, filter));
    });
    return { acknowledged: true, deletedCount: before - this.documents.length };
  }

  applyUpdate(document, update) {
    const fields = Object.keys(update).some((key) => key.startsWith('$')) ? update : { $set: update };
    for (const [field, value] of Object.entries(fields.$set || {})) document[field] = structuredClone(value);
    for (const [field, value] of Object.entries(fields.$inc || {})) document[field] = (Number(document[field]) || 0) + Number(value);
    for (const [field, value] of Object.entries(fields.$push || {})) {
      document[field] ||= [];
      document[field].push(structuredClone(value));
    }
    for (const [field, value] of Object.entries(fields.$addToSet || {})) {
      document[field] ||= [];
      if (!document[field].some((item) => equal(item, value))) document[field].push(structuredClone(value));
    }
    for (const field of Object.keys(fields.$unset || {})) delete document[field];
  }
}

export async function connectToLocalDB(fileName = process.env.CIVICNEXUS_DATA_FILE || path.resolve('data', 'civicnexus.json')) {
  await mkdir(path.dirname(fileName), { recursive: true });
  const adapter = new JSONFile(fileName);
  const lowdb = new Low(adapter, defaultData);
  await lowdb.read();
  if (!lowdb.data || typeof lowdb.data !== 'object' || Array.isArray(lowdb.data)) {
    throw new Error(`Local database at ${fileName} must contain a JSON object.`);
  }
  lowdb.data.collections ||= {};
  await lowdb.write();

  const collections = new Map();
  let writeQueue = Promise.resolve();
  const database = {
    data: lowdb.data,
    collection(name) {
      if (!collections.has(name)) collections.set(name, new LocalCollection(database, name));
      database.data.collections[name] ||= [];
      return collections.get(name);
    },
    update(mutator) {
      const nextWrite = writeQueue.then(async () => {
        mutator();
        await lowdb.write();
      });
      writeQueue = nextWrite.catch(() => {});
      return nextWrite;
    },
    async close() {
      await writeQueue;
    },
    createId() {
      return randomUUID();
    },
  };
  return database;
}
