
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Landmark, ShieldQuestion } from 'lucide-react';

import { Alert } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { AI_DISCLAIMER } from '@/types';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import IllustrationImage from '@/components/IllustrationImage';
import ngoVolunteers from '@/assets/ngo-volunteers.svg';

const portalPath = {
  citizen: '/citizen',
  panchayat_official: '/panchayat',
  ngo: '/ngo',
} as const;

// Registration validation schema
const schema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    phone: z.string().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
    role: z.enum(['citizen', 'panchayat_official', 'ngo']),
    village: z.string().trim().min(2, 'Village is required'),
    panchayat: z.string().trim().min(2, 'Panchayat is required'),
    district: z.string().trim().min(2, 'District is required'),
    state: z.string().trim().min(2, 'State is required'),
    designation: z.string().optional(),
    organisationName: z.string().optional(),
    organisationType: z.string().optional(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .superRefine((values, ctx) => {
    if (
      values.role === 'panchayat_official' &&
      !values.designation?.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Official designation is required',
        path: ['designation'],
      });
    }

    if (values.role === 'ngo') {
      if (!values.organisationName?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Organisation name is required',
          path: ['organisationName'],
        });
      }

      if (!values.organisationType?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Organisation type is required',
          path: ['organisationType'],
        });
      }
    }
  });

type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signUp } = useAuth();

  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      role: 'citizen',
    },
  });

  const role = watch('role');

  async function onSubmit(values: FormValues) {
    setServerError(null);
    setSuccessMessage(null);

    const result = await signUp({
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      phone: values.phone?.trim() || '',
      password: values.password,
      role: values.role,
      village: values.village.trim(),
      panchayat: values.panchayat.trim(),
      district: values.district.trim(),
      state: values.state.trim(),
      designation: values.designation?.trim() || '',
      organisationName: values.organisationName?.trim() || '',
      organisationType: values.organisationType?.trim() || '',
    });

    if (result.error) {
      setServerError(result.error);
      return;
    }

    const canAccessPortal = values.role === 'citizen' || result.verificationStatus === 'verified';
    if (canAccessPortal) {
      setSuccessMessage('Account created successfully! Redirecting...');
    } else {
      setSuccessMessage(
        'Account created successfully! Your account is awaiting verification.'
      );
    }

    const requestedPath = searchParams.get('next');

    window.setTimeout(() => {
      if (
        values.role === 'citizen' &&
        requestedPath?.startsWith('/citizen/')
      ) {
        navigate(requestedPath, { replace: true });
      } else {
        navigate(canAccessPortal ? portalPath[values.role] : '/pending-verification', { replace: true });
      }
    }, 1000);
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] px-4 py-12">
      <div className="fixed right-4 top-4 z-50">
        <LanguageSwitcher />
      </div>
      <div className="mx-auto max-w-2xl">

        {/* Logo */}
        <Link
          to="/"
          className="mb-8 flex items-center justify-center gap-2 text-civic-600"
        >
          <Landmark className="h-7 w-7" />
          <span className="font-display text-xl font-bold">
            CivicNexus
          </span>
        </Link>

        <div className="card p-8 sm:p-10">

          {/* Heading */}
          <h1 className="font-display text-2xl font-bold text-civic-700">
            Create your account
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Join as a citizen to report issues and participate in initiatives,
            or request an official / organisation account. Verification access
            follows the environment role-verification setting.
          </p>

          <IllustrationImage
            src={ngoVolunteers}
            alt="Community volunteers collaborating on a village development project"
            className="mt-5 aspect-[16/7] w-full rounded-2xl border border-slate-100 object-cover"
          />

          {/* Error message */}
          {serverError && (
            <div className="mt-6">
              <Alert tone="error">{serverError}</Alert>
            </div>
          )}

          {/* Success message */}
          {successMessage && (
            <div className="mt-6">
              <Alert tone="success">{successMessage}</Alert>
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mt-8 space-y-5"
          >

            {/* Role selection */}
            <div>
              <span className="label">I am registering as</span>

              <div className="grid gap-3 sm:grid-cols-3">
                {([
                  { value: 'citizen', label: 'Citizen' },
                  {
                    value: 'panchayat_official',
                    label: 'Panchayat Official',
                  },
                  { value: 'ngo', label: 'NGO / CSR' },
                ] as const).map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-center justify-center rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                      role === opt.value
                        ? 'border-civic-500 bg-civic-50 text-civic-700'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-civic-300'
                    }`}
                  >
                    <input
                      type="radio"
                      value={opt.value}
                      {...register('role')}
                      className="sr-only"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Name and email */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="fullName" className="label">
                  Full name
                </label>
                <input
                  id="fullName"
                  className="input"
                  {...register('fullName')}
                />
                {errors.fullName && (
                  <p className="field-error">
                    {errors.fullName.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="label">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  className="input"
                  {...register('email')}
                />
                {errors.email && (
                  <p className="field-error">
                    {errors.email.message}
                  </p>
                )}
              </div>
            </div>

            {/* Phone and state */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="phone" className="label">
                  Mobile number (optional)
                </label>
                <input
                  id="phone"
                  type="tel"
                  className="input"
                  {...register('phone')}
                />
              </div>

              <div>
                <label htmlFor="state" className="label">
                  State
                </label>
                <input
                  id="state"
                  className="input"
                  {...register('state')}
                />
                {errors.state && (
                  <p className="field-error">
                    {errors.state.message}
                  </p>
                )}
              </div>
            </div>

            {/* Location details */}
            <div className="grid gap-5 sm:grid-cols-3">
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
                <label htmlFor="panchayat" className="label">
                  Panchayat
                </label>
                <input
                  id="panchayat"
                  className="input"
                  {...register('panchayat')}
                />
                {errors.panchayat && (
                  <p className="field-error">
                    {errors.panchayat.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="district" className="label">
                  District
                </label>
                <input
                  id="district"
                  className="input"
                  {...register('district')}
                />
                {errors.district && (
                  <p className="field-error">
                    {errors.district.message}
                  </p>
                )}
              </div>
            </div>

            {/* Panchayat official details */}
            {role === 'panchayat_official' && (
              <div className="rounded-lg border border-sun-100 bg-sun-50/50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-sun-600">
                  <ShieldQuestion className="h-4 w-4" />
                  Panchayat official registration
                </p>

                <div className="mt-4">
                  <label htmlFor="designation" className="label">
                    Official designation
                  </label>
                  <input
                    id="designation"
                    className="input"
                    placeholder="e.g. Secretary, Development Officer"
                    {...register('designation')}
                  />
                  {errors.designation && (
                    <p className="field-error">
                      {errors.designation.message}
                    </p>
                  )}
                </div>

                <p className="mt-3 text-xs leading-relaxed text-sun-600">
                  When role verification is enabled, officials need administrator
                  approval before accessing official features.
                </p>
              </div>
            )}

            {/* NGO details */}
            {role === 'ngo' && (
              <div className="rounded-lg border border-sun-100 bg-sun-50/50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-sun-600">
                  <ShieldQuestion className="h-4 w-4" />
                  Organisation details
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="organisationName"
                      className="label"
                    >
                      Organisation name
                    </label>
                    <input
                      id="organisationName"
                      className="input"
                      {...register('organisationName')}
                    />
                    {errors.organisationName && (
                      <p className="field-error">
                        {errors.organisationName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="organisationType"
                      className="label"
                    >
                      Organisation type
                    </label>
                    <input
                      id="organisationType"
                      className="input"
                      placeholder="NGO, CSR, Trust…"
                      {...register('organisationType')}
                    />
                    {errors.organisationType && (
                      <p className="field-error">
                        {errors.organisationType.message}
                      </p>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-sun-600">
                  When role verification is enabled, organisations need administrator
                  approval before submitting support offers.
                </p>
              </div>
            )}

            {/* Password fields */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="password" className="label">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  className="input"
                  {...register('password')}
                />
                {errors.password && (
                  <p className="field-error">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="label">
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  className="input"
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword && (
                  <p className="field-error">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            {/* Create account button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary w-full"
            >
              {isSubmitting ? 'Creating account…' : 'Create Account'}
            </button>
          </form>

          {/* Login link */}
          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link
              to={
                searchParams.has('next')
                  ? `/login?next=${encodeURIComponent(
                      searchParams.get('next') ?? ''
                    )}`
                  : '/login'
              }
              className="font-semibold text-civic-600 hover:underline"
            >
              Sign in
            </Link>
          </p>

          {/* Disclaimer */}
          <p className="mt-4 text-center text-[11px] text-slate-400">
            {AI_DISCLAIMER}
          </p>
        </div>
      </div>
    </div>
  );
}
