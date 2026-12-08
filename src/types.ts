
export type Role = 'citizen' | 'panchayat_official' | 'ngo' | 'admin';

export const GRIEVANCE_CATEGORIES = [
  'Drinking Water',
  'Roads',
  'Streetlights',
  'Drainage',
  'Sanitation',
  'Waste Management',
  'Public Health Infrastructure',
  'Education Infrastructure',
  'Public Facilities',
  'Electricity',
  'Other',
] as const;

export const INITIATIVE_CATEGORIES = [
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
] as const;

export const GRIEVANCE_STATUSES = [
  'Submitted',
  'Under Review',
  'Accepted',
  'Assigned',
  'In Progress',
  'Awaiting Verification',
  'Resolved',
  'Rejected',
  'Reopened',
] as const;

export const INITIATIVE_STATUSES = [
  'Pending Approval',
  'Submitted',
  'Under Panchayat Review',
  'Approved',
  'Rejected',
  'Seeking Community Participation',
  'Seeking NGO/CSR Support',
  'Ready for Implementation',
  'In Progress',
  'Awaiting Verification',
  'Completed',
  'On Hold',
  'Withdrawn',
] as const;

export const SUPPORT_TYPES = [
  'financial',
  'equipment',
  'materials',
  'training',
  'technical_expertise',
  'volunteer_assistance',
  'professional_services',
  'other',
] as const;

export const ROLE_LABELS: Record<Role, string> = {
  citizen: 'Citizen',
  panchayat_official: 'Panchayat Official',
  ngo: 'NGO / CSR Representative',
  admin: 'Administrator',
};

export const AI_DISCLAIMER =
  'AI-generated suggestions are advisory and must be reviewed by authorised officials.';

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: Role;
  village: string | null;
  ward: string | null;
  panchayat: string | null;
  district: string | null;
  state: string | null;
  organisation_name: string | null;
  organisation_type: string | null;
  designation: string | null;
  verification_status: 'pending' | 'verified' | 'rejected';
  created_at: string;
};

export type StatusEvent = {
  status: string;
  at: string;
  by: string;
  note?: string;
};

export type Grievance = {
  id: string;
  complaint_id: string;
  citizen_id: string;
  title: string;
  description: string;
  category: string;
  suggested_category: string | null;
  priority_suggestion: 'low' | 'medium' | 'high' | null;
  priorityScore?: number;
  priorityLevel?: 'Critical' | 'High' | 'Medium' | 'Low';
  priorityBreakdown?: Record<string, number>;
  priorityReasons?: string[];
  priorityOverride?: { originalScore: number; revisedScore: number; reason: string } | null;
  village: string;
  ward: string | null;
  location: string;
  latitude: number | null;
  longitude: number | null;
  image_url: string | null;
  is_anonymous?: boolean;
  assigned_to: string | null;
  department: string | null;
  assignedResolverId?: string | null;
  assignedDepartment?: string | null;
  status: (typeof GRIEVANCE_STATUSES)[number] | 'Pending' | 'Withdrawn';
  withdrawn_at?: string | null;
  official_remarks: string | null;
  resolution_evidence_url: string | null;
  resolution_description: string | null;
  feedback_rating: 'satisfied' | 'not_satisfied' | null;
  feedback_comment: string | null;
  status_history: StatusEvent[];
  created_at: string;
  updated_at: string;
};

export type Initiative = {
  id: string;
  initiative_id: string;
  proposed_by: string;
  title: string;
  problem_statement: string;
  proposed_solution: string;
  description: string;
  expected_benefits: string;
  category: string;
  village: string;
  ward: string | null;
  beneficiaries: string;
  resource_requirements: string;
  estimated_budget: string | null;
  required_skills: string | null;
  expected_timeline: string;
  image_url: string | null;
  status: (typeof INITIATIVE_STATUSES)[number];
  deleted?: boolean;
  deleted_at?: string | null;
  deleted_by?: string | null;
  deletedAt?: string | null;
  deletedBy?: string | null;
  rejection_reason: string | null;
  panchayat_comments: string | null;
  coordinator: string | null;
  approval_history: StatusEvent[];
  implementation_updates: StatusEvent[];
  deletion_history?: StatusEvent[];
  withdrawn_at?: string | null;
  completion_description?: string | null;
  completion_evidence_url?: string | null;
  created_at: string;
  updated_at?: string;
};

export type Participation = {
  id: string;
  initiative_id: string;
  citizen_id: string;
  contribution_type:
    | 'volunteer_time'
    | 'skills'
    | 'materials'
    | 'equipment'
    | 'other';
  contribution_description: string;
  status: 'pending' | 'accepted' | 'declined';
  verification_status:
    | 'not_submitted'
    | 'evidence_submitted'
    | 'under_verification'
    | 'verified'
    | 'rejected';
  points_awarded: number;
  created_at: string;
};

export type SupportOffer = {
  id: string;
  initiative_id: string;
  organisation_id: string;
  support_type: (typeof SUPPORT_TYPES)[number];
  description: string;
  proposed_contribution: string;
  estimated_value: string | null;
  contact_person: string;
  status:
    | 'Submitted'
    | 'Under Review'
    | 'Accepted'
    | 'Rejected'
    | 'Withdrawn'
    | 'Fulfilled';
  review_remarks: string | null;
  created_at: string;
};

export type Verification = {
  id: string;
  item_id: string;
  item_type: 'grievance' | 'initiative' | 'participation';
  submitted_by: string | null;
  verified_by: string | null;
  evidence_url: string | null;
  description: string;
  decision: 'pending' | 'verified' | 'rejected';
  remarks: string | null;
  created_at: string;
  verified_at: string | null;
};

export type Notification = {
  id: string;
  recipient_id: string;
  title: string;
  message: string;
  notification_type: string;
  related_item_id: string | null;
  is_read: boolean;
  created_at: string;
};

export type RewardTransaction = {
  id: string;
  citizen_id: string;
  points: number;
  reason: string;
  related_item_id: string | null;
  approved_by: string | null;
  created_at: string;
};

export type Scheme = {
  id: string;
  title: string;
  department: string;
  village: string;
  description: string;
  eligibility: string;
  benefits: string;
  application_process: string;
  official_url: string;
  status: 'Active' | 'Inactive';
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type GramSabhaMeeting = {
  id: string;
  title: string;
  meeting_date: string;
  meeting_time: string;
  venue: string;
  agenda: string;
  minutes: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  created_by: string;
  created_at: string;
  updated_at: string;
};
