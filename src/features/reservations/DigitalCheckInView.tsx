import React, { useRef, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/toast'
import {
  UserCheck,
  UploadCloud,
  CheckCircle2,
  PenTool,
  ArrowRight,
  ArrowLeft,
  FileText,
  X,
} from 'lucide-react'

import { reservationsApi } from '@/api/endpoints/reservations.api'
import { extractApiErrorMessage } from '@/utils/errors'

const MAX_DOC_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'])
const ALLOWED_EXTENSIONS = /\.(pdf|jpe?g|png)$/i

interface UploadedIdentityDocument {
  name: string
  size: number
  type: string
  dataUrl: string
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export const DigitalCheckInView: React.FC = () => {
  const { success, error } = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [confirmationCode, setConfirmationCode] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [stepError, setStepError] = useState<string | null>(null)
  const [checkInResult, setCheckInResult] = useState<{
    status: string
    message: string
    qrCode: string
    roomNumber?: string
  } | null>(null)

  // Form states
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [idType, setIdType] = useState('passport')
  const [idNumber, setIdNumber] = useState('')
  const [uploadedDoc, setUploadedDoc] = useState<UploadedIdentityDocument | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [isReadingFile, setIsReadingFile] = useState(false)
  const [emergencyName, setEmergencyName] = useState('')
  const [emergencyPhone, setEmergencyPhone] = useState('')
  const [hasSignature, setHasSignature] = useState(false)
  const [isCompleted, setIsCompleted] = useState(false)

  const processSelectedFile = (file: File) => {
    setUploadError(null)
    setStepError(null)

    const validType = ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) || ALLOWED_EXTENSIONS.test(file.name)
    if (!validType) {
      const msg = 'Unsupported file format. Please upload a PDF, JPG, or PNG document.'
      setUploadError(msg)
      error('Invalid Document Format', msg)
      return
    }

    if (file.size > MAX_DOC_BYTES) {
      const msg = `File "${file.name}" exceeds the 5 MB upload limit.`
      setUploadError(msg)
      error('File Too Large', msg)
      return
    }

    setIsReadingFile(true)
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''
      if (!dataUrl) {
        const msg = 'Could not read the selected file. Please try another document.'
        setUploadError(msg)
        error('Upload Failed', msg)
        setIsReadingFile(false)
        return
      }
      setUploadedDoc({
        name: file.name,
        size: file.size,
        type: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
        dataUrl,
      })
      setIsReadingFile(false)
      success('Document Attached', `${file.name} (${formatFileSize(file.size)}) ready for verification.`)
    }
    reader.onerror = () => {
      const msg = 'Failed to read the selected document from disk.'
      setUploadError(msg)
      error('Upload Failed', msg)
      setIsReadingFile(false)
    }
    reader.readAsDataURL(file)
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      processSelectedFile(file)
    }
    e.target.value = ''
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      processSelectedFile(file)
    }
  }

  const handleRemoveDocument = (e: React.MouseEvent) => {
    e.stopPropagation()
    setUploadedDoc(null)
    setUploadError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleNextStep = () => {
    setStepError(null)
    if (step === 1 && !confirmationCode.trim()) {
      setStepError('Please enter your reservation confirmation code before continuing.')
      return
    }
    if (step === 2) {
      if (!idNumber.trim()) {
        setStepError('Please enter your document ID number.')
        return
      }
      if (!uploadedDoc) {
        setStepError('Please upload your Passport or ID document (PDF, JPG, or PNG up to 5 MB).')
        return
      }
    }
    if (step < 4) setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4)
  }

  const handlePrevStep = () => {
    setStepError(null)
    if (step > 1) setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4)
  }

  const handleResetWizard = () => {
    setIsCompleted(false)
    setStep(1)
    setConfirmationCode('')
    setFirstName('')
    setLastName('')
    setEmail('')
    setPhone('')
    setIdNumber('')
    setUploadedDoc(null)
    setUploadError(null)
    setStepError(null)
    setEmergencyName('')
    setEmergencyPhone('')
    setHasSignature(false)
    setCheckInResult(null)
  }

  const handleFinalizeCheckIn = async () => {
    if (!confirmationCode.trim()) {
      setStepError('Reservation confirmation code is required.')
      setStep(1)
      return
    }
    setStepError(null)
    setIsSubmitting(true)
    try {
      const res = await reservationsApi.submitDigitalCheckIn(confirmationCode.trim(), {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        idType,
        idNumber: idNumber.trim(),
        ...(uploadedDoc
          ? {
              idDocumentBase64: uploadedDoc.dataUrl,
              idDocumentName: uploadedDoc.name,
            }
          : {}),
        ...(emergencyName.trim() || emergencyPhone.trim()
          ? {
              emergencyContact: {
                name: emergencyName.trim(),
                phone: emergencyPhone.trim(),
              },
            }
          : {}),
        estimatedArrivalTime: '15:00',
        signatureBase64: 'data:image/svg+xml;base64,signed',
      })
      setCheckInResult({
        status: res.status,
        message: res.message,
        qrCode: res.qrCode,
        roomNumber: res.roomNumber || res.data?.room_number || '501',
      })
      setIsCompleted(true)
      success(
        'Digital Pre-Arrival Check-In Completed',
        res.message || 'Digital keycard mobile pass issued and registration card filed.'
      )
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Unable to verify reservation or complete check-in on backend.')
      setStepError(msg)
      error('Digital Check-In Failed', msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary mx-auto mb-2">
          <UserCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Contactless Digital Check-In</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Fast-track guest registration & digital room keycard provisioner
        </p>
      </div>

      {/* Stepper Wizard Bar */}
      <div className="flex items-center justify-between px-6">
        {[
          { num: 1, label: 'Guest Details' },
          { num: 2, label: 'Identity ID' },
          { num: 3, label: 'Emergency Contact' },
          { num: 4, label: 'Digital Sign' },
        ].map((s) => (
          <div key={s.num} className="flex flex-col items-center">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full font-bold text-xs transition-colors ${
                step === s.num
                  ? 'bg-primary text-primary-foreground shadow-md'
                  : step > s.num
                  ? 'bg-emerald-600 text-white'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {step > s.num ? <CheckCircle2 className="h-4 w-4" /> : s.num}
            </div>
            <span className="text-[10px] font-semibold text-muted-foreground mt-1">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Stepper Content */}
      <Card className="p-6">
        {isCompleted ? (
          <div className="py-12 text-center space-y-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 mx-auto">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h3 className="text-xl font-bold text-foreground">
              You Are All Set{firstName ? `, ${firstName}` : ''}!
            </h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
              {checkInResult?.message ||
                `Your digital registration is verified and Room ${checkInResult?.roomNumber || '501'} is allocated.`}
            </p>

            {checkInResult?.qrCode && (
              <div className="max-w-xs mx-auto p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
                <span className="text-[10px] font-semibold uppercase text-primary tracking-wider">
                  Digital Keycard Pass
                </span>
                <div className="font-mono text-xs font-bold bg-background p-2.5 rounded-lg border border-border">
                  {checkInResult.qrCode}
                </div>
                <p className="text-[10px] text-muted-foreground">Present at NFC reader or front desk kiosk</p>
              </div>
            )}

            <div className="pt-4">
              <Button onClick={handleResetWizard} variant="outline">
                Register Another Guest
              </Button>
            </div>
          </div>
        ) : (
          <div>
            {stepError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {stepError}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4 text-xs">
                <h3 className="font-bold text-base text-foreground">Step 1: Confirm Primary Guest Details</h3>
                <Input
                  label="Reservation Confirmation Code"
                  value={confirmationCode}
                  onChange={(e) => {
                    setConfirmationCode(e.target.value)
                    if (stepError) setStepError(null)
                  }}
                  placeholder="RES-9011"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  <Input label="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  <Input label="Mobile Telephone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4 text-xs">
                <h3 className="font-bold text-base text-foreground">Step 2: Legal Identity Verification</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-foreground mb-1.5">Identification Type</label>
                    <select
                      value={idType}
                      onChange={(e) => setIdType(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
                    >
                      <option value="passport">International Passport</option>
                      <option value="driver_license">State Driver's License</option>
                      <option value="national_id">National ID Card</option>
                    </select>
                  </div>
                  <Input
                    label="Document ID Number"
                    value={idNumber}
                    onChange={(e) => {
                      setIdNumber(e.target.value)
                      if (stepError) setStepError(null)
                    }}
                  />
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  aria-label="Upload Passport or ID Document"
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      fileInputRef.current?.click()
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDraggingOver(true)
                  }}
                  onDragLeave={() => setIsDraggingOver(false)}
                  onDrop={handleDrop}
                  className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                    isDraggingOver
                      ? 'border-primary bg-primary/5'
                      : uploadedDoc
                      ? 'border-emerald-500/50 bg-emerald-500/5'
                      : 'border-border bg-muted/20 hover:border-primary/50'
                  }`}
                >
                  {uploadedDoc ? (
                    <div className="space-y-3">
                      {uploadedDoc.type.startsWith('image/') ? (
                        <img
                          src={uploadedDoc.dataUrl}
                          alt={uploadedDoc.name}
                          className="max-h-36 mx-auto rounded-lg border border-border object-contain bg-background"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 mx-auto">
                          <FileText className="h-6 w-6" />
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-foreground">{uploadedDoc.name}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                          {formatFileSize(uploadedDoc.size)} • Ready for verification
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <Badge variant="success">Document Uploaded</Badge>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={(e) => {
                            e.stopPropagation()
                            fileInputRef.current?.click()
                          }}
                        >
                          Replace
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px] text-rose-600 hover:bg-rose-500/10"
                          onClick={handleRemoveDocument}
                        >
                          <X className="h-3.5 w-3.5 mr-1" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <UploadCloud className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="font-semibold text-foreground">
                        {isReadingFile ? 'Reading document...' : 'Click or Drag & Drop Passport / ID Document'}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                        PDF, JPG or PNG up to 5 MB
                      </p>
                      <Badge variant="outline" className="mt-2">
                        Pending Upload
                      </Badge>
                    </>
                  )}
                </div>

                {uploadError && (
                  <p role="alert" className="text-[11px] font-medium text-destructive">
                    {uploadError}
                  </p>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4 text-xs">
                <h3 className="font-bold text-base text-foreground">Step 3: Emergency Contact & Preferences</h3>
                <Input
                  label="Emergency Contact Name"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                />
                <Input
                  label="Emergency Contact Telephone"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4 text-xs">
                <h3 className="font-bold text-base text-foreground">Step 4: Digital Registration Card Signature</h3>
                <p className="text-muted-foreground leading-relaxed">
                  By signing below, I agree to the hotel guest terms, room damages policy, and authorization of
                  incidental charges to my credit card on file.
                </p>

                <div
                  onClick={() => setHasSignature(true)}
                  className="rounded-xl border-2 border-dashed border-border p-8 text-center bg-muted/10 cursor-pointer hover:border-primary/50 transition-colors"
                >
                  {hasSignature ? (
                    <div className="space-y-1">
                      <p className="font-serif italic text-2xl text-primary font-bold">
                        {firstName || lastName ? `${firstName} ${lastName}`.trim() : 'Guest Signature'}
                      </p>
                      <span className="text-[10px] text-muted-foreground font-mono block">
                        Digitally Signed on {new Date().toLocaleDateString()}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                      <PenTool className="h-6 w-6" />
                      <span className="font-medium">Tap here to sign guest registration agreement</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Stepper Navigation Buttons */}
            <div className="mt-6 pt-4 border-t border-border flex items-center justify-between">
              {step > 1 ? (
                <Button variant="outline" size="sm" onClick={handlePrevStep} className="gap-1">
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
              ) : (
                <div />
              )}

              {step < 4 ? (
                <Button size="sm" onClick={handleNextStep} className="gap-1">
                  Continue <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
                  onClick={handleFinalizeCheckIn}
                  disabled={!hasSignature || isSubmitting}
                  isLoading={isSubmitting}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Finalize Pre-Arrival Check-In
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
