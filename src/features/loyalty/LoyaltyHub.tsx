import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTenant } from '@/context/useTenant'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { Star, Ticket, MessageSquare, Users } from 'lucide-react'
import { loyaltyApi, LoyaltyTierSummary, GuestReview } from '@/api/endpoints/loyalty.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { generateSlug, sanitizeSlugInput } from '@/utils/slug'

const EMPTY_TIER_SUMMARY: LoyaltyTierSummary = {
  silverCount: 0,
  goldCount: 0,
  platinumCount: 0,
  npsScore: 0,
  averageRating: 0,
  totalReviews: 0,
}

export const LoyaltyHub: React.FC = () => {
  const queryClient = useQueryClient()
  const { activeOrg } = useTenant()
  const orgId = activeOrg.id || 'default'
  const { success, error: toastError } = useToast()

  const [activeTab, setActiveTab] = useState<'reviews' | 'members'>('reviews')
  const [isCampaignOpen, setIsCampaignOpen] = useState(false)
  const [campaignName, setCampaignName] = useState('')
  const [promoCode, setPromoCode] = useState('')
  const [isPromoCodeManual, setIsPromoCodeManual] = useState(false)
  const [discountPercent, setDiscountPercent] = useState('15')

  const [selectedReview, setSelectedReview] = useState<GuestReview | null>(null)
  const [replyText, setReplyText] = useState('')

  const tiersQuery = useQuery({
    queryKey: QUERY_KEYS.loyaltyTiers(orgId),
    queryFn: () => loyaltyApi.getTierSummary(),
  })

  const reviewsQuery = useQuery({
    queryKey: QUERY_KEYS.loyaltyReviews(orgId),
    queryFn: () => loyaltyApi.getGuestReviews(),
  })

  const membersQuery = useQuery({
    queryKey: QUERY_KEYS.loyaltyMembers(orgId),
    queryFn: () => loyaltyApi.getMembers(),
  })

  const tierSummary = tiersQuery.data || EMPTY_TIER_SUMMARY
  const reviews = reviewsQuery.data || []
  const members = membersQuery.data || []

  const campaignMutation = useMutation({
    mutationFn: () => {
      const resolvedPromo = generateSlug(promoCode || campaignName, { uppercase: true, maxLength: 50 })
      return loyaltyApi.createPromoCampaign({
        name: campaignName.trim(),
        promoCode: resolvedPromo,
        discountPercentage: Number(discountPercent) || 15,
      })
    },
    onSuccess: () => {
      const resolvedPromo = generateSlug(promoCode || campaignName, { uppercase: true, maxLength: 50 })
      success(
        'Promo Campaign Launched',
        `Promo code "${resolvedPromo}" (${discountPercent}% discount) activated on backend.`
      )
      setIsCampaignOpen(false)
      setCampaignName('')
      setPromoCode('')
      setIsPromoCodeManual(false)
      setDiscountPercent('15')
    },
    onError: () => {
      toastError('Campaign Creation Failed', 'Unable to launch promo campaign on backend.')
    },
  })

  const replyMutation = useMutation({
    mutationFn: ({ reviewId, text }: { reviewId: string; text: string }) =>
      loyaltyApi.respondToReview(reviewId, text),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.loyaltyReviews(orgId) })
      setSelectedReview(null)
      setReplyText('')
      success('Response Published', 'Management reply saved on backend.')
    },
    onError: () => {
      toastError('Reply Failed', 'Unable to publish review response.')
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Guest Loyalty, CRM & Reputation</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            VIP member tiers, loyalty ledger, and verified guest sentiment reviews
          </p>
        </div>
        <Button
          size="sm"
          className="gap-1.5"
          onClick={() => {
            setCampaignName('')
            setPromoCode('')
            setIsPromoCodeManual(false)
            setDiscountPercent('15')
            setIsCampaignOpen(true)
          }}
        >
          <Ticket className="h-4 w-4" />
          Create Promo Campaign
        </Button>
      </div>

      {/* Loyalty Tiers Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <Badge variant="outline">Silver Tier</Badge>
          <p className="text-2xl font-bold text-foreground mt-2">{tierSummary.silverCount.toLocaleString()} Members</p>
          <p className="text-xs text-muted-foreground mt-1">10% F&B Discount • Late Checkout</p>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <Badge variant="warning">Gold Tier</Badge>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2">{tierSummary.goldCount.toLocaleString()} Members</p>
          <p className="text-xs text-muted-foreground mt-1">Room Upgrades • Free Spa Access</p>
        </div>
        <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-4">
          <Badge variant="purple">Platinum Tier</Badge>
          <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-2">{tierSummary.platinumCount.toLocaleString()} Members</p>
          <p className="text-xs text-muted-foreground mt-1">Priority Concierge • Airport Transfer</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <Badge variant="success">Net Promoter Score (NPS)</Badge>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">+{tierSummary.npsScore}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {tierSummary.averageRating} / 5.0 Avg ({tierSummary.totalReviews} Reviews)
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-border pb-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
            activeTab === 'reviews' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Guest Reviews ({reviews.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'members' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Loyalty Members ({members.length})
        </button>
      </div>

      {activeTab === 'reviews' ? (
        <Card>
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Verified In-Stay & Post-Departure Reviews</span>
              <Badge variant="outline">Reputation Feed</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Guest Reviewer</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Stay Reference</TableHead>
                  <TableHead>Feedback & Sentiment</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Management Response</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reviewsQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-xs">
                      Loading guest reviews...
                    </TableCell>
                  </TableRow>
                ) : reviews.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-xs">
                      No guest reviews recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  reviews.map((rev) => (
                    <TableRow key={rev.id}>
                      <TableCell className="font-bold text-xs text-foreground">{rev.name}</TableCell>
                      <TableCell>
                        <div className="flex items-center text-amber-500 font-bold text-xs">
                          <Star className="h-3.5 w-3.5 fill-current mr-1" />
                          <span>{rev.rating}.0</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">{rev.room}</TableCell>
                      <TableCell className="text-xs text-foreground max-w-md">{rev.comment}</TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">{rev.date}</TableCell>
                      <TableCell className="text-right">
                        {rev.status === 'responded' ? (
                          <Badge variant="success">Responded</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => {
                              setSelectedReview(rev)
                              setReplyText(
                                `Dear ${rev.name},\n\nThank you for sharing your feedback regarding your stay. We truly value your patronage and look forward to welcoming you back.`
                              )
                            }}
                          >
                            Reply
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-base">Loyalty Member Ledger</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member Name</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Stays</TableHead>
                  <TableHead className="text-right">Points Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-xs">
                      {membersQuery.isLoading ? 'Loading members...' : 'No loyalty members enrolled yet.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  members.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-bold text-xs">{m.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="uppercase">{m.tier}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{m.email}</TableCell>
                      <TableCell className="text-xs font-mono">{m.staysCount}</TableCell>
                      <TableCell className="text-right font-mono font-bold text-xs">{m.points.toLocaleString()}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Create Promo Campaign Modal */}
      <Modal
        isOpen={isCampaignOpen}
        onClose={() => setIsCampaignOpen(false)}
        title="Create Promotional Discount Campaign"
        description="Configure guest loyalty discount codes and marketing distribution"
        maxWidth="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!campaignName || !promoCode || campaignMutation.isPending) return
            campaignMutation.mutate()
          }}
          className="space-y-4 text-xs"
        >
          <Input
            label="Campaign Name"
            placeholder="e.g. Autumn Luxury Getaway"
            value={campaignName}
            onChange={(e) => {
              const nextName = e.target.value
              setCampaignName(nextName)
              if (!isPromoCodeManual) {
                setPromoCode(generateSlug(nextName, { uppercase: true, maxLength: 50 }))
              }
            }}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Input
                label="Promo Code"
                placeholder="e.g. AUTUMN-LUXURY-GETAWAY"
                value={promoCode}
                onChange={(e) => {
                  setIsPromoCodeManual(true)
                  setPromoCode(sanitizeSlugInput(e.target.value, { uppercase: true, maxLength: 50 }))
                }}
                required
              />
              {isPromoCodeManual && campaignName.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPromoCodeManual(false)
                    setPromoCode(generateSlug(campaignName, { uppercase: true, maxLength: 50 }))
                  }}
                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  Auto-generate from name
                </button>
              )}
            </div>
            <Input
              label="Discount Percentage (%)"
              type="number"
              min="1"
              max="90"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              required
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCampaignOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={campaignMutation.isPending}>
              Activate Campaign
            </Button>
          </div>
        </form>
      </Modal>

      {/* Review Response Modal */}
      {selectedReview && (
        <Modal
          isOpen={Boolean(selectedReview)}
          onClose={() => setSelectedReview(null)}
          title={`Respond to ${selectedReview.name}`}
          description={`Stay: ${selectedReview.room} • Rating: ${selectedReview.rating}.0 Stars`}
          maxWidth="md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!replyText || replyMutation.isPending) return
              replyMutation.mutate({ reviewId: selectedReview.id, text: replyText })
            }}
            className="space-y-4 text-xs"
          >
            <div className="rounded-lg border border-border p-3 bg-muted/20">
              <span className="font-semibold text-foreground">Guest Comment:</span>
              <p className="text-muted-foreground mt-1 italic">"{selectedReview.comment}"</p>
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1.5">Official Management Response</label>
              <textarea
                rows={5}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                required
                className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setSelectedReview(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={replyMutation.isPending} className="gap-1.5">
                <MessageSquare className="h-3.5 w-3.5" />
                Publish Response
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
