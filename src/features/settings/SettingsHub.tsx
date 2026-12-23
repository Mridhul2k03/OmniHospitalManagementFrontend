import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { useTenant } from '@/context/useTenant'
import { useAuth } from '@/auth/useAuth'
import { useToast } from '@/components/ui/toast'
import {
  Building2,
  DollarSign,
  Save,
  Crown,
  Check,
  Sliders,
  Loader2,
  KeyRound,
  ShieldCheck,
  Users,
  BellOff,
  Plus,
} from 'lucide-react'
import { useSubscription, SUBSCRIPTION_PLANS } from '@/context/SubscriptionContext'
import { HotelSelectionsManager } from '@/features/settings/components/HotelSelectionsManager'
import { propertiesApi } from '@/api/endpoints/properties.api'
import { authApi } from '@/api/endpoints/auth.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { generateSlug, sanitizeSlugInput } from '@/utils/slug'

export const SettingsHub: React.FC = () => {
  const { activeProperty, activeOrg, propertiesList, refreshProperties } = useTenant()
  const { hasRole } = useAuth()
  const { success, error: toastError } = useToast()
  const canManageOrgAndUsers = hasRole(['org_admin', 'ceo', 'president', 'operations_director'])
  const isNewPropertySetup = !activeProperty?.id

  const [activeTab, setActiveTab] = useState<'profile' | 'selections' | 'organization' | 'staff' | 'security'>('profile')
  const [propNameOverride, setPropNameOverride] = useState<string | null>(null)
  const [propCodeOverride, setPropCodeOverride] = useState<string | null>(null)
  const [propType, setPropType] = useState<'HOTEL' | 'RESORT' | 'BOUTIQUE' | 'BUSINESS_HOTEL' | 'MOTEL' | 'VILLA'>('HOTEL')
  const [addressOverride, setAddressOverride] = useState<string | null>(null)
  const [cityOverride, setCityOverride] = useState<string | null>(null)
  const [stateOverride, setStateOverride] = useState<string | null>(null)
  const [postalCodeOverride, setPostalCodeOverride] = useState<string | null>(null)
  const [countryOverride, setCountryOverride] = useState<string | null>(null)
  const [checkInOverride, setCheckInOverride] = useState<string | null>(null)
  const [checkOutOverride, setCheckOutOverride] = useState<string | null>(null)
  const [phoneOverride, setPhoneOverride] = useState<string | null>(null)
  const [emailOverride, setEmailOverride] = useState<string | null>(null)
  const [taxRateOverride, setTaxRateOverride] = useState<string | null>(null)
  const [unitFeeOverride, setUnitFeeOverride] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const policiesQuery = useQuery({
    queryKey: QUERY_KEYS.propertyPolicies(activeProperty.id || 'none'),
    queryFn: () => propertiesApi.getPolicies(activeProperty.id),
    enabled: Boolean(activeProperty?.id),
  })

  const policyData = policiesQuery.data
  const propName = propNameOverride ?? policyData?.name ?? activeProperty.name
  const generatedPropCode = generateSlug(propName, { maxLength: 64 })
  const propCode =
    propCodeOverride !== null
      ? propCodeOverride
      : activeProperty.code || generatedPropCode
  const address = addressOverride ?? policyData?.address ?? activeProperty.address
  const city = cityOverride ?? activeProperty.city
  const stateVal = stateOverride ?? activeProperty.state
  const postalCode = postalCodeOverride ?? activeProperty.postalCode
  const country = countryOverride ?? (activeProperty.country || 'US')
  const checkInTime =
    checkInOverride ?? policyData?.checkInTime ?? policyData?.check_in_time ?? activeProperty.checkInTime
  const checkOutTime =
    checkOutOverride ?? policyData?.checkOutTime ?? policyData?.check_out_time ?? activeProperty.checkOutTime
  const phone = phoneOverride ?? policyData?.phone ?? activeProperty.phone
  const email = emailOverride ?? policyData?.email ?? activeProperty.email
  const stateTaxRate =
    taxRateOverride ??
    (policyData?.stateTaxRate !== undefined || policyData?.state_tax_rate !== undefined
      ? String(policyData?.stateTaxRate ?? policyData?.state_tax_rate)
      : '8.875')
  const cityUnitFee =
    unitFeeOverride ??
    (policyData?.cityUnitFee !== undefined || policyData?.city_unit_fee !== undefined
      ? String(policyData?.cityUnitFee ?? policyData?.city_unit_fee)
      : '1.50')

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return

    if (isNewPropertySetup) {
      const normalizedCode = generateSlug(propCode || propName, { maxLength: 64 })
      if (!propName.trim() || !normalizedCode || !address.trim() || !city.trim() || !stateVal.trim() || !postalCode.trim() || !email.trim() || !phone.trim()) {
        toastError(
          'Required Fields Missing',
          'Please enter Property Name, Code, Address, City, State, Postal Code, Telephone, and Email to create your first property.'
        )
        return
      }
      setIsSaving(true)
      try {
        await propertiesApi.createProperty({
          name: propName.trim(),
          code: normalizedCode,
          property_type: propType,
          address: address.trim(),
          city: city.trim(),
          state: stateVal.trim(),
          country: (country || 'US').trim(),
          postal_code: postalCode.trim(),
          contact_email: email.trim(),
          contact_phone: phone.trim(),
          currency: (activeOrg.currency || 'USD').slice(0, 3),
          check_in_time: checkInTime || '15:00',
          check_out_time: checkOutTime || '11:00',
        })
        await refreshProperties()
        success('Property Created & Saved', `${propName.trim()} is now active for your organization.`)
      } catch (err: unknown) {
        const apiErr = err as { error?: { message?: string }; message?: string }
        toastError('Property Creation Failed', apiErr?.error?.message || apiErr?.message || 'Could not create initial property.')
      } finally {
        setIsSaving(false)
      }
      return
    }

    setIsSaving(true)
    try {
      await propertiesApi.updatePolicies(activeProperty.id, {
        name: propName,
        phone,
        email,
        checkInTime,
        checkOutTime,
        stateTaxRate: parseFloat(stateTaxRate) || 0,
        cityUnitFee: parseFloat(cityUnitFee) || 0,
      })
      void policiesQuery.refetch()
      void refreshProperties()
      success('Property Policies Saved', 'Updated operational check-in/out parameters and profile on server.')
    } catch (err: unknown) {
      const apiErr = err as { error?: { message?: string }; message?: string }
      toastError('Save Failed', apiErr?.error?.message || apiErr?.message || 'Could not update property policies on backend.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Property & Organization Settings</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Client organization settings, property policies, master inventory options, staff access, and account security
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'profile' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Property Policies
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('selections')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'selections' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          Master Options
        </button>
        {canManageOrgAndUsers && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab('organization')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'organization' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Organization Profile
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'staff' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Staff & Roles
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'security' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
          Account Security
        </button>
        {policiesQuery.isFetching && (
          <span className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Syncing settings...
          </span>
        )}
      </div>

      {activeTab === 'profile' ? (
        <form onSubmit={handleSave} className="space-y-6">
          <Card>
            <CardHeader className="pb-3 border-b border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  <span>{isNewPropertySetup ? 'Create Your First Property' : 'Property Master Profile'}</span>
                </CardTitle>
                {propertiesList.length === 0 && (
                  <Badge variant="warning">Initial Setup Required</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-4 text-xs">
              {isNewPropertySetup && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
                  No hotel property is configured yet for <span className="font-bold">{activeOrg.name || 'your organization'}</span>. Complete the property details below and click <span className="font-bold">Create Property & Save Configuration</span>.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Property Registered Name *"
                  placeholder="e.g. Moto Res Flagship Hotel"
                  value={propName}
                  onChange={(e) => setPropNameOverride(e.target.value)}
                  required={isNewPropertySetup}
                />
                <div className="space-y-1">
                  <Input
                    label="Property Code (PMS Slug) *"
                    placeholder="Auto-generated from property name"
                    value={propCode}
                    onChange={(e) => setPropCodeOverride(sanitizeSlugInput(e.target.value, { maxLength: 64 }))}
                    helperText={isNewPropertySetup ? 'Generated automatically from Property Name (editable anytime).' : undefined}
                    disabled={!isNewPropertySetup}
                    required={isNewPropertySetup}
                  />
                  {isNewPropertySetup && propCodeOverride !== null && propName.trim() && (
                    <button
                      type="button"
                      onClick={() => setPropCodeOverride(null)}
                      className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Auto-generate from name
                    </button>
                  )}
                </div>
              </div>

              {isNewPropertySetup && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1">Property Type</label>
                      <select
                        value={propType}
                        onChange={(e) => setPropType(e.target.value as any)}
                        className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground"
                      >
                        <option value="HOTEL">Hotel</option>
                        <option value="RESORT">Resort</option>
                        <option value="BOUTIQUE">Boutique Hotel</option>
                        <option value="BUSINESS_HOTEL">Business Hotel</option>
                        <option value="MOTEL">Motel</option>
                        <option value="VILLA">Villa / Apartments</option>
                      </select>
                    </div>
                    <Input
                      label="Street Address *"
                      placeholder="123 Resort Way"
                      value={address}
                      onChange={(e) => setAddressOverride(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Input label="City *" placeholder="Miami" value={city} onChange={(e) => setCityOverride(e.target.value)} required />
                    <Input label="State / Province *" placeholder="FL" value={stateVal} onChange={(e) => setStateOverride(e.target.value)} required />
                    <Input label="Postal Code *" placeholder="33101" value={postalCode} onChange={(e) => setPostalCodeOverride(e.target.value)} required />
                    <Input label="Country" placeholder="US" value={country} onChange={(e) => setCountryOverride(e.target.value)} />
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Contact Telephone *"
                  placeholder="+1 555-0100"
                  value={phone}
                  onChange={(e) => setPhoneOverride(e.target.value)}
                  required={isNewPropertySetup}
                />
                <Input
                  label="Concierge Email *"
                  type="email"
                  placeholder="concierge@hotel.com"
                  value={email}
                  onChange={(e) => setEmailOverride(e.target.value)}
                  required={isNewPropertySetup}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Standard Check-In Time" value={checkInTime} onChange={(e) => setCheckInOverride(e.target.value)} />
                <Input label="Standard Check-Out Time" value={checkOutTime} onChange={(e) => setCheckOutOverride(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-base flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-emerald-600" />
                <span>Financial & Tax Configuration</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <span className="text-muted-foreground font-semibold block mb-1">Base Currency:</span>
                  <p className="font-mono font-bold text-foreground text-sm pt-2">{activeOrg.currency || 'USD'}</p>
                </div>
                <Input
                  label="State Hotel Occupancy Tax (%)"
                  type="number"
                  step="0.001"
                  value={stateTaxRate}
                  onChange={(e) => setTaxRateOverride(e.target.value)}
                />
                <Input
                  label="City Hotel Unit Fee ($/key/night)"
                  type="number"
                  step="0.01"
                  value={cityUnitFee}
                  onChange={(e) => setUnitFeeOverride(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <SubscriptionSettingsCard />

          <div className="flex justify-end">
            <Button type="submit" className="gap-2" disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isSaving
                ? isNewPropertySetup
                  ? 'Creating Property...'
                  : 'Saving Changes...'
                : isNewPropertySetup
                ? 'Create Property & Save Configuration'
                : 'Save Configuration Changes'}
            </Button>
          </div>
        </form>
      ) : activeTab === 'selections' ? (
        <Card>
          <CardContent className="p-6">
            <HotelSelectionsManager onNavigateToCreateProperty={() => setActiveTab('profile')} />
          </CardContent>
        </Card>
      ) : activeTab === 'organization' ? (
        <OrganizationProfileCard />
      ) : activeTab === 'staff' ? (
        <StaffDirectoryCard />
      ) : (
        <div className="space-y-6">
          <ChangePasswordCard />
          <NotificationPreferencesCard />
        </div>
      )}
    </div>
  )
}

const OrganizationProfileCard: React.FC = () => {
  const { activeOrg } = useTenant()
  const { success, error: toastError } = useToast()
  const [legalNameOverride, setLegalNameOverride] = useState<string | null>(null)
  const [emailOverride, setEmailOverride] = useState<string | null>(null)

  const orgQuery = useQuery({
    queryKey: QUERY_KEYS.organization(activeOrg.id || 'none'),
    queryFn: () => authApi.getOrganization(activeOrg.id),
    enabled: Boolean(activeOrg.id),
  })

  const updateMutation = useMutation({
    mutationFn: () =>
      authApi.updateOrganization(activeOrg.id, {
        legal_name: legalNameOverride ?? orgQuery.data?.legal_name ?? activeOrg.name,
        contact_email: emailOverride ?? orgQuery.data?.contact_email ?? '',
      }),
    onSuccess: () => {
      void orgQuery.refetch()
      success('Organization Updated', 'Organization legal profile persisted on backend.')
    },
    onError: () => {
      toastError('Update Failed', 'Could not update organization profile on backend.')
    },
  })

  const legalName = legalNameOverride ?? orgQuery.data?.legal_name ?? orgQuery.data?.name ?? activeOrg.name
  const contactEmail = emailOverride ?? orgQuery.data?.contact_email ?? ''

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-base flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <span>Client Organization Profile</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 text-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!activeOrg.id || updateMutation.isPending) return
            updateMutation.mutate()
          }}
          className="space-y-4 max-w-lg"
        >
          <Input label="Organization Name / Legal Entity" value={legalName} onChange={(e) => setLegalNameOverride(e.target.value)} />
          <Input label="Organization Code" value={activeOrg.code || orgQuery.data?.code || ''} disabled />
          <Input
            label="Primary Organization Contact Email"
            type="email"
            value={contactEmail}
            onChange={(e) => setEmailOverride(e.target.value)}
          />
          <Button type="submit" disabled={!activeOrg.id} isLoading={updateMutation.isPending}>
            Save Organization Profile
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

const StaffDirectoryCard: React.FC = () => {
  const queryClient = useQueryClient()
  const { activeOrg } = useTenant()
  const orgId = activeOrg.id || 'default'
  const { success, error: toastError } = useToast()

  const [isAddUserOpen, setIsAddUserOpen] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('FRONT_DESK')

  const usersQuery = useQuery({
    queryKey: QUERY_KEYS.orgUsers(orgId),
    queryFn: () => authApi.getUsers(),
  })

  const createUserMutation = useMutation({
    mutationFn: () =>
      authApi.createUser({
        email,
        first_name: firstName,
        last_name: lastName,
        password,
        role,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.orgUsers(orgId) })
      setIsAddUserOpen(false)
      setFirstName('')
      setLastName('')
      setEmail('')
      setPassword('')
      success('Staff Account Created', 'Organization staff user provisioned on backend.')
    },
    onError: (err: unknown) => {
      toastError('Creation Failed', (err as { message?: string })?.message || 'Unable to create user account.')
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (userId: string) => authApi.toggleUserStatus(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.orgUsers(orgId) })
      success('Account Status Updated', 'User activation status toggled on backend.')
    },
    onError: () => {
      toastError('Update Failed', 'Unable to toggle user status.')
    },
  })

  const users = usersQuery.data || []

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Organization Staff & Role Assignments</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            Users scoped strictly within your authorized hospitality organization
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setIsAddUserOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Staff User
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usersQuery.isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                  Loading organization users...
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                  No staff users returned for your organization.
                </TableCell>
              </TableRow>
            ) : (
              users.map((u: any) => (
                <TableRow key={u.id}>
                  <TableCell className="font-semibold text-xs">
                    {u.first_name || ''} {u.last_name || u.username || 'User'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{u.email}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{String(u.role || 'STAFF').toUpperCase()}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.is_active !== false ? 'success' : 'secondary'}>
                      {u.is_active !== false ? 'Active' : 'Suspended'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={toggleMutation.isPending}
                      onClick={() => toggleMutation.mutate(u.id)}
                    >
                      {u.is_active !== false ? 'Suspend' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>

      <Modal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        title="Provision Client Staff User"
        description="Creates an operational user strictly within your organization"
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (createUserMutation.isPending) return
            createUserMutation.mutate()
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-2">
            <Input label="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            <Input label="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          </div>
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Temporary Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <div>
            <label className="block font-semibold mb-1">Operational Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            >
              <option value="PROPERTY_MANAGER">Property Manager</option>
              <option value="FRONT_DESK">Front Desk</option>
              <option value="HOUSEKEEPING">Housekeeping</option>
              <option value="RESTAURANT_POS">Restaurant POS</option>
              <option value="CHEF_KITCHEN">Chef Kitchen</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="ACCOUNTANT">Accountant</option>
              <option value="HR">HR</option>
              <option value="SECURITY_STAFF">Security Staff</option>
              <option value="TRANSPORT_DISPATCHER">Transport Dispatcher</option>
              <option value="DRIVER">Driver</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsAddUserOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createUserMutation.isPending}>
              Create Staff User
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  )
}

const NotificationPreferencesCard: React.FC = () => (
  <Card className="border-dashed">
    <CardHeader className="pb-3 border-b border-border">
      <CardTitle className="text-base flex items-center gap-2">
        <BellOff className="h-4 w-4 text-muted-foreground" />
        <span>Notification Preferences</span>
        <Badge variant="outline">Backend Endpoint Pending</Badge>
      </CardTitle>
    </CardHeader>
    <CardContent className="p-6 text-xs text-muted-foreground">
      Email, SMS, and push notification preference endpoints are not yet exposed in the Django API schema (`/api/v1/`). Real-time WebSocket operational alerts remain active automatically based on your authorized role and property scope.
    </CardContent>
  </Card>
)

const ChangePasswordCard: React.FC = () => {
  const { success, error: toastError } = useToast()
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setValidationError(null)

    if (!oldPassword || !newPassword) {
      setValidationError('Both current and new passwords are required.')
      return
    }
    if (newPassword.length < 8) {
      setValidationError('New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setValidationError('New password confirmation does not match.')
      return
    }

    setIsUpdating(true)
    try {
      await authApi.changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      })
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
      success('Password Updated', 'Your account password has been changed.')
    } catch (err: unknown) {
      const apiErr = err as { message?: string }
      const message = apiErr?.message || 'Unable to change password. Verify your current password.'
      setValidationError(message)
      toastError('Password Update Failed', message)
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Update Account Password</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 text-xs">
        <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
          {validationError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {validationError}
            </div>
          )}
          <Input
            label="Current Password"
            type="password"
            autoComplete="current-password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            required
          />
          <Input
            label="New Password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Input
            label="Confirm New Password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <Button type="submit" disabled={isUpdating} className="gap-2">
            {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {isUpdating ? 'Updating Password...' : 'Change Password'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

const SubscriptionSettingsCard: React.FC = () => {
  const {
    currentPlan,
    subscriptionStatus,
    enabledModules,
    canManageSubscription,
    isUpdatingPlan,
    upgradePlan,
  } = useSubscription()
  const tiers: ('starter' | 'professional' | 'enterprise')[] = ['starter', 'professional', 'enterprise']

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-500" />
            <span>Hotel Tenant Subscription & License Plan</span>
          </CardTitle>
          <div className="flex items-center gap-2">
            {subscriptionStatus && (
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                {subscriptionStatus}
              </span>
            )}
            <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              Current Tier: {currentPlan}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-6 space-y-4 text-xs">
        {enabledModules.length > 0 && (
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <p className="font-semibold text-foreground mb-1">Active Organization Entitlements</p>
            <p className="text-[11px] text-muted-foreground">{enabledModules.join(', ')}</p>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {tiers.map((t) => {
            const plan = SUBSCRIPTION_PLANS[t]
            const isCurrent = currentPlan === t
            return (
              <div
                key={t}
                className={`rounded-xl border p-4 space-y-3 transition-all ${
                  isCurrent
                    ? 'border-amber-500 bg-amber-500/5 shadow-sm'
                    : 'border-border bg-card hover:border-border/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-foreground">{plan.name}</h4>
                  {isCurrent && (
                    <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground text-[11px]">{plan.tagline}</p>
                <div className="text-sm font-black text-foreground">
                  ${plan.monthlyPrice} <span className="text-xs font-normal text-muted-foreground">/mo</span>
                </div>
                <ul className="space-y-1 text-[11px] text-muted-foreground">
                  {plan.features.slice(0, 3).map((f) => (
                    <li key={f} className="flex items-center gap-1.5">
                      <Check className="h-3 w-3 text-emerald-500 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {!isCurrent && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full text-xs"
                    disabled={!canManageSubscription || isUpdatingPlan}
                    onClick={() => upgradePlan(t)}
                  >
                    {canManageSubscription
                      ? isUpdatingPlan
                        ? 'Updating...'
                        : `Switch to ${plan.name}`
                      : 'Admin Approval Required'}
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
