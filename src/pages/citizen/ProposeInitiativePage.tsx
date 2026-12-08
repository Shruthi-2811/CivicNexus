import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Upload } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert } from '@/components/ui';
import { apiPost } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { INITIATIVE_CATEGORIES, type Initiative } from '@/types';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const schema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(150),
  problemStatement: z.string().min(10, 'Describe the problem (min 10 characters)'),
  proposedSolution: z.string().min(10, 'Describe your solution (min 10 characters)'),
  description: z.string().min(20, 'Give a fuller description (min 20 characters)'),
  expectedBenefits: z.string().min(10, 'Describe the expected benefits'),
  category: z.string().min(1, 'Select a category'),
  village: z.string().min(2, 'Village is required'),
  ward: z.string().optional(),
  beneficiaries: z.string().min(3, 'Who benefits? e.g. "About 200 residents of wards 3-5"'),
  resourceRequirements: z.string().min(5, 'List the resources needed'),
  estimatedBudget: z.string().optional(),
  requiredSkills: z.string().optional(),
  expectedTimeline: z.string().min(3, 'e.g. "3 months"'),
  image: z
    .instanceof(FileList)
    .optional()
    .refine((files) => !files || files.length === 0 || ALLOWED_IMAGE_TYPES.includes(files[0].type), {
      message: 'Only JPG, PNG or WebP images are allowed',
    })
    .refine((files) => !files || files.length === 0 || files[0].size <= MAX_IMAGE_BYTES, {
      message: 'Image must be under 2 MB',
    }),
});

type FormValues = z.infer<typeof schema>;

export default function ProposeInitiativePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const submissionInProgress = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { village: profile?.village ?? '' },
  });

  async function onSubmit(values: FormValues) {
    if (submissionInProgress.current) return;
    submissionInProgress.current = true;
    setServerError(null);
    try {
      if (!profile) throw new Error('Please sign in again before submitting your proposal.');
      let imageUrl: string | null = null;
      if (values.image && values.image.length > 0) {
        const file = values.image[0];
        if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
          throw new Error('Only JPG, PNG or WebP images under 2 MB are allowed.');
        }
        imageUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Could not read the selected image.'));
          };
          reader.onerror = () => reject(new Error('Could not read the selected image.'));
          reader.readAsDataURL(file);
        });
      }

      const response = await apiPost<{ initiative: Initiative }>('/initiatives', {
        title: values.title,
        problem_statement: values.problemStatement,
        proposed_solution: values.proposedSolution,
        description: values.description,
        expected_benefits: values.expectedBenefits,
        category: values.category,
        village: values.village,
        ward: values.ward || null,
        beneficiaries: values.beneficiaries,
        resource_requirements: values.resourceRequirements,
        estimated_budget: values.estimatedBudget || null,
        required_skills: values.requiredSkills || null,
        expected_timeline: values.expectedTimeline,
        image_url: imageUrl,
      });
      if (!response.initiative?.id) {
        throw new Error('The server did not confirm that your proposal was saved.');
      }
      navigate('/citizen/initiatives?proposed=1');
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to submit your initiative. Please try again.');
    } finally {
      submissionInProgress.current = false;
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Propose an Initiative"
        subtitle="Have an idea to improve your village? Propose it — the Panchayat will review it and, if approved, your community can rally behind it."
      />

      {serverError && <div className="mb-6"><Alert tone="error">{serverError}</Alert></div>}

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-6 p-8">
        <div>
          <label htmlFor="title" className="label">Initiative title</label>
          <input id="title" className="input" placeholder="e.g. Rainwater harvesting for the Panchayat school" {...register('title')} />
          {errors.title && <p className="field-error">{errors.title.message}</p>}
        </div>

        <div>
          <label htmlFor="problemStatement" className="label">Problem statement</label>
          <textarea id="problemStatement" rows={3} className="input" placeholder="What problem does this solve?" {...register('problemStatement')} />
          {errors.problemStatement && <p className="field-error">{errors.problemStatement.message}</p>}
        </div>

        <div>
          <label htmlFor="proposedSolution" className="label">Proposed solution</label>
          <textarea id="proposedSolution" rows={3} className="input" placeholder="How would it work?" {...register('proposedSolution')} />
          {errors.proposedSolution && <p className="field-error">{errors.proposedSolution.message}</p>}
        </div>

        <div>
          <label htmlFor="description" className="label">Detailed description</label>
          <textarea id="description" rows={5} className="input" {...register('description')} />
          {errors.description && <p className="field-error">{errors.description.message}</p>}
        </div>

        <div>
          <label htmlFor="expectedBenefits" className="label">Expected community benefits</label>
          <textarea id="expectedBenefits" rows={3} className="input" {...register('expectedBenefits')} />
          {errors.expectedBenefits && <p className="field-error">{errors.expectedBenefits.message}</p>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className="label">Category</label>
            <select id="category" className="input" {...register('category')}>
              <option value="">Select a category…</option>
              {INITIATIVE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {errors.category && <p className="field-error">{errors.category.message}</p>}
          </div>
          <div>
            <label htmlFor="ward" className="label">Ward (optional)</label>
            <input id="ward" className="input" {...register('ward')} />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="village" className="label">Village</label>
            <input id="village" className="input" {...register('village')} />
            {errors.village && <p className="field-error">{errors.village.message}</p>}
          </div>
          <div>
            <label htmlFor="beneficiaries" className="label">Target beneficiaries</label>
            <input id="beneficiaries" className="input" placeholder='e.g. "About 200 residents"' {...register('beneficiaries')} />
            {errors.beneficiaries && <p className="field-error">{errors.beneficiaries.message}</p>}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="resourceRequirements" className="label">Resources required</label>
            <input id="resourceRequirements" className="input" placeholder="e.g. Cement, pipes, 10 volunteers" {...register('resourceRequirements')} />
            {errors.resourceRequirements && <p className="field-error">{errors.resourceRequirements.message}</p>}
          </div>
          <div>
            <label htmlFor="estimatedBudget" className="label">Estimated budget (optional)</label>
            <input id="estimatedBudget" className="input" placeholder="e.g. ₹40,000" {...register('estimatedBudget')} />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="requiredSkills" className="label">Skills required (optional)</label>
            <input id="requiredSkills" className="input" placeholder="e.g. Masonry, plumbing" {...register('requiredSkills')} />
          </div>
          <div>
            <label htmlFor="expectedTimeline" className="label">Expected timeline</label>
            <input id="expectedTimeline" className="input" placeholder='e.g. "3 months"' {...register('expectedTimeline')} />
            {errors.expectedTimeline && <p className="field-error">{errors.expectedTimeline.message}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="image" className="label">Supporting photo (optional, max 2 MB)</label>
          <label className="btn-secondary w-fit cursor-pointer text-xs">
            <Upload className="h-4 w-4" />
            Choose image
            <input id="image" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" {...register('image')} />
          </label>
          {errors.image && <p className="field-error">{errors.image.message}</p>}
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? 'Submitting…' : 'Submit Proposal'}
          </button>
          <button type="button" onClick={() => navigate('/citizen/initiatives')} className="btn-ghost">Cancel</button>
        </div>
      </form>
    </div>
  );
}
