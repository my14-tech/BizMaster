import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { api, getApiErrorMessage } from '../services/api'
import { useAuth } from '../context/AuthContext'
import type { ApiEnvelope, RegisterResponse } from '../types/auth'

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  email: z.string().trim().email('Enter a valid email').transform((email) => email.toLowerCase()),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[0-9]/, 'Include a number'),
  phone: z.union([
    z.string().trim().min(7, 'Enter a valid phone number').max(20),
    z.literal(''),
  ]).optional(),
  businessName: z.string().trim().min(2, 'Enter the business name').max(150),
  category: z.string().trim().min(2, 'Select or enter a category').max(100),
  ownerName: z.string().trim().min(2, 'Enter the owner name').max(100),
  businessPhone: z.string().trim().min(7, 'Enter a valid business phone').max(20),
  businessEmail: z.string().trim().email('Enter a valid business email').transform((email) => email.toLowerCase()),
  address: z.string().trim().min(5, 'Enter the business address').max(500),
  gstin: z.string().trim().max(20).optional(),
})

type FormValues = z.infer<typeof schema>

const categories = [
  'Retail Shop',
  'Wholesale Business',
  'Clothing Showroom',
  'Furniture Business',
  'Grocery Store',
  'Electronics Shop',
  'General Trading',
]

export function RegisterPage() {
  const navigate = useNavigate()
  const { register: setSession } = useAuth()
  const [serverError, setServerError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit(async (values) => {
    setServerError('')
    try {
      const response = await api.post<ApiEnvelope<RegisterResponse>>('/auth/register', {
        name: values.name,
        email: values.email,
        password: values.password,
        phone: values.phone || undefined,
        business: {
          name: values.businessName,
          category: values.category,
          ownerName: values.ownerName,
          phone: values.businessPhone,
          email: values.businessEmail,
          address: values.address,
          gstin: values.gstin || undefined,
        },
      })
      const { user, business, accessToken } = response.data.data
      setSession({
        user,
        business: {
          id: business.id,
          name: business.name,
          category: business.category,
          logoUrl: business.logoUrl,
          role: 'OWNER',
        },
        accessToken,
      })
      navigate('/dashboard', { replace: true })
    } catch (error: unknown) {
      setServerError(getApiErrorMessage(error, 'Unable to create account'))
    }
  })

  const inputClass =
    'auth-input mt-1.5 w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none'
  const fieldError = (field: keyof FormValues) => {
    const message = errors[field]?.message
    return typeof message === 'string'
      ? <span className="mt-1 block text-xs text-red-600">{message}</span>
      : null
  }

  return (
    <main className="register-shell min-h-screen px-4 py-8 sm:px-6">
      <div className="register-card mx-auto max-w-3xl border bg-white">
        <header className="border-b border-slate-200 px-6 py-5 sm:px-8">
          <div className="text-lg font-bold text-slate-900">Business Master</div>
          <h1 className="mt-5 text-2xl font-bold text-slate-900">Create your business account</h1>
          <p className="mt-1 text-sm text-slate-500">Set up your owner account and business profile</p>
        </header>

        <form onSubmit={onSubmit} noValidate onChange={() => setServerError('')} className="px-6 py-6 sm:px-8 sm:py-8">
          {serverError && (
            <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <h2 className="mb-4 text-sm font-bold text-slate-900">Owner account</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Full name
              <input autoComplete="name" className={inputClass} {...register('name')} aria-invalid={Boolean(errors.name)} />
              {fieldError('name')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              Email address
              <input type="email" autoComplete="email" className={inputClass} {...register('email')} aria-invalid={Boolean(errors.email)} />
              {fieldError('email')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              Password
              <input type="password" autoComplete="new-password" className={inputClass} {...register('password')} aria-invalid={Boolean(errors.password)} />
              {fieldError('password')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              Phone number
              <input type="tel" autoComplete="tel" className={inputClass} {...register('phone')} aria-invalid={Boolean(errors.phone)} />
              {fieldError('phone')}
            </label>
          </div>

          <h2 className="mt-8 mb-4 text-sm font-bold text-slate-900">Business details</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Business name
              <input className={inputClass} {...register('businessName')} aria-invalid={Boolean(errors.businessName)} />
              {fieldError('businessName')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              Owner name
              <input className={inputClass} {...register('ownerName')} aria-invalid={Boolean(errors.ownerName)} />
              {fieldError('ownerName')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              Business category
              <select className={inputClass} defaultValue="" {...register('category')} aria-invalid={Boolean(errors.category)}>
                <option value="" disabled>Select category</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
              {fieldError('category')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              Business phone
              <input type="tel" className={inputClass} {...register('businessPhone')} aria-invalid={Boolean(errors.businessPhone)} />
              {fieldError('businessPhone')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              Business email
              <input type="email" className={inputClass} {...register('businessEmail')} aria-invalid={Boolean(errors.businessEmail)} />
              {fieldError('businessEmail')}
            </label>
            <label className="text-sm font-medium text-slate-700">
              GSTIN <span className="font-normal text-slate-400">(optional)</span>
              <input className={inputClass} {...register('gstin')} aria-invalid={Boolean(errors.gstin)} />
              {fieldError('gstin')}
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Business address
              <textarea rows={3} className={inputClass} {...register('address')} aria-invalid={Boolean(errors.address)} />
              {fieldError('address')}
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="auth-submit mt-7 w-full rounded-lg px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
          <p className="mt-5 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-blue-600">Sign in</Link>
          </p>
        </form>
      </div>
    </main>
  )
}
