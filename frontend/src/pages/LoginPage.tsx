import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Building2, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { z } from 'zod'
import { api, getApiErrorMessage } from '../services/api'
import { useAuth } from '../context/AuthContext'
import type { ApiEnvelope, LoginResponse } from '../types/auth'

const schema = z.object({
  email: z.string().trim().email('Enter a valid email').transform((email) => email.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [serverError, setServerError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit(async (values) => {
    setServerError('')
    try {
      const response = await api.post<ApiEnvelope<LoginResponse>>('/auth/login', values)
      login(response.data.data)
      navigate('/dashboard', { replace: true })
    } catch (error: unknown) {
      setServerError(getApiErrorMessage(error, 'Unable to sign in'))
    }
  })

  const inputClass =
    'auth-input w-full rounded-lg border py-2.5 pr-3.5 pl-10 text-sm outline-none'

  return (
    <main className="auth-shell min-h-screen px-5 sm:px-8">
      <header className="auth-topbar mx-auto flex h-16 max-w-6xl items-center justify-between">
        <div className="auth-brand__logo text-base font-bold">
          <span className="auth-brand__mark"><Building2 size={17} /></span>
          Business Master
        </div>
        <span className="auth-workspace-label">
          <span className="auth-workspace-dot" />
          BUSINESS WORKSPACE
        </span>
      </header>

      <section className="auth-content flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center pb-14">
        <div className="auth-card w-full max-w-[430px] border bg-white p-7 sm:p-9">
          <div className="mb-7">
            <div className="auth-card__kicker">
              <span className="auth-card__kicker-icon"><ShieldCheck size={15} /></span>
              <span>MEMBER SIGN-IN</span>
            </div>
            <h1 className="mt-4 text-[1.8rem] font-semibold tracking-tight text-slate-900">Welcome back</h1>
            <p className="mt-1.5 text-sm text-slate-500">Sign in to manage your business workspace.</p>
          </div>

          {serverError && (
            <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <form onSubmit={onSubmit} noValidate onChange={() => setServerError('')}>
            <label className="block text-sm font-medium text-slate-700">
              Email address
              <span className="auth-input-wrap">
                <Mail className="auth-input-icon" size={16} aria-hidden="true" />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="name@business.com"
                  className={inputClass}
                  {...register('email')}
                  aria-invalid={Boolean(errors.email)}
                />
              </span>
              {errors.email && <span className="mt-1 block text-xs text-red-600">{errors.email.message}</span>}
            </label>

            <label className="mt-5 block text-sm font-medium text-slate-700">
              Password
              <span className="auth-input-wrap">
                <LockKeyhole className="auth-input-icon" size={16} aria-hidden="true" />
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className={inputClass}
                  {...register('password')}
                  aria-invalid={Boolean(errors.password)}
                />
              </span>
              {errors.password && <span className="mt-1 block text-xs text-red-600">{errors.password.message}</span>}
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="auth-submit mt-6 w-full rounded-lg px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in to Business Master'}
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>

          <p className="auth-card__register mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
            New to Business Master?{' '}
            <Link to="/register" className="font-semibold text-blue-700 hover:text-blue-800">
              Create an account
            </Link>
          </p>
        </div>
        <p className="auth-footer mt-5 text-xs">Your account gives you access to your business workspace.</p>
      </section>
    </main>
  )
}
