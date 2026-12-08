export const PRIORITY_WEIGHTS = {
  severity: 25,
  peopleAffected: 20,
  healthSafetyImpact: 20,
  durationUnresolved: 15,
  vulnerablePopulationImpact: 10,
  recurrence: 10,
};

export const PRIORITY_THRESHOLDS = { critical: 80, high: 60, medium: 35 };
const FACTOR_ENV_KEYS = {
  severity: 'PRIORITY_WEIGHT_SEVERITY',
  peopleAffected: 'PRIORITY_WEIGHT_PEOPLE_AFFECTED',
  healthSafetyImpact: 'PRIORITY_WEIGHT_HEALTH_SAFETY',
  durationUnresolved: 'PRIORITY_WEIGHT_DURATION',
  vulnerablePopulationImpact: 'PRIORITY_WEIGHT_VULNERABLE_POPULATION',
  recurrence: 'PRIORITY_WEIGHT_RECURRENCE',
};

export function loadPrioritizationConfig(env = process.env) {
  const weights = {};
  for (const [factor, envKey] of Object.entries(FACTOR_ENV_KEYS)) {
    const defaultWeight = PRIORITY_WEIGHTS[factor];
    const raw = env[envKey];
    if (raw === undefined || String(raw).trim() === '') {
      weights[factor] = defaultWeight;
      continue;
    }
    const configured = Number(raw);
    if (!Number.isFinite(configured) || configured < 0) {
      throw new Error(`${envKey} must be a non-negative number.`);
    }
    weights[factor] = configured;
  }
  if (Object.values(weights).every((weight) => weight === 0)) {
    throw new Error('At least one priority factor weight must be greater than zero.');
  }

  function thresholdFromEnv(envKey, defaultValue) {
    const raw = env[envKey];
    if (raw === undefined || String(raw).trim() === '') return defaultValue;
    const configured = Number(raw);
    if (!Number.isFinite(configured)) throw new Error(`${envKey} must be a number.`);
    return configured;
  }

  const thresholds = {
    critical: thresholdFromEnv('PRIORITY_THRESHOLD_CRITICAL', PRIORITY_THRESHOLDS.critical),
    high: thresholdFromEnv('PRIORITY_THRESHOLD_HIGH', PRIORITY_THRESHOLDS.high),
    medium: thresholdFromEnv('PRIORITY_THRESHOLD_MEDIUM', PRIORITY_THRESHOLDS.medium),
  };
  if (!(thresholds.critical <= 100 && thresholds.critical > thresholds.high && thresholds.high > thresholds.medium && thresholds.medium > 0)) {
    throw new Error('Priority thresholds must satisfy 100 >= critical > high > medium > 0.');
  }
  return { weights, thresholds };
}

export function getPriorityLevel(score, thresholds = loadPrioritizationConfig().thresholds) {
  if (score >= thresholds.critical) return 'Critical';
  if (score >= thresholds.high) return 'High';
  if (score >= thresholds.medium) return 'Medium';
  return 'Low';
}

export function calculatePriority(grievance, config = loadPrioritizationConfig(), now = Date.now()) {
  const severityMap = { low: 25, medium: 55, high: 80, critical: 100 };
  const severity = severityMap[String(grievance.severity || '').toLowerCase()] ?? 40;
  const peopleAffected = Math.min(100, Math.max(0, (Number(grievance.peopleAffected) || 0) * 2));
  const healthSafety = Math.min(100, Math.max(0, (Number(grievance.healthSafetyImpact) || 0) * 25));
  const vulnerable = Math.min(100, Math.max(0, (Number(grievance.vulnerablePopulationImpact) || 0) * 25));
  const createdAt = grievance.createdAt ? new Date(grievance.createdAt).getTime() : now;
  const ageDays = Number.isFinite(createdAt) ? Math.max(0, (now - createdAt) / 86400000) : 0;
  const durationUnresolved = Math.min(100, Math.max(0, ageDays * 5));
  const recurrence = Math.min(100, Math.max(0, (Number(grievance.recurrenceCount) || 0) * 20));

  const factors = {
    severity,
    peopleAffected,
    healthSafetyImpact: healthSafety,
    durationUnresolved,
    vulnerablePopulationImpact: vulnerable,
    recurrence,
  };

  const totalWeight = Object.values(config.weights).reduce((total, weight) => total + weight, 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    throw new Error('Combined priority factor weights must be a finite positive number.');
  }
  const score = Math.round(Object.entries(config.weights).reduce(
    (total, [key, weight]) => total + factors[key] * (weight / totalWeight),
    0,
  ));
  const priorityLevel = getPriorityLevel(score, config.thresholds);
  const reasons = [];
  if (severity >= 80) reasons.push('The reported issue has high or critical severity.');
  if (peopleAffected >= 50) reasons.push('The issue affects a substantial number of people.');
  if (healthSafety >= 50) reasons.push('The report indicates public health or safety impact.');
  if (ageDays >= 7) reasons.push(`The issue has remained unresolved for approximately ${Math.floor(ageDays)} days.`);
  if (vulnerable >= 50) reasons.push('The issue may affect vulnerable populations.');
  if (recurrence >= 40) reasons.push('Similar reports indicate a recurring problem.');

  return {
    priorityScore: Math.max(0, Math.min(100, score)),
    priorityLevel,
    priorityBreakdown: factors,
    priorityWeights: config.weights,
    priorityThresholds: config.thresholds,
    reasons,
  };
}
