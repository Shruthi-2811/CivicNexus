import assert from 'node:assert/strict';
import test from 'node:test';
import { calculatePriority, loadPrioritizationConfig } from '../src/services/prioritizationService.js';
import { matchResolver } from '../src/services/resolverMatchingService.js';

test('prioritization deterministically scores factors and applies configurable weights and thresholds', () => {
  const config = loadPrioritizationConfig({
    PRIORITY_WEIGHT_SEVERITY: '100',
    PRIORITY_WEIGHT_PEOPLE_AFFECTED: '0',
    PRIORITY_WEIGHT_HEALTH_SAFETY: '0',
    PRIORITY_WEIGHT_DURATION: '0',
    PRIORITY_WEIGHT_VULNERABLE_POPULATION: '0',
    PRIORITY_WEIGHT_RECURRENCE: '0',
    PRIORITY_THRESHOLD_CRITICAL: '90',
    PRIORITY_THRESHOLD_HIGH: '70',
    PRIORITY_THRESHOLD_MEDIUM: '30',
  });
  const now = Date.parse('2026-01-10T00:00:00Z');
  const score = calculatePriority({
    severity: 'Critical',
    peopleAffected: 20,
    healthSafetyImpact: 3,
    vulnerablePopulationImpact: 2,
    recurrenceCount: 2,
    createdAt: '2026-01-01T00:00:00Z',
  }, config, now);

  assert.equal(score.priorityScore, 100);
  assert.equal(score.priorityLevel, 'Critical');
  assert.equal(score.priorityBreakdown.peopleAffected, 40);
  assert.ok(score.reasons.some((reason) => reason.includes('health or safety')));
});

test('resolver recommendations require expertise, coverage, availability, and spare workload', () => {
  const grievance = { category: 'Drinking Water', village: 'River Village', ward: '2' };
  const resolver = {
    supportedCategories: ['Drinking Water'],
    serviceVillages: ['River Village'],
    serviceWards: ['2'],
    availability: 'Available',
    currentWorkload: 2,
    workloadCapacity: 10,
    previousResolvedCount: 5,
  };
  const match = matchResolver(grievance, resolver);
  assert.equal(match.suitable, true);
  assert.ok(match.matchScore >= 85);
  assert.equal(match.matchingBreakdown.expertiseMatch, 100);

  const outOfArea = matchResolver(grievance, { ...resolver, serviceVillages: [], serviceWards: [] });
  assert.equal(outOfArea.suitable, false);
  const unavailable = matchResolver(grievance, { ...resolver, availability: 'Unavailable' });
  assert.equal(unavailable.suitable, false);
  const full = matchResolver(grievance, { ...resolver, currentWorkload: 10 });
  assert.equal(full.suitable, false);
});

test('invalid priority configuration is rejected instead of silently replaced', () => {
  assert.throws(
    () => loadPrioritizationConfig({ PRIORITY_WEIGHT_SEVERITY: '-1' }),
    /must be a non-negative number/,
  );
  assert.throws(
    () => loadPrioritizationConfig({ PRIORITY_THRESHOLD_MEDIUM: '0' }),
    /thresholds must satisfy/,
  );
});
