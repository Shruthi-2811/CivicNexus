
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  AlertTriangle,
  Camera,
  Lightbulb,
  MapPin,
  Upload,
} from 'lucide-react';

import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, Spinner } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';

import {
  AI_DISCLAIMER,
  GRIEVANCE_CATEGORIES,
} from '@/types';

import {
  suggestCategory,
  suggestPriority,
} from '@/lib/ai';

import { formatDateTime } from '@/lib/format';
import { API_URL } from '@/services/api';
import CivicCategoryGrid from '@/components/CivicCategoryGrid';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const schema = z.object({
  title: z.string()
    .min(5, 'Title must be at least 5 characters')
    .max(150),

  description: z.string()
    .min(10, 'Please describe the issue in at least 10 characters')
    .max(5000),

  category: z.string().min(1, 'Select a category'),

  village: z.string().min(2, 'Village is required'),

  ward: z.string().optional(),

  location: z.string().min(3, 'Describe the location'),

  contactPreference: z.enum([
    'show_contact',
    'anonymous',
  ]),

  image: z
    .instanceof(FileList)
    .optional()
    .refine(
      (files) =>
        !files ||
        files.length === 0 ||
        ALLOWED_IMAGE_TYPES.includes(files[0].type),
      {
        message: 'Only JPG, PNG or WebP images are allowed',
      }
    )
    .refine(
      (files) =>
        !files ||
        files.length === 0 ||
        files[0].size <= MAX_IMAGE_BYTES,
      {
        message: 'Image must be under 2 MB',
      }
    ),
});

type FormValues = z.infer<typeof schema>;

type DuplicateGrievance = {
  id: string;
  complaint_id: string;
  title: string;
  created_at: string;
};

// Convert selected image into base64 data URL
async function uploadImage(file: File): Promise<string> {
  if (
    !ALLOWED_IMAGE_TYPES.includes(file.type) ||
    file.size > MAX_IMAGE_BYTES
  ) {
    throw new Error('Invalid image file');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(reader.result as string);
    };

    reader.onerror = () => {
      reject(new Error('Could not read image file'));
    };

    reader.readAsDataURL(file);
  });
}

export default function ReportGrievancePage() {
  const { profile, session } = useAuth();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const requestedCategory =
    GRIEVANCE_CATEGORIES.find(
      (item) => item === searchParams.get('category')
    ) ?? '';

  const requestedCategoryLabel =
    searchParams.get('categoryLabel');

  const [serverError, setServerError] =
    useState<string | null>(null);

  const [suggested, setSuggested] = useState<{
    category: string;
    priority: string;
  } | null>(null);

  const [duplicates, setDuplicates] =
    useState<DuplicateGrievance[]>([]);

  const [geoStatus, setGeoStatus] = useState<
    'idle' | 'loading' | 'granted' | 'denied' | 'unavailable'
  >('idle');

  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),

    defaultValues: {
      village: profile?.village ?? '',
      category: requestedCategory,
      contactPreference: 'show_contact',
    },
  });

  const title = watch('title');
  const description = watch('description');
  const category = watch('category');
  const village = watch('village');

  // Live AI category and priority suggestions
  useEffect(() => {
    if (
      !title ||
      title.length < 5 ||
      !description ||
      description.length < 10
    ) {
      setSuggested(null);
      return;
    }

    const cat = suggestCategory(title, description);

    setSuggested({
      category: cat,
      priority: suggestPriority(title, description, cat),
    });
  }, [title, description]);

  // Duplicate grievance detection using MongoDB API
  useEffect(() => {
    if (
      !title ||
      title.length < 8 ||
      !village ||
      village.length < 2 ||
      !session?.access_token
    ) {
      setDuplicates([]);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          village,
          title,
        });

        const response = await fetch(
          `${API_URL}/grievances/duplicates?${params}`,
          {
            method: 'GET',

            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },

            signal: controller.signal,
          }
        );

        if (!response.ok) {
          setDuplicates([]);
          return;
        }

        const data = await response.json();

        setDuplicates(data.duplicates ?? []);

      } catch (error) {
        if (
          error instanceof Error &&
          error.name === 'AbortError'
        ) {
          return;
        }

        console.error('Duplicate check failed:', error);
        setDuplicates([]);
      }
    }, 700);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [title, village, session?.access_token]);

  // Get current device location
  function useMyLocation() {
    if (!('geolocation' in navigator)) {
      setGeoStatus('unavailable');
      return;
    }

    setGeoStatus('loading');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });

        setGeoStatus('granted');
      },

      () => {
        setGeoStatus('denied');
      },

      {
        timeout: 8000,
      }
    );
  }

  // Submit grievance to MongoDB
  async function onSubmit(values: FormValues) {
    setServerError(null);

    if (!profile || !session?.access_token) {
      setServerError('Please login again before submitting.');
      return;
    }

    let imageUrl: string | null = null;

    // Process optional image
    if (values.image && values.image.length > 0) {
      try {
        imageUrl = await uploadImage(values.image[0]);
      } catch (error) {
        setServerError(
          error instanceof Error
            ? error.message
            : 'Image upload failed'
        );

        return;
      }
    }

    const suggestedCat = suggestCategory(
      values.title,
      values.description
    );

    const suggestedPri = suggestPriority(
      values.title,
      values.description,
      suggestedCat
    );

    const grievanceData = {
      title: values.title.trim(),

      description: values.description.trim(),

      category: values.category,

      suggested_category: suggestedCat,

      priority_suggestion: suggestedPri,

      village: values.village.trim(),

      ward: values.ward?.trim() || null,

      location: values.location.trim(),

      latitude: coords?.lat ?? null,

      longitude: coords?.lng ?? null,

      image_url: imageUrl,

      is_anonymous:
        values.contactPreference === 'anonymous',
    };

    try {
      const response = await fetch(
        `${API_URL}/grievances`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',

            Authorization: `Bearer ${session.access_token}`,
          },

          body: JSON.stringify(grievanceData),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to submit grievance.'
        );
      }

      // Backend also creates the citizen notification
      navigate('/citizen/grievances?submitted=1');

    } catch (error) {
      console.error('Grievance submission error:', error);

      setServerError(
        error instanceof Error
          ? error.message
          : 'Cannot connect to the server. Please check your backend.'
      );
    }
  }

  if (!profile) {
    return <Spinner label="Loading..." />;
  }

  return (
    <div className="max-w-3xl">

      <PageHeader
        title="Report a Grievance"
        subtitle="Give as much detail as you can — it helps the Panchayat act faster."
      />

      {requestedCategory && requestedCategoryLabel && (
        <div className="mb-6">
          <Alert tone="info">
            You chose{' '}
            <span className="font-semibold">
              {requestedCategoryLabel}
            </span>.

            The report uses the closest available category:
            {' '}

            <span className="font-semibold">
              {requestedCategory}
            </span>.

            You can change it below.
          </Alert>
        </div>
      )}

      {suggested &&
        suggested.category !== category &&
        suggested.category !== 'Other' && (
          <div className="mb-6">
            <Alert tone="info">
              <span className="font-semibold">
                Suggested category:
              </span>{' '}

              {suggested.category}

              <button
                type="button"
                onClick={() =>
                  setValue('category', suggested.category)
                }
                className="ml-2 font-semibold underline hover:no-underline"
              >
                Use this
              </button>
            </Alert>
          </div>
        )}

      {duplicates.length > 0 && (
        <div className="mb-6">
          <Alert tone="warning">
            <p className="font-semibold">
              Possible duplicates found in {village}
            </p>

            <ul className="mt-2 space-y-1">
              {duplicates.map((duplicate) => (
                <li
                  key={duplicate.id}
                  className="text-xs"
                >
                  {duplicate.complaint_id}
                  {' — '}
                  {duplicate.title}
                  {' ('}
                  {formatDateTime(duplicate.created_at)}
                  {')'}
                </li>
              ))}
            </ul>

            <p className="mt-2 text-xs">
              If your issue is the same, you don't need to
              submit again. Only you can decide.
            </p>
          </Alert>
        </div>
      )}

      {serverError && (
        <div className="mb-6">
          <Alert tone="error">
            {serverError}
          </Alert>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="card space-y-6 p-8"
      >

        {/* Complaint title */}
        <div>
          <label htmlFor="title" className="label">
            Complaint title
          </label>

          <input
            id="title"
            className="input"
            placeholder="e.g. Streetlights not working near the school"
            {...register('title')}
          />

          {errors.title && (
            <p className="field-error">
              {errors.title.message}
            </p>
          )}
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="label">
            Detailed description
          </label>

          <textarea
            id="description"
            rows={5}
            className="input"
            placeholder="What is happening, since when, who is affected..."
            {...register('description')}
          />

          {errors.description && (
            <p className="field-error">
              {errors.description.message}
            </p>
          )}
        </div>

        {/* Category and ward */}
        <div className="grid gap-5 sm:grid-cols-2">

          <div>
            <div className="mb-5">
              <p className="label">Choose a common issue</p>
              <CivicCategoryGrid
                selected={category}
                onSelect={(selectedCategory) => setValue('category', selectedCategory, { shouldValidate: true, shouldDirty: true })}
              />
            </div>

            <label htmlFor="category" className="label">
              Category
            </label>

            <select
              id="category"
              className="input"
              {...register('category')}
            >
              <option value="">
                Select a category...
              </option>

              {GRIEVANCE_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            {errors.category && (
              <p className="field-error">
                {errors.category.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="ward" className="label">
              Ward number (optional)
            </label>

            <input
              id="ward"
              className="input"
              placeholder="e.g. Ward 4"
              {...register('ward')}
            />
          </div>

        </div>

        {/* Village and landmark */}
        <div className="grid gap-5 sm:grid-cols-2">

          <div>
            <label htmlFor="village" className="label">
              Village
            </label>

            <input
              id="village"
              className="input"
              {...register('village')}
            />

            {errors.village && (
              <p className="field-error">
                {errors.village.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="location" className="label">
              Location / landmark
            </label>

            <input
              id="location"
              className="input"
              placeholder="e.g. Near the bus stop"
              {...register('location')}
            />

            {errors.location && (
              <p className="field-error">
                {errors.location.message}
              </p>
            )}
          </div>

        </div>

        {/* GPS coordinates */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">

          <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <MapPin className="h-4 w-4 text-civic-500" />
            Exact coordinates (optional)
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Only shared if you allow it. You can also skip
            this and just use the landmark above.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">

            <button
              type="button"
              onClick={useMyLocation}
              className="btn-secondary text-xs"
              disabled={geoStatus === 'loading'}
            >
              {geoStatus === 'loading'
                ? 'Getting location...'
                : 'Use my current location'}
            </button>

            {coords && (
              <span className="text-xs font-medium text-leaf-600">
                Saved: {coords.lat.toFixed(5)},{' '}
                {coords.lng.toFixed(5)}
              </span>
            )}

            {geoStatus === 'denied' && (
              <span className="text-xs text-berry-500">
                Permission denied — please use the landmark field instead.
              </span>
            )}

            {geoStatus === 'unavailable' && (
              <span className="text-xs text-berry-500">
                Geolocation not supported on this device.
              </span>
            )}

          </div>
        </div>

        {/* Photo evidence */}
        <div>

          <label
            htmlFor="image"
            className="label flex items-center gap-2"
          >
            <Camera className="h-4 w-4" />
            Photo evidence (optional, max 2 MB)
          </label>

          <div className="flex items-center gap-3">

            <label className="btn-secondary cursor-pointer text-xs">

              <Upload className="h-4 w-4" />

              Choose image

              <input
                id="image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                {...register('image')}
              />

            </label>

          </div>

          <p className="mt-2 text-xs text-slate-400">
            Stored as an inline preview in this demo — no
            external image service is configured.
          </p>

          {errors.image && (
            <p className="field-error">
              {errors.image.message}
            </p>
          )}

        </div>

        {/* Contact preference */}
        <div>

          <span className="label">
            Contact preference
          </span>

          <div className="grid gap-3 sm:grid-cols-2">

            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 text-sm hover:border-civic-300">

              <input
                type="radio"
                value="show_contact"
                {...register('contactPreference')}
                className="accent-civic-600"
              />

              Show my name to officials

            </label>

            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 text-sm hover:border-civic-300">

              <input
                type="radio"
                value="anonymous"
                {...register('contactPreference')}
                className="accent-civic-600"
              />

              Report anonymously

            </label>

          </div>
        </div>

        {/* AI disclaimer */}
        <div className="rounded-lg border border-civic-100 bg-civic-50/60 p-4">

          <p className="flex items-start gap-2 text-xs leading-relaxed text-civic-700">

            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sun-500" />

            {AI_DISCLAIMER}

            {' '}This form also uses a basic rule-based
            fallback for category, priority and summary —
            no external AI service is configured.

          </p>

        </div>

        {/* Submit and cancel */}
        <div className="flex gap-3">

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
          >
            {isSubmitting
              ? 'Submitting...'
              : 'Submit Grievance'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/citizen')}
            className="btn-ghost"
          >
            Cancel
          </button>

        </div>

      </form>

      <p className="mt-4 flex items-center gap-2 text-xs text-slate-400">

        <Lightbulb className="h-3.5 w-3.5" />

        Every grievance gets a unique complaint ID you can
        use to track progress.

      </p>

    </div>
  );
}
