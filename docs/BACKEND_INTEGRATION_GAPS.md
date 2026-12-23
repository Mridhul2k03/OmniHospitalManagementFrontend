# Backend Integration Gaps & Required API Contracts

This document tracks features requested or surfaced in the Client Hospitality Frontend (`OmniHospitalManagementFronted`) for which no matching endpoint exists in the current Django REST Framework backend (`OmniHospitalManagementBackend/api/v1/urls.py` and OpenAPI `schema.yml`).

Per project rules (`AGENTS.md`), no endpoints have been invented or mocked on the frontend. Each gap displays an explicit unavailable/unsupported state in the UI and documents the required contract below.

---

## 1. Banquet & Event Pro-Forma Invoice Email Dispatch

- **Frontend Module:** `src/features/events/EventsHub.tsx` (`/app/events`)
- **UI State:** The BEO Master Folio modal disables **Email Pro-Forma Invoice** and states that backend invoice email dispatch is not yet available.
- **Previous Defect Fixed:** UI previously called `POST /api/v1/events/{id}/send-invoice/`, which is absent in `apps/operations/urls.py` and `schema.yml`.
- **Required Backend Contract:**
  - **Endpoint:** `POST /api/v1/events/{id}/send-invoice/`
  - **Permissions:** `events:manage` (scoped to `request.tenant` and authorized property)
  - **Request Payload:**
    ```json
    {
      "recipientEmail": "client@organization.com",
      "totalAmount": 52500.00
    }
    ```
  - **Success Response (`200 OK`):**
    ```json
    {
      "success": true,
      "data": {
        "eventId": "uuid",
        "sentTo": "client@organization.com",
        "dispatchedAt": "2026-12-09T12:00:00Z"
      }
    }
    ```

---

## 2. User Notification Preferences API

- **Frontend Module:** `src/features/settings/SettingsHub.tsx` (`/app/settings` → Account Security tab)
- **UI State:** Displays an explicit **Notification Preferences — Backend Endpoint Pending** card clarifying that email/SMS/push alert toggles are not yet exposed by `/api/v1/`, while real-time WebSocket operational notifications remain active.
- **Required Backend Contract:**
  - **Endpoints:**
    - `GET /api/v1/auth/notification-preferences/`
    - `PATCH /api/v1/auth/notification-preferences/`
  - **Permissions:** `IsAuthenticated` (self-scoped to `request.user` within `request.tenant`)
  - **Payload / Response:**
    ```json
    {
      "email_arrivals_digest": true,
      "email_night_audit_summary": true,
      "sms_urgent_maintenance": false,
      "ws_sound_alerts": true
    }
    ```

---

## 3. Event BEO Master Folio Line-Item Editing & Purchase Order Editing/Cancellation

- **Frontend Modules:** `src/features/events/EventsHub.tsx`, `src/features/inventory/InventoryHub.tsx`
- **Current Backend Support:**
  - `GET /api/v1/events/{id}/folio/` exists for reading BEO folio totals, and `GET/POST /api/v1/inventory/po/` + `POST /api/v1/inventory/po/{id}/receive/` exist for creating and receiving POs.
  - Editing individual BEO line items (`POST/PATCH/DELETE /api/v1/events/{id}/folio/items/`) and cancelling/editing an unreceived PO (`POST /api/v1/inventory/po/{id}/cancel/`) are not present in `schema.yml`.
- **UI State:** Only backend-supported read/create/receive actions are exposed; unsupported edits are omitted cleanly without fake local state mutations.
- **Required Backend Contracts:**
  - `POST /api/v1/events/{id}/folio/items/` (`{ name, category, amount, quantity }`)
  - `POST /api/v1/inventory/po/{id}/cancel/` (`{ reason }`)

---

## 4. Direct Self-Service Notification Channel for Client Role Permission Matrix

- **Frontend Module:** `src/constants/permissions.ts`, `src/auth/AuthContext.tsx`
- **Current Backend Support:** `/api/v1/auth/me/` returns `permissions` optionally alongside `/api/v1/auth/permissions/`. When `/auth/me/` omits granular `permissions`, `ROLE_DEFAULT_PERMISSIONS` provides verified client defaults.
- **Recommendation:** Consistently include the effective granular `permissions` list inside both `POST /api/v1/auth/login/` and `GET /api/v1/auth/me/` so client UI buttons and backend DRF view permissions always agree 1:1.
