import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { RegisterView } from '@/features/auth/RegisterView'
import { AuthContext } from '@/auth/AuthContext'
import { authApi } from '@/api/endpoints/auth.api'

describe('Registration Email & Phone OTP Verification Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  const renderRegister = (registerMock = vi.fn()) => {
    return {
      registerMock,
      ...render(
        <AuthContext.Provider
          value={{
            user: null,
            tokens: null,
            isAuthenticated: false,
            isLoading: false,
            login: async () => {
              throw new Error('Not used in registration test')
            },
            register: registerMock,
            logout: () => {},
            switchRole: () => {},
            hasRole: () => false,
            hasPermission: () => false,
          }}
        >
          <MemoryRouter initialEntries={['/auth/register']}>
            <Routes>
              <Route path="/auth/register" element={<RegisterView />} />
              <Route path="/app/dashboard" element={<div>Client Dashboard</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      ),
    }
  }

  it('disables submit until OTP is verified via email and completes registration', async () => {
    const sendOtpSpy = vi.spyOn(authApi, 'sendRegistrationOtp').mockResolvedValue({
      success: true,
      message: 'Verification code sent via email.',
      channel: 'email',
      target: 'ja***@example.com',
      expires_in_seconds: 600,
      resend_after_seconds: 30,
    })

    const verifyOtpSpy = vi.spyOn(authApi, 'verifyRegistrationOtp').mockResolvedValue({
      success: true,
      verified: true,
      channel: 'email',
      target: 'ja***@example.com',
      verification_token: 'tok-uuid-1234',
      expires_in_seconds: 900,
      message: 'Email verified successfully.',
    })

    const registerMock = vi.fn().mockResolvedValue({
      success: true,
      message: 'Account registered and verified successfully.',
      access: 'jwt-access-123',
      refresh: 'jwt-refresh-456',
      user: {
        id: 'u-1',
        email: 'jane@example.com',
        username: 'janedoe',
        first_name: 'Jane',
        last_name: 'Doe',
        full_name: 'Jane Doe',
        role: 'ORG_ADMIN',
        is_email_verified: true,
        is_phone_verified: false,
        organization_id: 'org-1',
        organization_name: 'Skyline Group',
      },
      active_tenant: {
        id: 'org-1',
        name: 'Skyline Group',
        slug: 'skyline-group',
        code: 'skyline-group',
      },
    })

    renderRegister(registerMock)

    const submitBtn = screen.getByRole('button', { name: /Create Account \/ Register/i })
    expect(submitBtn).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('Organization name'), { target: { value: 'Skyline Group' } })
    fireEvent.change(screen.getByPlaceholderText('name@company.com'), { target: { value: 'jane@example.com' } })
    fireEvent.change(screen.getByPlaceholderText('Min 6 characters'), { target: { value: 'StrongPassword123!' } })

    fireEvent.click(screen.getByRole('button', { name: /Send Verification Code/i }))

    await waitFor(() => {
      expect(sendOtpSpy).toHaveBeenCalledWith({ channel: 'email', email: 'jane@example.com' })
      expect(screen.getByText('ja***@example.com')).toBeInTheDocument()
    })

    const otpInput = screen.getByLabelText(/6-digit verification code/i)
    fireEvent.change(otpInput, { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }))

    await waitFor(() => {
      expect(verifyOtpSpy).toHaveBeenCalledWith({
        channel: 'email',
        email: 'jane@example.com',
        otp: '123456',
      })
      expect(submitBtn).not.toBeDisabled()
    })

    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'jane@example.com',
          organization_name: 'Skyline Group',
          organization_code: 'skyline-group',
          subscription_tier: 'ENTERPRISE',
          verification_token: 'tok-uuid-1234',
        })
      )
      expect(localStorage.getItem('omni_active_tenant_id')).toBe('skyline-group')
      expect(localStorage.getItem('omni_access_token')).toBe('jwt-access-123')
      expect(localStorage.getItem('omni_refresh_token')).toBe('jwt-refresh-456')
      expect(screen.getByText('Client Dashboard')).toBeInTheDocument()
    })
  })

  it('supports phone verification channel and resets verification when edited', async () => {
    vi.spyOn(authApi, 'sendRegistrationOtp').mockResolvedValue({
      success: true,
      message: 'Verification code sent via SMS.',
      channel: 'phone',
      target: '+1555***5678',
      expires_in_seconds: 600,
      resend_after_seconds: 30,
    })

    vi.spyOn(authApi, 'verifyRegistrationOtp').mockResolvedValue({
      success: true,
      verified: true,
      channel: 'phone',
      target: '+1555***5678',
      verification_token: 'tok-phone-999',
      expires_in_seconds: 900,
      message: 'Phone verified successfully.',
    })

    renderRegister()

    fireEvent.click(screen.getByRole('button', { name: /Verify via Phone/i }))
    const phoneInput = screen.getByPlaceholderText('+15550000000')
    fireEvent.change(phoneInput, { target: { value: '+15552345678' } })

    fireEvent.click(screen.getByRole('button', { name: /Send Verification Code/i }))

    await waitFor(() => {
      expect(screen.getByText('+1555***5678')).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), { target: { value: '654321' } })
    fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }))

    const submitBtn = screen.getByRole('button', { name: /Create Account \/ Register/i })
    await waitFor(() => {
      expect(submitBtn).not.toBeDisabled()
    })

    // Editing the verified phone number invalidates verification
    fireEvent.change(phoneInput, { target: { value: '+15552349999' } })
    expect(submitBtn).toBeDisabled()
  })

  it('displays API error envelope message on failed OTP verification', async () => {
    vi.spyOn(authApi, 'sendRegistrationOtp').mockResolvedValue({
      success: true,
      message: 'Code sent',
      channel: 'email',
      target: 'u***@example.com',
      expires_in_seconds: 600,
      resend_after_seconds: 30,
    })

    vi.spyOn(authApi, 'verifyRegistrationOtp').mockRejectedValue({
      status: 400,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid verification code. 4 attempts remaining.',
      },
    })

    renderRegister()

    fireEvent.change(screen.getByPlaceholderText('name@company.com'), { target: { value: 'user@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: /Send Verification Code/i }))

    await waitFor(() => {
      expect(screen.getByLabelText(/6-digit verification code/i)).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), { target: { value: '000000' } })
    fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid verification code. 4 attempts remaining.')
    })
  })
})
