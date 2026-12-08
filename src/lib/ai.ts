// Client-side heuristic helpers that power the AI-assisted features.
// A configured external AI service is NOT available in this environment, so these
// run locally and are clearly labelled as advisory-only in the UI (AI_DISCLAIMER).

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Drinking Water': ['water', 'pipeline', 'tap', 'borewell', 'tank', 'drinking', 'supply', 'leak'],
  Roads: ['road', 'pothole', 'street', 'bridge', 'culvert', 'asphalt', 'path'],
  Streetlights: ['streetlight', 'street light', 'lamp', 'light', 'bulb', 'dark', 'pole'],
  Drainage: ['drain', 'drainage', 'sewage', 'gutter', 'overflow', 'stagnant', 'clog'],
  Sanitation: ['toilet', 'sanitation', 'garbage collection', 'clean', 'hygiene', 'open defecation'],
  'Waste Management': ['garbage', 'waste', 'trash', 'dump', 'litter', 'bins', 'dumping'],
  'Public Health Infrastructure': ['health', 'clinic', 'hospital', 'medicine', 'doctor', 'medical'],
  'Education Infrastructure': ['school', 'education', 'classroom', 'teacher', 'library', 'student'],
  'Public Facilities': ['community hall', 'bus stop', 'market', 'cemetery', 'library', 'park', 'public'],
  Electricity: ['electricity', 'power', 'transformer', 'outage', 'cut', 'voltage', 'wire'],
  Other: [],
};

export function suggestCategory(title: string, description: string): string {
  const text = `${title} ${description}`.toLowerCase();
  let best: { category: string; score: number } = { category: 'Other', score: 0 };
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = keywords.reduce((n, kw) => (text.includes(kw) ? n + 1 : n), 0);
    if (score > best.score) best = { category, score };
  }
  return best.category;
}

const HIGH_RISK_KEYWORDS = [
  'accident', 'danger', 'unsafe', 'injur', 'death', 'contaminat', 'disease',
  'collapse', 'flood', 'fire', 'children', 'school', 'hospital', 'emergency',
];

export function suggestPriority(
  title: string,
  description: string,
  category: string
): 'low' | 'medium' | 'high' {
  const text = `${title} ${description}`.toLowerCase();
  let score = 0;
  if (HIGH_RISK_KEYWORDS.some((kw) => text.includes(kw))) score += 2;
  if (['Drinking Water', 'Public Health Infrastructure', 'Roads', 'Electricity'].includes(category)) score += 1;
  const residentsMatch = description.match(/(\d+)\s*(residents?|people|families?|households?)/);
  if (residentsMatch && Number(residentsMatch[1]) >= 20) score += 1;
  if (text.includes('no water') || text.includes('not working')) score += 1;
  if (score >= 3) return 'high';
  if (score >= 1) return 'medium';
  return 'low';
}

export function summarize(text: string, maxSentences = 2): string {
  // Basic extractive fallback — no external AI service is configured.
  const clean = text.replace(/\s+/g, ' ').trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => s.length > 15);
  if (sentences.length <= maxSentences) return clean;
  return sentences.slice(0, maxSentences).join(' ') + ' …';
}

export async function findPotentialDuplicates(
  village: string,
  category: string,
  title: string
): Promise<{ id: string; complaint_id: string; title: string; created_at: string }[]> {
  // Handled by the caller (page component) via api; kept here for cohesion of AI helpers.
  void village; void category; void title;
  return [];
}
