import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { toCents, fromCents, sumCents, subtractMoney, addMoney, createIdempotencyKey } from '@/utils/money'
import { generateSlug, sanitizeSlugInput } from '@/utils/slug'
import { extractApiErrorMessage } from '@/utils/errors'
import { foliosApi } from '@/api/endpoints/folios.api'
import { loyaltyApi } from '@/api/endpoints/loyalty.api'
import { dynamicPricingApi } from '@/api/endpoints/pricing.api'
import { propertiesApi } from '@/api/endpoints/properties.api'
import { roomsApi } from '@/api/endpoints/rooms.api'
import { availabilityApi } from '@/api/endpoints/availability.api'
import { reservationsApi } from '@/api/endpoints/reservations.api'
import { cloakroomApi } from '@/api/endpoints/operations.api'
import { transportApi } from '@/api/endpoints/transport.api'
import { apiClient } from '@/api/client/axios'
import { wsManager } from '@/api/client/websocket'
import { DynamicPricingHub } from '@/features/pricing/DynamicPricingHub'
import { SettingsHub } from '@/features/settings/SettingsHub'
import { HotelSelectionsManager } from '@/features/settings/components/HotelSelectionsManager'
import { ReservationsHub } from '@/features/reservations/ReservationsHub'
import { DigitalCheckInView } from '@/features/reservations/DigitalCheckInView'
import { FrontDeskHub } from '@/features/frontdesk/FrontDeskHub'
import { CloakroomHub } from '@/features/cloakroom/CloakroomHub'
import { TransportHub } from '@/features/transport/TransportHub'
import { ToastProvider } from '@/components/ui/toast'
import { TenantContext } from '@/context/TenantContext'
import { AuthContext } from '@/auth/AuthContext'
import { SubscriptionProvider } from '@/context/SubscriptionContext'

describe('Segment 04 — Hospitality Modules, Money Precision & API Contracts', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('performs exact integer-cent arithmetic without floating-point drift', () => {
    // Classic JS float issue: 0.1 + 0.2 === 0.30000000000000004
    expect(addMoney(0.1, 0.2)).toBe(0.3)
    expect(subtractMoney(100.1, 0.05)).toBe(100.05)
    expect(toCents('1,234.56')).toBe(123456)
    expect(fromCents(sumCents([19.99, 0.01, '10.00']))).toBe(30)

    const key1 = createIdempotencyKey('pay')
    const key2 = createIdempotencyKey('pay')
    expect(key1.startsWith('pay-')).toBe(true)
    expect(key1).not.toBe(key2)
  })

  it('uses exact backend balances and non-voided charge taxes in foliosApi without float 0.9/0.1 heuristics', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [
        {
          id: 'fol-1',
          folio_number: 'FOL-1001',
          guest_name: 'Jane Doe',
          room_number: '501',
          total_charges: '118.00',
          total_payments: '50.00',
          balance: '68.00',
          status: 'OPEN',
          charge_events: [
            {
              id: 'chg-1',
              source: 'ROOM',
              description: 'Room Night',
              amount: '100.00',
              tax_amount: '18.00',
              total_amount: '118.00',
              status: 'POSTED',
            },
            {
              id: 'chg-2',
              source: 'SPA',
              description: 'Voided Charge',
              amount: '40.00',
              tax_amount: '5.00',
              total_amount: '45.00',
              status: 'VOIDED',
            },
          ],
          payments: [],
        },
      ],
    })

    const folios = await foliosApi.getFolios()
    expect(folios).toHaveLength(1)
    expect(folios[0].totalAmount).toBe(118)
    expect(folios[0].totalTax).toBe(18)
    expect(folios[0].subtotal).toBe(100)
    expect(folios[0].balanceDue).toBe(68)
  })

  it('sends Idempotency-Key headers on charge and payment mutations', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { payment_id: 'pay-99' } })

    await foliosApi.settlePayment('fol-1', {
      amount: 68,
      paymentMethod: 'credit_card',
      idempotencyKey: 'pay-fixed-key-1',
    })

    expect(postSpy).toHaveBeenCalledWith(
      '/folios/fol-1/payments/',
      expect.objectContaining({
        amount: 68,
        idempotency_key: 'pay-fixed-key-1',
      }),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Idempotency-Key': 'pay-fixed-key-1',
        }),
      })
    )
  })

  it('calls the exact backend review respond endpoint /loyalty/{id}/respond/', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { status: 'responded' } })
    await loyaltyApi.respondToReview('rev-42', 'Thank you for your feedback!')

    expect(postSpy).toHaveBeenCalledWith('/loyalty/rev-42/respond/', {
      responseText: 'Thank you for your feedback!',
    })
  })

  it('renders an honest empty state in DynamicPricingHub instead of inventing surge pricing math', async () => {
    vi.spyOn(dynamicPricingApi, 'getRules').mockResolvedValue([])
    vi.spyOn(dynamicPricingApi, 'getEffectiveRates').mockResolvedValue([])
    vi.spyOn(dynamicPricingApi, 'getDemandBands').mockResolvedValue({
      currentBand: 'normal',
      occupancyPace: '52% Occupied',
      surgeMultiplier: 1.0,
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <TenantContext.Provider
            value={{
              activeOrg: { id: 'org-1', name: 'Horizon', code: 'HRZ', currency: 'USD', createdAt: '2026-01-01' },
              activeProperty: {
                id: 'prop-1',
                organizationId: 'org-1',
                name: 'Horizon Palace',
                code: 'HP-1',
                type: 'hotel',
                address: '',
                city: '',
                state: '',
                country: '',
                postalCode: '',
                phone: '',
                email: '',
                checkInTime: '15:00',
                checkOutTime: '11:00',
                totalRooms: 0,
                activeRooms: 0,
                status: 'active',
              },
              propertiesList: [],
              isLoadingProperties: false,
              setActivePropertyById: () => {},
              refreshProperties: async () => {},
            }}
          >
            <DynamicPricingHub />
          </TenantContext.Provider>
        </ToastProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(
        screen.getByText(/No dynamic pricing rules configured on backend for this property/i)
      ).toBeInTheDocument()
    })
  })

  it('manages channel subscriptions and replay requests cleanly in wsManager', () => {
    const sendSpy = vi.spyOn(wsManager, 'sendFrame').mockImplementation(() => {})
    const cb = vi.fn()
    const unsubscribe = wsManager.subscribe('kot_prop-1', cb)

    expect(sendSpy).toHaveBeenCalledWith({ action: 'subscribe', channel: 'kot_prop-1' })

    wsManager.requestReplay('kot', 'prop-1')
    expect(sendSpy).toHaveBeenCalledWith({
      action: 'replay',
      channel: 'kot',
      since: 0,
      propertyId: 'prop-1',
    })

    unsubscribe()
    expect(sendSpy).toHaveBeenCalledWith({ action: 'unsubscribe', channel: 'kot_prop-1' })
  })

  it('allows creating and saving the first property in SettingsHub when no property exists yet', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} })
    const createPropertySpy = vi.spyOn(propertiesApi, 'createProperty').mockResolvedValue({
      id: 'prop-new-1',
      name: 'Moto Res Flagship',
      code: 'moto-res-01',
    } as never)
    const refreshPropertiesMock = vi.fn(async () => {})

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthContext.Provider
            value={{
              user: {
                id: 'u-1',
                email: 'owner@motores.com',
                firstName: 'Moto',
                lastName: 'Res',
                role: 'org_admin',
                organizationId: 'org-1',
                organizationName: 'Moto Res Group',
                propertyIds: [],
                permissions: [],
              },
              activeTenant: {
                id: 'org-1',
                name: 'Moto Res Group',
                slug: 'moto-res',
                code: 'moto-res',
                subscription_tier: 'enterprise',
              },
              tokens: null,
              isAuthenticated: true,
              isLoading: false,
              login: vi.fn(),
              logout: vi.fn(),
              switchRole: vi.fn(),
              hasRole: () => true,
              hasPermission: () => true,
            }}
          >
            <SubscriptionProvider>
              <TenantContext.Provider
                value={{
                  activeOrg: { id: 'org-1', name: 'Moto Res Group', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                  activeProperty: {
                    id: '',
                    organizationId: 'org-1',
                    name: '',
                    code: '',
                    type: 'hotel',
                    address: '',
                    city: '',
                    state: '',
                    country: 'US',
                    postalCode: '',
                    phone: '',
                    email: '',
                    checkInTime: '15:00',
                    checkOutTime: '11:00',
                    totalRooms: 0,
                    activeRooms: 0,
                    status: 'active',
                  },
                  propertiesList: [],
                  isLoadingProperties: false,
                  setActivePropertyById: () => {},
                  refreshProperties: refreshPropertiesMock,
                }}
              >
                <SettingsHub />
              </TenantContext.Provider>
            </SubscriptionProvider>
          </AuthContext.Provider>
        </ToastProvider>
      </QueryClientProvider>
    )

    const submitBtn = screen.getByRole('button', { name: /Create Property & Save Configuration/i })
    expect(submitBtn).not.toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('e.g. Moto Res Flagship Hotel'), { target: { value: 'Moto Prop1' } })
    expect(screen.getByPlaceholderText('Auto-generated from property name')).toHaveValue('moto-prop1')
    fireEvent.change(screen.getByPlaceholderText('123 Resort Way'), { target: { value: '100 Ocean Dr' } })
    fireEvent.change(screen.getByPlaceholderText('Miami'), { target: { value: 'Miami' } })
    fireEvent.change(screen.getByPlaceholderText('FL'), { target: { value: 'FL' } })
    fireEvent.change(screen.getByPlaceholderText('33101'), { target: { value: '33101' } })
    fireEvent.change(screen.getByPlaceholderText('+1 555-0100'), { target: { value: '+15551234567' } })
    fireEvent.change(screen.getByPlaceholderText('concierge@hotel.com'), { target: { value: 'concierge@motores.com' } })

    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(createPropertySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Moto Prop1',
          code: 'moto-prop1',
          address: '100 Ocean Dr',
          city: 'Miami',
          state: 'FL',
          postal_code: '33101',
          contact_phone: '+15551234567',
          contact_email: 'concierge@motores.com',
        })
      )
      expect(refreshPropertiesMock).toHaveBeenCalledTimes(1)
    })
  })

  it('auto-generates and allows live editing of slugs in HotelSelectionsManager and slug helpers', async () => {
    expect(generateSlug('Sample Category 1', { maxLength: 32 })).toBe('sample-category-1')
    expect(generateSlug('Best Available Rate', { uppercase: true, maxLength: 32 })).toBe('BEST-AVAILABLE-RATE')
    expect(sanitizeSlugInput('my custom slug-', { maxLength: 32 })).toBe('my-custom-slug-')

    vi.spyOn(roomsApi, 'getRoomTypes').mockResolvedValue([])
    vi.spyOn(propertiesApi, 'getFloors').mockResolvedValue([])
    vi.spyOn(roomsApi, 'getAmenities').mockResolvedValue([])
    vi.spyOn(propertiesApi, 'getBuildings').mockResolvedValue([])
    const createRoomTypeSpy = vi.spyOn(roomsApi, 'createRoomType').mockResolvedValue({
      id: 'rt-1',
      propertyId: 'prop-1',
      name: 'Sample Category 1',
      code: 'custom-cat-1',
      description: '',
      baseOccupancy: 2,
      maxOccupancy: 2,
      basePrice: 250,
      amenities: [],
      bedType: 'King',
      images: [],
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthContext.Provider
              value={{
                user: {
                  id: 'u-1',
                  email: 'owner@motores.com',
                  firstName: 'Moto',
                  lastName: 'Res',
                  role: 'org_admin',
                  organizationId: 'org-1',
                  organizationName: 'Moto Res Group',
                  propertyIds: ['prop-1'],
                  permissions: ['*'],
                },
                tokens: null,
                isAuthenticated: true,
                isLoading: false,
                login: vi.fn(),
                logout: vi.fn(),
                switchRole: vi.fn(),
                hasRole: () => true,
                hasPermission: () => true,
              }}
            >
              <TenantContext.Provider
                value={{
                  activeOrg: { id: 'org-1', name: 'Moto Res Group', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                  activeProperty: {
                    id: 'prop-1',
                    organizationId: 'org-1',
                    name: 'Moto Prop1',
                    code: 'moto-prop1',
                    type: 'hotel',
                    address: '100 Ocean Dr',
                    city: 'Miami',
                    state: 'FL',
                    country: 'US',
                    postalCode: '33101',
                    phone: '+15551234567',
                    email: 'concierge@motores.com',
                    checkInTime: '15:00',
                    checkOutTime: '11:00',
                    totalRooms: 0,
                    activeRooms: 0,
                    status: 'active',
                  },
                  propertiesList: [
                    {
                      id: 'prop-1',
                      organizationId: 'org-1',
                      name: 'Moto Prop1',
                      code: 'moto-prop1',
                      type: 'hotel',
                      address: '100 Ocean Dr',
                      city: 'Miami',
                      state: 'FL',
                      country: 'US',
                      postalCode: '33101',
                      phone: '+15551234567',
                      email: 'concierge@motores.com',
                      checkInTime: '15:00',
                      checkOutTime: '11:00',
                      totalRooms: 0,
                      activeRooms: 0,
                      status: 'active',
                    },
                  ],
                  isLoadingProperties: false,
                  setActivePropertyById: () => {},
                  refreshProperties: async () => {},
                }}
              >
                <HotelSelectionsManager initialSubTab="types" />
              </TenantContext.Provider>
            </AuthContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: /Add Room Type/i }))

    const nameInput = screen.getByPlaceholderText('e.g. Oceanfront Executive King, Garden Villa')
    const slugInput = screen.getByPlaceholderText('auto-generated-slug')

    fireEvent.change(nameInput, { target: { value: 'Sample Category 1' } })
    expect(slugInput).toHaveValue('sample-category-1')

    // User edits slug manually anytime
    fireEvent.change(slugInput, { target: { value: 'custom cat 1' } })
    expect(slugInput).toHaveValue('custom-cat-1')

    // Clicking Auto restores generated slug from Category Name
    fireEvent.click(screen.getByRole('button', { name: /^Auto$/i }))
    expect(slugInput).toHaveValue('sample-category-1')

    // Edit once more and submit custom slug
    fireEvent.change(slugInput, { target: { value: 'custom-cat-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Create Room Category/i }))

    await waitFor(() => {
      expect(createRoomTypeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Sample Category 1',
          code: 'custom-cat-1',
        })
      )
    })
  })

  it('omits empty property on room/type creation and extracts 400 VALIDATION_ERROR details', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { id: 'rt-1', name: 'Deluxe King', code: 'deluxe-king', base_price: '300.00' },
    })

    await roomsApi.createRoomType({
      name: 'Deluxe King',
      basePrice: 300,
      maxOccupancy: 1,
      propertyId: '',
    })

    expect(postSpy).toHaveBeenCalledWith(
      '/rooms/types/',
      expect.not.objectContaining({ property: '' })
    )
    expect(postSpy).toHaveBeenCalledWith(
      '/rooms/types/',
      expect.objectContaining({
        base_occupancy: 1,
        max_occupancy: 1,
      })
    )

    const validationMsg = extractApiErrorMessage({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: "property: No active property exists for organization 'moto-res'. Create a property first before creating a room type.",
        details: {
          property: ["No active property exists for organization 'moto-res'. Create a property first before creating a room type."],
        },
      },
    })
    expect(validationMsg).toContain('Create a property first before creating a room type.')

    vi.spyOn(roomsApi, 'getRoomTypes').mockResolvedValue([])
    vi.spyOn(propertiesApi, 'getFloors').mockResolvedValue([])
    vi.spyOn(roomsApi, 'getAmenities').mockResolvedValue([])
    vi.spyOn(propertiesApi, 'getBuildings').mockResolvedValue([])
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthContext.Provider
              value={{
                user: {
                  id: 'u-1',
                  email: 'owner@motores.com',
                  firstName: 'Moto',
                  lastName: 'Res',
                  role: 'org_admin',
                  organizationId: 'org-1',
                  organizationName: 'Moto Res Group',
                  propertyIds: [],
                  permissions: ['*'],
                },
                tokens: null,
                isAuthenticated: true,
                isLoading: false,
                login: vi.fn(),
                logout: vi.fn(),
                switchRole: vi.fn(),
                hasRole: () => true,
                hasPermission: () => true,
              }}
            >
              <TenantContext.Provider
                value={{
                  activeOrg: { id: 'org-1', name: 'Moto Res Group', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                  activeProperty: {
                    id: '',
                    organizationId: 'org-1',
                    name: '',
                    code: '',
                    type: 'hotel',
                    address: '',
                    city: '',
                    state: '',
                    country: 'US',
                    postalCode: '',
                    phone: '',
                    email: '',
                    checkInTime: '15:00',
                    checkOutTime: '11:00',
                    totalRooms: 0,
                    activeRooms: 0,
                    status: 'active',
                  },
                  propertiesList: [],
                  isLoadingProperties: false,
                  setActivePropertyById: () => {},
                  refreshProperties: async () => {},
                }}
              >
                <HotelSelectionsManager initialSubTab="types" />
              </TenantContext.Provider>
            </AuthContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    expect(screen.getByText(/Property Setup Required First/i)).toBeInTheDocument()
  })

  it('allows modifying check-in/out time, room category/unit, occupancy, source, and special requests in ReservationsHub', async () => {
    vi.spyOn(reservationsApi, 'getReservations').mockResolvedValue([
      {
        id: 'res-1',
        code: 'RES-MOTO-001',
        propertyId: 'prop-1',
        propertyName: 'Moto Hotel 1',
        guest: {
          id: 'g-1',
          firstName: 'Mridhul',
          lastName: 'Krishna',
          email: 'mridhul@example.com',
          phone: '+15550101',
          idType: 'passport',
          idNumber: 'P123',
          country: 'US',
          vipStatus: 'standard',
          totalStays: 1,
          totalSpend: 500,
        },
        roomTypeId: 'rt-1',
        roomTypeName: 'Deluxe King',
        roomId: 'rm-101',
        roomNumber: '101',
        checkInDate: '2026-12-11',
        checkOutDate: '2026-12-14',
        checkInTime: '15:00',
        checkOutTime: '11:00',
        nightsCount: 3,
        adultsCount: 1,
        childrenCount: 0,
        status: 'confirmed',
        totalAmount: 900,
        paidAmount: 0,
        balanceAmount: 900,
        channel: 'direct',
        createdDate: '2026-12-11',
        specialRequests: '',
      },
    ])
    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([
      {
        id: 'rm-101',
        propertyId: 'prop-1',
        roomNumber: '101',
        floorNumber: 1,
        roomTypeId: 'rt-1',
        roomTypeName: 'Deluxe King',
        currentRate: 300,
        status: 'available',
        isClean: true,
        isOccupied: false,
        isSmoking: false,
        features: [],
        maxOccupancy: 2,
      },
    ])
    vi.spyOn(roomsApi, 'getRoomTypes').mockResolvedValue([
      {
        id: 'rt-1',
        propertyId: 'prop-1',
        name: 'Deluxe King',
        code: 'deluxe-king',
        description: '',
        baseOccupancy: 2,
        maxOccupancy: 3,
        basePrice: 300,
        amenities: [],
        bedType: 'King',
        images: [],
      },
    ])
    const modifySpy = vi.spyOn(reservationsApi, 'modifyReservation').mockResolvedValue({} as never)

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <TenantContext.Provider
              value={{
                activeOrg: { id: 'org-1', name: 'Moto Res', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                activeProperty: {
                  id: 'prop-1',
                  organizationId: 'org-1',
                  name: 'Moto Hotel 1',
                  code: 'moto-hotel-1',
                  type: 'hotel',
                  address: '',
                  city: '',
                  state: '',
                  country: 'US',
                  postalCode: '',
                  phone: '',
                  email: '',
                  checkInTime: '15:00',
                  checkOutTime: '11:00',
                  totalRooms: 1,
                  activeRooms: 1,
                  status: 'active',
                },
                propertiesList: [],
                isLoadingProperties: false,
                setActivePropertyById: () => {},
                refreshProperties: async () => {},
              }}
            >
              <ReservationsHub />
            </TenantContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('RES-MOTO-001')).toBeInTheDocument()
    })

    // Click the Edit button in the row actions
    const row = screen.getByText('RES-MOTO-001').closest('tr')!
    const actionButtons = row.querySelectorAll('button')
    fireEvent.click(actionButtons[0])

    expect(screen.getByText(/Modify Reservation \(RES-MOTO-001\)/i)).toBeInTheDocument()

    const timeInputs = document.querySelectorAll('input[type="time"]')
    fireEvent.change(timeInputs[0], { target: { value: '14:30' } })
    fireEvent.change(timeInputs[1], { target: { value: '10:30' } })

    const numberInputs = document.querySelectorAll('input[type="number"]')
    fireEvent.change(numberInputs[0], { target: { value: '2' } })
    fireEvent.change(numberInputs[1], { target: { value: '1' } })

    fireEvent.change(screen.getByPlaceholderText(/Late check-in arrival/i), {
      target: { value: 'Early arrival and baby crib' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }))

    await waitFor(() => {
      expect(modifySpy).toHaveBeenCalledWith(
        'res-1',
        expect.objectContaining({
          check_in_date: '2026-12-11',
          check_out_date: '2026-12-14',
          check_in_time: '14:30',
          check_out_time: '10:30',
          room_type_id: 'rt-1',
          room_id: 'rm-101',
          total_adults: 2,
          total_children: 1,
          source: 'DIRECT',
          special_requests: 'Early arrival and baby crib',
        })
      )
    })
  })

  it('ReservationsHub renders Details, Folio, and Check-Out actions for in_house reservations', async () => {
    vi.spyOn(reservationsApi, 'getReservations').mockResolvedValue([
      {
        id: 'res-inhouse-1',
        code: 'RES-MOTO-INHOUSE',
        propertyId: 'prop-1',
        propertyName: 'Moto Hotel 1',
        guest: {
          id: 'g-1',
          firstName: 'Mridhul',
          lastName: 'Krishna',
          email: 'mridhul@example.com',
          phone: '',
          idType: 'passport',
          idNumber: '',
          country: 'IN',
          totalStays: 1,
          totalSpend: 900,
        },
        roomTypeId: 'rt-1',
        roomTypeName: 'Low Cat',
        roomId: 'rm-101',
        roomNumber: '101',
        checkInDate: '2026-12-11',
        checkOutDate: '2026-12-14',
        checkInTime: '15:00',
        checkOutTime: '11:00',
        nightsCount: 3,
        adultsCount: 1,
        childrenCount: 0,
        status: 'in_house',
        totalAmount: 900,
        paidAmount: 0,
        balanceAmount: 900,
        channel: 'direct',
        createdDate: '2026-12-11',
        specialRequests: '',
      },
    ])
    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([])
    vi.spyOn(roomsApi, 'getRoomTypes').mockResolvedValue([])
    const checkOutSpy = vi.spyOn(reservationsApi, 'checkOut').mockResolvedValue({} as never)

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <TenantContext.Provider
              value={{
                activeOrg: { id: 'org-1', name: 'Moto Res', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                activeProperty: {
                  id: 'prop-1',
                  organizationId: 'org-1',
                  name: 'Moto Hotel 1',
                  code: 'moto-hotel-1',
                  type: 'hotel',
                  address: '',
                  city: '',
                  state: '',
                  country: 'US',
                  postalCode: '',
                  phone: '',
                  email: '',
                  checkInTime: '15:00',
                  checkOutTime: '11:00',
                  totalRooms: 1,
                  activeRooms: 1,
                  status: 'active',
                },
                propertiesList: [],
                isLoadingProperties: false,
                setActivePropertyById: () => {},
                refreshProperties: async () => {},
              }}
            >
              <ReservationsHub />
            </TenantContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('RES-MOTO-INHOUSE')).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: /Details/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Folio/i })).toBeInTheDocument()
    const checkOutBtn = screen.getByRole('button', { name: /Check-Out/i })
    expect(checkOutBtn).toBeInTheDocument()

    fireEvent.click(checkOutBtn)
    expect(screen.getByText(/Confirm Guest Check-Out/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Complete Check-Out/i }))
    await waitFor(() => {
      expect(checkOutSpy).toHaveBeenCalledWith('res-inhouse-1', { settlementMethod: 'CARD' })
    })
  })

  it('availabilityApi preserves top-level response fields and formats dates as YYYY-MM-DD', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        property_id: 'prop-1',
        check_in: '2026-12-13',
        check_out: '2026-12-15',
        total_nights: 2,
        available_room_types: [],
        available_rooms: [
          {
            id: 'rm-2',
            room_id: 'rm-2',
            room_number: '102',
            room_type_id: 'rt-1',
            room_type_name: 'Deluxe King',
            floor_id: null,
            floor_name: null,
            floor_number: 1,
            status: 'AVAILABLE',
            nightly_rate: 250,
            total_nights: 2,
            estimated_total: 500,
            created_at: '2026-12-12T10:00:00Z',
            is_default: true,
          },
        ],
        default_room_id: 'rm-2',
        default_room: null,
      },
    } as never)

    const result = await availabilityApi.searchAvailability({
      property_id: 'prop-1',
      check_in: '13-12-2026',
      check_out: '15-12-2026',
      adults: 2,
    })

    expect(getSpy).toHaveBeenCalledWith('/availability/search/', {
      params: {
        property_id: 'prop-1',
        check_in: '2026-12-13',
        check_out: '2026-12-15',
        adults: 2,
      },
    })
    expect(result.default_room_id).toBe('rm-2')
    expect(result.available_rooms).toHaveLength(1)
    expect(result.available_rooms[0].is_default).toBe(true)
  })

  it('FrontDeskHub Walk-In modal auto-fetches live availability, pre-selects default_room_id, and submits WalkInCreatePayload', async () => {
    vi.spyOn(reservationsApi, 'getReservations').mockResolvedValue([])
    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([])
    const availSpy = vi.spyOn(availabilityApi, 'searchAvailability').mockResolvedValue({
      success: true,
      property_id: 'prop-1',
      check_in: '2026-12-13',
      check_out: '2026-12-15',
      total_nights: 2,
      available_room_types: [],
      available_rooms: [
        {
          id: 'rm-101',
          room_id: 'rm-101',
          room_number: '101',
          room_type_id: 'rt-1',
          room_type_name: 'Standard',
          floor_id: null,
          floor_name: null,
          floor_number: 1,
          status: 'AVAILABLE',
          nightly_rate: 150,
          total_nights: 2,
          estimated_total: 300,
          created_at: '2026-12-10T10:00:00Z',
          is_default: false,
        },
        {
          id: 'rm-105',
          room_id: 'rm-105',
          room_number: '105',
          room_type_id: 'rt-2',
          room_type_name: 'Suite',
          floor_id: null,
          floor_name: null,
          floor_number: 1,
          status: 'AVAILABLE',
          nightly_rate: 320,
          total_nights: 2,
          estimated_total: 640,
          created_at: '2026-12-12T10:00:00Z',
          is_default: true,
        },
      ],
      default_room_id: 'rm-105',
      default_room: null,
    })

    const createSpy = vi.spyOn(reservationsApi, 'createWalkInBooking').mockResolvedValue({
      id: 'res-new-1',
      code: 'RES-MOTO-WALKIN',
    } as never)

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <TenantContext.Provider
              value={{
                activeOrg: { id: 'org-1', name: 'Moto Res', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                activeProperty: {
                  id: 'prop-1',
                  organizationId: 'org-1',
                  name: 'Moto Hotel 1',
                  code: 'moto-hotel-1',
                  type: 'hotel',
                  address: '',
                  city: '',
                  state: '',
                  country: 'US',
                  postalCode: '',
                  phone: '',
                  email: '',
                  checkInTime: '15:00',
                  checkOutTime: '11:00',
                  totalRooms: 2,
                  activeRooms: 2,
                  status: 'active',
                },
                propertiesList: [],
                isLoadingProperties: false,
                setActivePropertyById: () => {},
                refreshProperties: async () => {},
              }}
            >
              <FrontDeskHub />
            </TenantContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: /New Walk-in Booking/i }))

    await waitFor(() => {
      expect(availSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          property_id: 'prop-1',
          adults: 1,
        })
      )
    })

    const roomSelect = screen.getByLabelText(/Assign Available Room/i) as HTMLSelectElement
    await waitFor(() => {
      expect(roomSelect.value).toBe('rm-105')
    })
    expect(screen.getByText(/Room 105 — Suite \(\$320\/night\) \(Default\)/i)).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Alexander/i), { target: { value: 'John' } })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Wright/i), { target: { value: 'Doe' } })
    fireEvent.change(screen.getByPlaceholderText(/alexander\.w@example\.com/i), {
      target: { value: 'john.doe@example.com' },
    })
    fireEvent.change(screen.getByLabelText(/Check-In Time/i), { target: { value: '13:45' } })
    fireEvent.change(screen.getByLabelText(/Check-Out Time/i), { target: { value: '10:30' } })

    fireEvent.click(screen.getByRole('button', { name: /Complete Walk-In Booking/i }))

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          propertyId: 'prop-1',
          roomId: 'rm-105',
          roomTypeId: 'rt-2',
          checkInTime: '13:45',
          checkOutTime: '10:30',
          channel: 'walk_in',
          autoCheckIn: true,
          totalAdults: 1,
          guest: expect.objectContaining({
            firstName: 'John',
            lastName: 'Doe',
            email: 'john.doe@example.com',
          }),
          idempotency_key: expect.any(String),
        })
      )
    })
  })

  it('FrontDeskHub Walk-In modal leaves room unselected when default_room_id is null, disables submit when empty, and renders error.error.message', async () => {
    vi.spyOn(reservationsApi, 'getReservations').mockResolvedValue([])
    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([])
    const availSpy = vi
      .spyOn(availabilityApi, 'searchAvailability')
      .mockResolvedValueOnce({
        success: true,
        property_id: 'prop-1',
        check_in: '2026-12-13',
        check_out: '2026-12-15',
        total_nights: 2,
        available_room_types: [],
        available_rooms: [
          {
            id: 'rm-201',
            room_id: 'rm-201',
            room_number: '201',
            room_type_id: 'rt-1',
            room_type_name: 'Deluxe',
            floor_id: null,
            floor_name: null,
            floor_number: 2,
            status: 'AVAILABLE',
            nightly_rate: 200,
            total_nights: 2,
            estimated_total: 400,
            created_at: null,
            is_default: false,
          },
        ],
        default_room_id: null,
        default_room: null,
      })
      .mockResolvedValueOnce({
        success: true,
        property_id: 'prop-1',
        check_in: '2026-12-13',
        check_out: '2026-12-15',
        total_nights: 2,
        available_room_types: [],
        available_rooms: [],
        default_room_id: null,
        default_room: null,
      })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <TenantContext.Provider
              value={{
                activeOrg: { id: 'org-1', name: 'Moto Res', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                activeProperty: {
                  id: 'prop-1',
                  organizationId: 'org-1',
                  name: 'Moto Hotel 1',
                  code: 'moto-hotel-1',
                  type: 'hotel',
                  address: '',
                  city: '',
                  state: '',
                  country: 'US',
                  postalCode: '',
                  phone: '',
                  email: '',
                  checkInTime: '15:00',
                  checkOutTime: '11:00',
                  totalRooms: 1,
                  activeRooms: 1,
                  status: 'active',
                },
                propertiesList: [],
                isLoadingProperties: false,
                setActivePropertyById: () => {},
                refreshProperties: async () => {},
              }}
            >
              <FrontDeskHub />
            </TenantContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: /New Walk-in Booking/i }))

    const roomSelect = screen.getByLabelText(/Assign Available Room/i) as HTMLSelectElement
    await waitFor(() => {
      expect(screen.getByText(/Room 201 — Deluxe \(\$200\/night\)/i)).toBeInTheDocument()
    })
    expect(roomSelect.value).toBe('')
    expect(screen.getByRole('button', { name: /Complete Walk-In Booking/i })).toBeDisabled()

    // Selecting room enables submit, and backend 400 error.error.message renders inline
    fireEvent.change(roomSelect, { target: { value: 'rm-201' } })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Alexander/i), { target: { value: 'Jane' } })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Wright/i), { target: { value: 'Smith' } })

    vi.spyOn(reservationsApi, 'createWalkInBooking').mockRejectedValueOnce({
      status: 400,
      message: 'Fallback',
      error: { code: 'ROOM_CONFLICT', message: 'Selected room is no longer available.' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Complete Walk-In Booking/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Selected room is no longer available.')
    })

    // Manual Check Live Availability returning 0 rooms disables submit and shows empty state
    fireEvent.click(screen.getByRole('button', { name: /Check Live Availability/i }))
    await waitFor(() => {
      expect(availSpy).toHaveBeenCalledTimes(2)
      expect(screen.getByText(/No available rooms returned/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /Complete Walk-In Booking/i })).toBeDisabled()
  })

  it('DigitalCheckInView validates and uploads passport/ID documents and submits idDocumentBase64', async () => {
    const submitSpy = vi.spyOn(reservationsApi, 'submitDigitalCheckIn').mockResolvedValue({
      status: 'confirmed',
      message: 'Digital pre-arrival check-in confirmed.',
      qrCode: 'OMNI-KEY-RES-9011-101',
      roomNumber: '101',
    })

    render(
      <MemoryRouter>
        <ToastProvider>
          <DigitalCheckInView />
        </ToastProvider>
      </MemoryRouter>
    )

    // Step 1: confirmation code required
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/reservation confirmation code/i)

    fireEvent.change(screen.getByPlaceholderText('RES-9011'), { target: { value: 'RES-9011' } })
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }))

    // Step 2: Legal Identity Verification
    expect(screen.getByText(/Step 2: Legal Identity Verification/i)).toBeInTheDocument()

    const fileInput = screen.getByLabelText(/Upload Passport or ID Document/i) as HTMLInputElement

    // Reject unsupported file type
    const badFile = new File(['abc'], 'virus.exe', { type: 'application/x-msdownload' })
    fireEvent.change(fileInput, { target: { files: [badFile] } })
    expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported file format/i)

    // Upload valid PNG document
    const validFile = new File(['png-bytes'], 'passport.png', { type: 'image/png' })
    fireEvent.change(fileInput, { target: { files: [validFile] } })

    await waitFor(() => {
      expect(screen.getByText('passport.png')).toBeInTheDocument()
      expect(screen.getByText('Document Uploaded')).toBeInTheDocument()
    })

    // Fill document number & continue to Step 3 -> Step 4
    const textInputs = document.querySelectorAll('input:not([type="file"])')
    fireEvent.change(textInputs[0], { target: { value: 'GB9821884' } })
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }))

    expect(screen.getByText(/Step 3: Emergency Contact/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }))

    expect(screen.getByText(/Step 4: Digital Registration Card Signature/i)).toBeInTheDocument()
    fireEvent.click(screen.getByText(/Tap here to sign guest registration agreement/i))
    fireEvent.click(screen.getByRole('button', { name: /Finalize Pre-Arrival Check-In/i }))

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        'RES-9011',
        expect.objectContaining({
          idType: 'passport',
          idNumber: 'GB9821884',
          idDocumentName: 'passport.png',
          idDocumentBase64: expect.stringMatching(/^data:image\/png;base64,/),
        })
      )
    })

    expect(screen.getByText('OMNI-KEY-RES-9011-101')).toBeInTheDocument()
  })

  it('CloakroomHub supports Cloakroom Sections & numbered slots board and issues tickets to dynamic slots', async () => {
    vi.spyOn(cloakroomApi, 'getTickets').mockResolvedValue([])
    vi.spyOn(cloakroomApi, 'getSections').mockResolvedValue([
      {
        id: 'sec-1',
        propertyId: 'prop-1',
        name: 'General Bell Vault',
        code: 'A',
        category: 'general',
        totalSlots: 2,
        availableSlots: 1,
        occupiedSlots: 1,
        slots: [
          {
            id: 'slot-1',
            propertyId: 'prop-1',
            sectionId: 'sec-1',
            sectionName: 'General Bell Vault',
            sectionCode: 'A',
            category: 'general',
            slotNumber: 'A-01',
            status: 'available',
          },
          {
            id: 'slot-2',
            propertyId: 'prop-1',
            sectionId: 'sec-1',
            sectionName: 'General Bell Vault',
            sectionCode: 'A',
            category: 'general',
            slotNumber: 'A-02',
            status: 'occupied',
            activeTicketId: 'tkt-1',
            activeTicketNumber: 'CLOAK-1001',
            activeGuestName: 'Jane Doe',
          },
        ],
      },
    ])

    const createSectionSpy = vi.spyOn(cloakroomApi, 'createSection').mockResolvedValue({
      id: 'sec-2',
      propertyId: 'prop-1',
      name: 'VIP Vault',
      code: 'VIP',
      category: 'vip',
      totalSlots: 5,
      availableSlots: 5,
      occupiedSlots: 0,
      slots: [],
    })

    const issueSpy = vi.spyOn(cloakroomApi, 'issueTicket').mockResolvedValue({
      id: 'tkt-2',
      ticketNumber: 'CLOAK-2002',
      propertyId: 'prop-1',
      slotId: 'slot-1',
      ownerName: 'Mridhul Krishna',
      roomNumber: '102',
      contactPhone: '9087654321',
      itemCount: 2,
      itemDescriptions: '2 Hard-cases',
      storageRackLocation: 'A-01 (General Bell Vault)',
      issuedAt: '2026-12-14 11:45',
      status: 'stored',
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <TenantContext.Provider
              value={{
                activeOrg: { id: 'org-1', name: 'Moto Res', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                activeProperty: {
                  id: 'prop-1',
                  organizationId: 'org-1',
                  name: 'Moto Hotel 1',
                  code: 'moto-hotel-1',
                  type: 'hotel',
                  address: '',
                  city: '',
                  state: '',
                  country: 'US',
                  postalCode: '',
                  phone: '',
                  email: '',
                  checkInTime: '15:00',
                  checkOutTime: '11:00',
                  totalRooms: 2,
                  activeRooms: 2,
                  status: 'active',
                },
                propertiesList: [],
                isLoadingProperties: false,
                setActivePropertyById: () => {},
                refreshProperties: async () => {},
              }}
            >
              <CloakroomHub />
            </TenantContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    // Switch to Cloakroom Sections & Numbers tab
    fireEvent.click(screen.getByRole('button', { name: /Cloakroom Sections & Numbers/i }))
    await waitFor(() => {
      expect(screen.getByText('A-01')).toBeInTheDocument()
      expect(screen.getByText('A-02')).toBeInTheDocument()
      expect(screen.getByText('CLOAK-1001')).toBeInTheDocument()
    })

    // Create a new Cloakroom Section
    fireEvent.click(screen.getAllByRole('button', { name: /Add Cloakroom Section/i })[0])
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. General Bell Vault/i), {
      target: { value: 'VIP Vault' },
    })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. A/i), {
      target: { value: 'VIP' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Create Section & Slots/i }))

    await waitFor(() => {
      expect(createSectionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          propertyId: 'prop-1',
          name: 'VIP Vault',
          code: 'VIP',
        })
      )
    })

    // Issue ticket using dynamic available slot A-01
    fireEvent.click(screen.getByRole('button', { name: /Issue Luggage Tag Ticket/i }))
    fireEvent.change(screen.getByPlaceholderText(/Guest full name/i), {
      target: { value: 'Mridhul Krishna' },
    })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 2 Black Samsonite/i), {
      target: { value: '2 Hard-cases' },
    })
    const rackSelect = screen.getByLabelText(/Vault Storage Rack Location/i) as HTMLSelectElement
    expect(rackSelect.value).toBe('slot-1')

    fireEvent.click(screen.getByRole('button', { name: /Print Tag & Store/i }))
    await waitFor(() => {
      expect(issueSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          propertyId: 'prop-1',
          slotId: 'slot-1',
          ownerName: 'Mridhul Krishna',
          storageRackLocation: 'A-01 (General Bell Vault)',
        })
      )
    })
  })

  it('TransportHub supports Fleet Vehicles & Custom Types tab, creates custom vehicles, and schedules trips with active fleet vehicles', async () => {
    vi.spyOn(transportApi, 'getTrips').mockResolvedValue([])
    vi.spyOn(transportApi, 'getVehicles').mockResolvedValue([
      {
        id: 'veh-1',
        propertyId: 'prop-1',
        name: 'Toyota Vellfire Executive',
        licensePlate: 'KL-01-VIP-1',
        category: 'van',
        capacity: 6,
        status: 'active',
        make: 'Toyota',
        model: 'Vellfire',
      },
    ])

    const createVehicleSpy = vi.spyOn(transportApi, 'createVehicle').mockResolvedValue({
      id: 'veh-2',
      propertyId: 'prop-1',
      name: 'Rolls-Royce Ghost',
      licensePlate: 'KL-01-RR-9',
      category: 'limousine',
      capacity: 3,
      status: 'active',
    })

    const createTripSpy = vi.spyOn(transportApi, 'createTrip').mockResolvedValue({
      id: 'tr-1',
      bookingCode: 'TRP-1001',
      propertyId: 'prop-1',
      passengerName: 'Mridhul',
      passengerPhone: '',
      roomNumber: '102',
      tripType: 'airport_transfer',
      pickupLocation: 'KKK',
      dropoffLocation: 'Hotel Lobby',
      scheduledTime: '2026-12-14 12:40',
      vehicleId: 'veh-1',
      vehicleType: 'Toyota Vellfire Executive',
      fare: 120,
      status: 'assigned',
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <TenantContext.Provider
              value={{
                activeOrg: { id: 'org-1', name: 'Moto Res', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                activeProperty: {
                  id: 'prop-1',
                  organizationId: 'org-1',
                  name: 'Moto Hotel 1',
                  code: 'moto-hotel-1',
                  type: 'hotel',
                  address: '',
                  city: '',
                  state: '',
                  country: 'US',
                  postalCode: '',
                  phone: '',
                  email: '',
                  checkInTime: '15:00',
                  checkOutTime: '11:00',
                  totalRooms: 2,
                  activeRooms: 2,
                  status: 'active',
                },
                propertiesList: [],
                isLoadingProperties: false,
                setActivePropertyById: () => {},
                refreshProperties: async () => {},
              }}
            >
              <TransportHub />
            </TenantContext.Provider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    // Open Fleet Vehicles & Custom Types tab
    fireEvent.click(screen.getByRole('button', { name: /Fleet Vehicles & Custom Types/i }))
    await waitFor(() => {
      expect(screen.getByText('Toyota Vellfire Executive')).toBeInTheDocument()
      expect(screen.getByText('KL-01-VIP-1')).toBeInTheDocument()
    })

    // Add a custom vehicle
    fireEvent.click(screen.getAllByRole('button', { name: /Add Custom Vehicle/i })[0])
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Mercedes-Benz S-Class/i), {
      target: { value: 'Rolls-Royce Ghost' },
    })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. MH-01-VIP-001/i), {
      target: { value: 'KL-01-RR-9' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Create Custom Vehicle/i }))

    await waitFor(() => {
      expect(createVehicleSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          propertyId: 'prop-1',
          name: 'Rolls-Royce Ghost',
          licensePlate: 'KL-01-RR-9',
        })
      )
    })

    // Schedule Chauffeur Transfer using registered fleet vehicle
    fireEvent.click(screen.getByRole('button', { name: /Schedule Chauffeur Transfer/i }))
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Lord Sterling Crawford/i), {
      target: { value: 'Mridhul' },
    })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 501/i), {
      target: { value: '102' },
    })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Airport Terminal 4/i), {
      target: { value: 'KKK' },
    })
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Hotel Main Lobby/i), {
      target: { value: 'Hotel Lobby' },
    })
    const numberInputs = document.querySelectorAll('input[type="number"]')
    fireEvent.change(numberInputs[1], { target: { value: '120' } })

    const vehicleSelect = screen.getByLabelText(/Fleet Vehicle Selection/i) as HTMLSelectElement
    expect(vehicleSelect.value).toBe('veh-1')

    fireEvent.click(screen.getByRole('button', { name: /Dispatch Chauffeur/i }))
    await waitFor(() => {
      expect(createTripSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          propertyId: 'prop-1',
          guestName: 'Mridhul',
          roomNumber: '102',
          vehicleId: 'veh-1',
          fare: 120,
        })
      )
    })
  })
})
