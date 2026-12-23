import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi, OtpChannel, RegisterPayload } from '@/api/endpoints/auth.api'
import { useAuth } from '@/auth/useAuth'
import { generateSlug, sanitizeSlugInput } from '@/utils/slug'
import {
  ShieldCheck,
  Building2,
  User,
  Mail,
  Phone,
  Lock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  KeyRound,
  RefreshCw,
} from 'lucide-react'

const extractApiError = (err: unknown, fallback = 'Verification failed'): string => {
  const e = err as {
    error?: { message?: string }
    response?: { data?: { error?: { message?: string } | string; detail?: string; message?: string } }
    message?: string
  }
  if (e?.error?.message) return e.error.message
  const respErr = e?.response?.data?.error
  if (typeof respErr === 'object' && respErr?.message) return respErr.message
  if (typeof respErr === 'string') return respErr
  if (e?.response?.data?.detail) return e.response.data.detail
  if (e?.response?.data?.message) return e.response.data.message
  if (e?.message) return e.message
  return fallback
}

export const RegisterView: React.FC = () => {
  const navigate = useNavigate()
  const { register } = useAuth()

  const [verificationChannel, setVerificationChannel] = useState<OtpChannel>('email')
  const [formData, setFormData] = useState<RegisterPayload>({
    organization_name: '',
    organization_code: '',
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    username: '',
    password: '',
    role: 'ORG_ADMIN',
    subscription_tier: 'ENTERPRISE',
  })
  const [orgCodeManuallyEdited, setOrgCodeManuallyEdited] = useState(false)

  // OTP verification state
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [maskedTarget, setMaskedTarget] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const [verificationToken, setVerificationToken] = useState<string | null>(null)
  const [isSendingOtp, setIsSendingOtp] = useState(false)
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false)

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Countdown timer for OTP resend
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldown])

  const resetVerificationState = () => {
    setVerificationToken(null)
    setOtpSent(false)
    setOtpCode('')
    setMaskedTarget('')
    setResendCooldown(0)
  }

  const handleChannelSwitch = (channel: OtpChannel) => {
    if (channel === verificationChannel) return
    setError(null)
    setSuccessMessage(null)
    setVerificationChannel(channel)
    resetVerificationState()
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setError(null)

    if (name === 'organization_code') {
      setOrgCodeManuallyEdited(true)
      setFormData((prev) => ({
        ...prev,
        organization_code: sanitizeSlugInput(value, { maxLength: 64 }),
      }))
      return
    }

    if (name === 'organization_name' && !orgCodeManuallyEdited) {
      setFormData((prev) => ({
        ...prev,
        organization_name: value,
        organization_code: generateSlug(value, { maxLength: 64 }),
      }))
      return
    }

    // Reset verification if the verified target (email or phone_number) is edited
    if (name === 'email' && verificationChannel === 'email' && (verificationToken || otpSent)) {
      resetVerificationState()
    }
    if (name === 'phone_number' && verificationChannel === 'phone' && (verificationToken || otpSent)) {
      resetVerificationState()
    }

    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSendOtp = async () => {
    setError(null)
    setSuccessMessage(null)

    const targetEmail = formData.email.trim()
    const targetPhone = (formData.phone_number || '').trim()

    if (verificationChannel === 'email' && !targetEmail) {
      setError('Please enter your business email address before requesting a verification code.')
      return
    }
    if (verificationChannel === 'phone' && !targetPhone) {
      setError('Please enter your phone number (including country code) before requesting a verification code.')
      return
    }

    setIsSendingOtp(true)
    try {
      const res = await authApi.sendRegistrationOtp(
        verificationChannel === 'email'
          ? { channel: 'email', email: targetEmail }
          : { channel: 'phone', phone_number: targetPhone }
      )
      setOtpSent(true)
      setOtpCode('')
      setVerificationToken(null)
      setMaskedTarget(res.target || (verificationChannel === 'email' ? targetEmail : targetPhone))
      setResendCooldown(res.resend_after_seconds ?? 30)
      setSuccessMessage(res.message || 'Verification code sent successfully.')
    } catch (err: unknown) {
      const errObj = err as {
        error?: { details?: { resend_after_seconds?: number } }
        errors?: { resend_after_seconds?: number }
      }
      const retryAfter =
        errObj?.error?.details?.resend_after_seconds ?? errObj?.errors?.resend_after_seconds
      if (typeof retryAfter === 'number' && retryAfter > 0) {
        setResendCooldown(retryAfter)
      }
      setError(extractApiError(err, 'Failed to send verification code.'))
    } finally {
      setIsSendingOtp(false)
    }
  }

  const handleVerifyOtp = async () => {
    setError(null)
    setSuccessMessage(null)

    const cleanOtp = otpCode.trim()
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit verification code.')
      return
    }

    setIsVerifyingOtp(true)
    try {
      const res = await authApi.verifyRegistrationOtp(
        verificationChannel === 'email'
          ? { channel: 'email', email: formData.email.trim(), otp: cleanOtp }
          : { channel: 'phone', phone_number: (formData.phone_number || '').trim(), otp: cleanOtp }
      )
      if (res.verified && res.verification_token) {
        setVerificationToken(res.verification_token)
        setSuccessMessage(res.message || 'Verification completed successfully.')
      } else {
        setError(res.message || 'Verification failed.')
      }
    } catch (err: unknown) {
      setError(extractApiError(err, 'Verification failed'))
    } finally {
      setIsVerifyingOtp(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (!verificationToken) {
      setError('Please complete email or phone OTP verification before registering.')
      return
    }

    if (!formData.email.trim() || !formData.password || !formData.organization_name?.trim()) {
      setError('Please provide all required fields including organization name, email, and password.')
      return
    }

    if (verificationChannel === 'phone' && !formData.phone_number?.trim()) {
      setError('Phone number is required when verifying via phone.')
      return
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setIsLoading(true)

    try {
      const payload: RegisterPayload = {
        email: formData.email.trim(),
        phone_number: formData.phone_number?.trim() || undefined,
        password: formData.password,
        first_name: formData.first_name?.trim() || undefined,
        last_name: formData.last_name?.trim() || undefined,
        username: formData.username?.trim() || undefined,
        organization_name: formData.organization_name?.trim(),
        organization_code: formData.organization_code?.trim(),
        role: 'ORG_ADMIN',
        subscription_tier: formData.subscription_tier || 'ENTERPRISE',
        verification_token: verificationToken,
      }

      const res = register ? await register(payload) : await authApi.register(payload)

      if (res.active_tenant?.code) {
        localStorage.setItem('omni_active_tenant_id', res.active_tenant.code)
      }
      if (res.access) {
        localStorage.setItem('omni_access_token', res.access)
        localStorage.setItem('hms_access_token', res.access)
      }
      if (res.refresh) {
        localStorage.setItem('omni_refresh_token', res.refresh)
        localStorage.setItem('hms_refresh_token', res.refresh)
      }

      setSuccessMessage(res.message || 'Account registered and verified successfully.')
      navigate('/app/dashboard', { replace: true })
    } catch (err: unknown) {
      setError(extractApiError(err, 'Failed to register property organization. Please try again.'))
    } finally {
      setIsLoading(false)
    }
  }

  const isTargetVerified = Boolean(verificationToken)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-500 uppercase tracking-wide">
            Enterprise Onboarding
          </span>
        </div>
        <h2 className="text-xl font-bold tracking-tight text-foreground mt-1.5">
          Register New Hospitality Organization
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Verify your email or phone via OTP, then provision your property tenant and administrator account.
        </p>
      </div>

      {/* Security Badge */}
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-400">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>Multi-Tenant Isolated Environment &bull; OTP Identity Verification</span>
      </div>

      {/* Status Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive animate-in fade-in"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{error}</div>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400 animate-in fade-in"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{successMessage}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Organization / Property Info */}
        <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <Building2 className="h-4 w-4 text-amber-500" />
            <span>Hospitality Organization Profile</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Organization / Property Name *</label>
              <input
                type="text"
                name="organization_name"
                required
                placeholder="Organization name"
                value={formData.organization_name}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Subdomain / Tenant Slug *</label>
                {orgCodeManuallyEdited && formData.organization_name?.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrgCodeManuallyEdited(false)
                      setFormData((prev) => ({
                        ...prev,
                        organization_code: generateSlug(prev.organization_name || '', { maxLength: 64 }),
                      }))
                    }}
                    className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="text"
                name="organization_code"
                required
                placeholder="organization-slug"
                value={formData.organization_code}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Subscription Tier *</label>
            <select
              name="subscription_tier"
              value={formData.subscription_tier}
              onChange={handleChange}
              className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-hidden cursor-pointer"
            >
              <option value="STARTER">Starter Plan ($199/mo &bull; Front Office & Basic PMS)</option>
              <option value="PROFESSIONAL">Professional Plan ($499/mo &bull; POS, KDS, Housekeeping, Transport)</option>
              <option value="ENTERPRISE">Enterprise Plan ($1,299/mo &bull; Dynamic Pricing, OTA, Shareholder)</option>
            </select>
          </div>
        </div>

        {/* Administrator Account & OTP Verification */}
        <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <User className="h-4 w-4 text-amber-500" />
              <span>Primary Administrator Account</span>
            </div>
            {isTargetVerified && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3" />
                Verified
              </span>
            )}
          </div>

          {/* Verification Channel Toggle */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-muted-foreground">Verification Method</span>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => handleChannelSwitch('email')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  verificationChannel === 'email'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Verify via Email
              </button>
              <button
                type="button"
                onClick={() => handleChannelSwitch('phone')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  verificationChannel === 'phone'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Phone className="h-3.5 w-3.5" />
                Verify via Phone
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">First Name</label>
              <input
                type="text"
                name="first_name"
                placeholder="First name"
                value={formData.first_name}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Last Name</label>
              <input
                type="text"
                name="last_name"
                placeholder="Last name"
                value={formData.last_name}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-hidden"
              />
            </div>
          </div>

          {/* Email Field + Send OTP Button when channel === 'email' */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground">Business Email *</label>
              {verificationChannel === 'email' && isTargetVerified && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </span>
              )}
            </div>
            <div className="mt-1 flex gap-2">
              <div className="relative flex-1">
                <Mail className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="name@company.com"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-border bg-card pl-8 pr-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              {verificationChannel === 'email' && !isTargetVerified && (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp || (otpSent && resendCooldown > 0)}
                  className="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSendingOtp
                    ? 'Sending...'
                    : otpSent
                    ? resendCooldown > 0
                      ? `Resend (${resendCooldown}s)`
                      : 'Resend Code'
                    : 'Send Verification Code'}
                </button>
              )}
            </div>
          </div>

          {/* Phone Field + Send OTP Button when channel === 'phone' */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground">
                Phone Number {verificationChannel === 'phone' ? '*' : '(Optional)'}
              </label>
              {verificationChannel === 'phone' && isTargetVerified && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </span>
              )}
            </div>
            <div className="mt-1 flex gap-2">
              <div className="relative flex-1">
                <Phone className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="tel"
                  name="phone_number"
                  required={verificationChannel === 'phone'}
                  placeholder="+15550000000"
                  value={formData.phone_number}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-border bg-card pl-8 pr-3 py-2 text-xs font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              {verificationChannel === 'phone' && !isTargetVerified && (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp || (otpSent && resendCooldown > 0)}
                  className="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSendingOtp
                    ? 'Sending...'
                    : otpSent
                    ? resendCooldown > 0
                      ? `Resend (${resendCooldown}s)`
                      : 'Resend Code'
                    : 'Send Verification Code'}
                </button>
              )}
            </div>
          </div>

          {/* 6-Digit OTP Verification Box */}
          {otpSent && !isTargetVerified && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2.5 animate-in fade-in">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-amber-500" />
                  Enter 6-digit code sent to <code className="font-mono text-amber-600 dark:text-amber-400">{maskedTarget}</code>
                </span>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp || resendCooldown > 0}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  {resendCooldown > 0 ? `Resend Code (${resendCooldown}s)` : 'Resend Code'}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit OTP"
                  value={otpCode}
                  onChange={(e) => {
                    setError(null)
                    setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }}
                  aria-label="6-digit verification code"
                  className="flex-1 rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono tracking-widest text-foreground focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
                />
                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={isVerifyingOtp || otpCode.length !== 6}
                  className="shrink-0 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isVerifyingOtp ? 'Verifying...' : 'Verify Code'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Admin Username</label>
              <input
                type="text"
                name="username"
                placeholder="Optional (defaults to email handle)"
                value={formData.username}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono text-foreground focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Admin Password *</label>
              <div className="relative mt-1">
                <Lock className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="password"
                  name="password"
                  required
                  placeholder="Min 6 characters"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-border bg-card pl-8 pr-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading || !verificationToken}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 py-2.5 text-xs font-bold text-white shadow-md shadow-amber-600/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <span>Provisioning Organization...</span>
          ) : (
            <>
              <span>Create Account / Register</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="text-center pt-2 border-t border-border/60">
        <p className="text-xs text-muted-foreground">
          Already have an existing property organization?{' '}
          <Link
            to="/auth/login"
            className="font-bold text-amber-500 hover:text-amber-400 hover:underline transition-colors"
          >
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  )
}
export default RegisterView
