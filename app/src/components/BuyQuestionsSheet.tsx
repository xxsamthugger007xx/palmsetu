import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TextInput } from './TextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check } from 'lucide-react-native';
import { Text } from './Text';
import { Button } from './Button';
import { RazorpayCheckoutModal, RazorpaySuccessResult } from './RazorpayCheckoutModal';
import { color, radius, spacing } from '../theme/tokens';
import { questionsApi, QuestionPackage, QuestionBalance, CouponCheckResult } from '../services/questionsApi';
import { asApiError } from '../services/apiRequest';
import { useTranslation } from 'react-i18next';

function formatRupees(cents: number): string {
  return `₹${Math.round(cents / 100).toLocaleString('en-IN')}`;
}

/**
 * The "Buy more questions" bottom sheet - shown whenever the AI Astrologer
 * gates a question behind PAYMENT_REQUIRED (zero free question and zero
 * purchased credits left). Real Razorpay checkout, same hosted-Checkout.js
 * WebView bridge as Soulmate Sketch (see RazorpayCheckoutModal's own doc
 * comment for why: Razorpay's native SDK needs a dev client, this app runs
 * in Expo Go). Nothing is credited here - the server re-verifies the
 * payment signature before touching the wallet balance (routes/questions.ts).
 *
 * Also supports a coupon code typed into the sheet, which is checked
 * against two different things in this order:
 *  1. A pack coupon (server/src/data/questionCoupons.ts), which discounts
 *     or fully waives the price of the currently selected pack - a 100%-off
 *     match credits the questions immediately with no Razorpay step at all.
 *  2. The owner's master code (questionWallet/masterCoupon.ts), tried only
 *     if the pack-coupon check comes back INVALID_COUPON - it grants
 *     permanent free Premium access to the whole app rather than a discount
 *     on a single pack, and calls onFullAccessGranted instead of onPurchased
 *     since no payment or question-pack purchase happened.
 */
export function BuyQuestionsSheet({
  visible,
  onClose,
  onPurchased,
  onFullAccessGranted,
}: {
  visible: boolean;
  onClose: () => void;
  onPurchased: (balance: QuestionBalance) => void;
  onFullAccessGranted?: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [packages, setPackages] = useState<QuestionPackage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<{ orderId: string; keyId: string; amountCents: number; currency: string } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponChecking, setCouponChecking] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponCheckResult | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    questionsApi.getPackages().then((res) => {
      setPackages(res.items);
      // Default to whichever pack the server marks BEST_VALUE (Diamond).
      setSelectedId((cur) => cur ?? res.items.find((p) => p.badge === 'BEST_VALUE')?.id ?? res.items[0]?.id ?? null);
    }).catch(() => setError(t('ui.BuyQuestionsSheet.couldNotLoadPackages')));
  }, [visible, t]);

  const selected = packages.find((p) => p.id === selectedId) ?? null;

  // A pack coupon is keyed to one pack's price - switching packs re-checks it
  // against the newly selected pack rather than silently keeping a stale discount.
  useEffect(() => {
    if (!appliedCoupon || !selected) return;
    questionsApi.checkCoupon(appliedCoupon.code, selected.id)
      .then(setAppliedCoupon)
      .catch(() => setAppliedCoupon(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const handleBuy = async () => {
    if (!selected) return;
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await questionsApi.purchase(selected.id, appliedCoupon?.code ?? undefined);
      if (res.free) {
        const usedCode = res.order.couponCode ?? appliedCoupon?.code ?? '';
        setAppliedCoupon(null);
        setCouponInput('');
        setSuccessMessage(t('ui.BuyQuestionsSheet.freePurchaseSuccess', { code: usedCode, count: res.order.questions }));
        onPurchased(res.balance);
        return;
      }
      if (!res.razorpayKeyId || !res.orderId) {
        setError(t('ui.BuyQuestionsSheet.paymentsAreNotYetAvailable'));
        return;
      }
      setCheckout({ orderId: res.order.id, keyId: res.razorpayKeyId, amountCents: res.amountCents, currency: res.currency });
    } catch (__err) {
      const err = asApiError(__err);
      if (err.code === 'COUPON_ALREADY_USED') setError(t('ui.BuyQuestionsSheet.couponAlreadyUsed'));
      else if (err.code === 'INVALID_COUPON') setError(t('ui.BuyQuestionsSheet.invalidCoupon'));
      else setError(err.code === 'PAYMENT_NOT_CONFIGURED' ? t('ui.BuyQuestionsSheet.paymentsAreNotYetAvailable') : err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckoutSuccess = async (result: RazorpaySuccessResult) => {
    if (!checkout) return;
    setVerifying(true);
    try {
      const res = await questionsApi.verifyPayment(checkout.orderId, result);
      setCheckout(null);
      onPurchased(res.balance);
    } catch (__err) {
      const err = asApiError(__err);
      setCheckout(null);
      setError(err.message ?? t('ui.BuyQuestionsSheet.paymentVerificationFailed'));
    } finally {
      setVerifying(false);
    }
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code || !selected) return;
    setError(null);
    setSuccessMessage(null);
    setCouponChecking(true);
    try {
      const res = await questionsApi.checkCoupon(code, selected.id);
      setAppliedCoupon(res);
      setCouponInput('');
    } catch (__err) {
      const err = asApiError(__err);
      if (err.code === 'COUPON_ALREADY_USED') {
        setError(t('ui.BuyQuestionsSheet.couponAlreadyUsed'));
        return;
      }
      if (err.code !== 'INVALID_COUPON') {
        setError(err.message);
        return;
      }
      // Not a pack coupon - try the owner's master code (grants full app access).
      try {
        const master = await questionsApi.redeemCoupon(code);
        if (master.granted) {
          setCouponInput('');
          onFullAccessGranted?.();
          onClose();
          return;
        }
      } catch {
        // fall through to the invalid-coupon message below
      }
      setError(t('ui.BuyQuestionsSheet.invalidCoupon'));
    } finally {
      setCouponChecking(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setError(null);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('a11y.close')} />
        <View style={[styles.sheet, { maxHeight: '88%', paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.grabber} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text variant="title" weight="semibold">{t('ui.BuyQuestionsSheet.buyMoreQuestions')}</Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.closeButton}>
              <X size={18} color={color.textSecondary} />
            </Pressable>
          </View>

          {error && <Text variant="caption" tone="danger" style={{ marginTop: spacing.sm, textAlign: 'center' }}>{error}</Text>}
          {successMessage && <Text variant="caption" tone="success" style={{ marginTop: spacing.sm, textAlign: 'center' }}>{successMessage}</Text>}

          <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
            {packages.map((pack) => {
              const isSelected = pack.id === selectedId;
              return (
                <Pressable
                  key={pack.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setSelectedId(pack.id)}
                  style={[styles.packCard, isSelected && styles.packCardSelected]}
                >
                  {pack.badge === 'BEST_VALUE' && (
                    <View style={styles.badge}>
                      <Text variant="caption" weight="semibold" style={{ color: color.bg }}>
                        {t('ui.BuyQuestionsSheet.bestValue')}
                      </Text>
                    </View>
                  )}
                  <View style={[styles.radio, isSelected && styles.radioSelected]}>
                    {isSelected && <Check size={12} color={color.onPrimary} strokeWidth={3} />}
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text variant="bodySm" weight="semibold">{pack.label}</Text>
                    <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
                      {t('ui.BuyQuestionsSheet.questionsCount', { count: pack.questions })}
                    </Text>
                    {pack.couponCode && (
                      <Text variant="caption" tone="accent" style={{ marginTop: 2 }}>
                        {t('ui.BuyQuestionsSheet.couponApplied', { code: pack.couponCode })}
                      </Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {pack.discountPercent > 0 && (
                        <View style={styles.discountBadge}>
                          <Text variant="caption" weight="semibold" style={{ color: color.onPrimary }}>{t('ui.BuyQuestionsSheet.discountOff', { percent: pack.discountPercent })}</Text>
                        </View>
                      )}
                      {pack.originalPriceCents && (
                        <Text variant="caption" tone="muted" style={styles.strikethrough}>{formatRupees(pack.originalPriceCents)}</Text>
                      )}
                    </View>
                    <Text variant="body" weight="semibold" style={{ color: isSelected ? color.highlight : color.textPrimary, marginTop: 2 }}>
                      {formatRupees(pack.priceCents)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {appliedCoupon ? (
            <View style={styles.appliedCouponRow}>
              <Text variant="caption" tone="accent">
                {t('ui.BuyQuestionsSheet.couponFieldApplied', { code: appliedCoupon.code })}
                {!appliedCoupon.free ? ` · ${formatRupees(appliedCoupon.priceCents)}` : ''}
              </Text>
              <Pressable accessibilityRole="button" onPress={handleRemoveCoupon}>
                <Text variant="caption" tone="muted" style={{ textDecorationLine: 'underline' }}>{t('ui.BuyQuestionsSheet.remove')}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.couponRow}>
              <TextInput
                value={couponInput}
                onChangeText={setCouponInput}
                placeholder={t('ui.BuyQuestionsSheet.haveACode')}
                placeholderTextColor={color.textMuted}
                autoCapitalize="characters"
                style={styles.couponInput}
              />
              <Pressable
                accessibilityRole="button"
                onPress={handleApplyCoupon}
                disabled={couponChecking || !couponInput.trim()}
                style={[styles.couponApplyButton, (!couponInput.trim() || couponChecking) && { opacity: 0.5 }]}
              >
                <Text variant="caption" weight="semibold" style={{ color: color.onPrimary }}>{t('ui.BuyQuestionsSheet.apply')}</Text>
              </Pressable>
            </View>
          )}

          <Text variant="caption" tone="muted" style={{ marginTop: spacing.md, textAlign: 'center' }}>
            {t('ui.BuyQuestionsSheet.neverExpire')}
          </Text>

          <Button
            label={
              !selected
                ? t('ui.BuyQuestionsSheet.buyMoreQuestions')
                : appliedCoupon?.free
                  ? t('ui.BuyQuestionsSheet.freeCta', { count: selected.questions })
                  : t('ui.BuyQuestionsSheet.buyCta', {
                      count: selected.questions,
                      price: formatRupees(appliedCoupon ? appliedCoupon.priceCents : selected.priceCents),
                    })
            }
            fullWidth
            loading={loading}
            disabled={loading || !selected}
            style={{ marginTop: spacing.lg }}
            onPress={handleBuy}
          />

          {verifying && (
            <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
              {t('ui.BuyQuestionsSheet.verifyingPayment')}
            </Text>
          )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      {checkout && (
        <RazorpayCheckoutModal
          visible={!!checkout}
          keyId={checkout.keyId}
          orderId={checkout.orderId}
          amountCents={checkout.amountCents}
          currency={checkout.currency}
          onSuccess={handleCheckoutSuccess}
          onDismiss={() => setCheckout(null)}
          onFailed={(reason) => {
            setCheckout(null);
            setError(reason ?? t('ui.BuyQuestionsSheet.paymentDidNotComplete'));
          }}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    backgroundColor: color.surface, // dark indigo, per design brief
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderColor: color.border,
  },
  grabber: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: color.border,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  closeButton: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.surfaceHover,
  },
  packCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  packCardSelected: {
    borderColor: color.accent,
    backgroundColor: color.accentMuted, // subtle pink/purple highlight, per design brief
  },
  badge: {
    position: 'absolute',
    top: -10,
    left: spacing.md,
    backgroundColor: color.gold,
    borderRadius: radius.pill,
    paddingVertical: 2,
    paddingHorizontal: 10,
  },
  radio: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 2, borderColor: color.border,
    alignItems: 'center', justifyContent: 'center',
  },
  radioSelected: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  discountBadge: {
    backgroundColor: color.primary,
    borderRadius: radius.sm,
    paddingVertical: 1,
    paddingHorizontal: 6,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
  },
  couponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  appliedCouponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
  },
  couponInput: {
    flex: 1,
    color: color.textPrimary,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
  },
  couponApplyButton: {
    backgroundColor: color.primary,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
  },
});
