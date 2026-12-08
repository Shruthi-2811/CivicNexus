export const RESOLVER_WEIGHTS = {
  expertiseMatch: 35,
  locationMatch: 25,
  availability: 15,
  workloadSuitability: 15,
  previousPerformance: 10,
};

export function matchResolver(grievance, resolver) {
  const categories = Array.isArray(resolver.supportedCategories) ? resolver.supportedCategories.filter((item) => typeof item === 'string') : [];
  const villages = Array.isArray(resolver.serviceVillages) ? resolver.serviceVillages.filter((item) => typeof item === 'string') : [];
  const wards = Array.isArray(resolver.serviceWards) ? resolver.serviceWards.filter((item) => typeof item === 'string') : [];
  const expertise = categories.some((item) => item.toLowerCase() === String(grievance.category || '').toLowerCase()) ? 100 : 0;
  const villageMatch = villages.some((item) => item.toLowerCase() === String(grievance.village || '').toLowerCase());
  const wardMatch = Boolean(grievance.ward) && wards.some((item) => item.toLowerCase() === String(grievance.ward).toLowerCase());
  const location = villageMatch || wardMatch ? 100 : 0;
  const availabilityValue = String(resolver.availability || '').toLowerCase();
  const availability = availabilityValue === 'available' ? 100 : availabilityValue === 'limited' ? 60 : 0;
  const capacity = Math.max(1, Number(resolver.workloadCapacity) || 1);
  const workload = Math.max(0, Number(resolver.currentWorkload) || 0);
  const workloadSuitability = workload >= capacity ? 0 : Math.max(0, 100 - (workload / capacity) * 100);
  const performance = Math.min(100, (Number(resolver.previousResolvedCount) || 0) * 2);
  const breakdown = {
    expertiseMatch: expertise,
    locationMatch: location,
    availability,
    workloadSuitability,
    previousPerformance: performance,
  };
  const totalWeight = Object.values(RESOLVER_WEIGHTS).reduce((total, weight) => total + weight, 0);
  const matchScore = Math.round(Object.entries(RESOLVER_WEIGHTS).reduce(
    (total, [factor, weight]) => total + breakdown[factor] * (weight / totalWeight),
    0,
  ));
  const reasons = [];
  if (expertise) reasons.push(`Supports ${grievance.category}.`);
  if (location) reasons.push(`Covers ${grievance.village}${grievance.ward ? ` / ${grievance.ward}` : ''}.`);
  if (availability >= 60) reasons.push(`Reported availability is ${resolver.availability || 'available'}.`);
  if (workloadSuitability >= 50) reasons.push('Current workload leaves capacity for an assignment.');
  if (performance) reasons.push('Has prior resolved-case history.');
  return {
    matchScore,
    matchingBreakdown: breakdown,
    recommendationReason: reasons.join(' ') || 'Manual review is recommended.',
    suitable: expertise > 0 && location > 0 && workloadSuitability > 0 && availability > 0,
  };
}
