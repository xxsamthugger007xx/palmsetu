import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { RazorpayCheckoutModal, RazorpaySuccessResult } from '../../components/RazorpayCheckoutModal';
import { color, radius, spacing } from '../../theme/tokens';
import { matchingApi, MatchPackage, MatchWalletBalance } from '../../services/matchingApi';
import { asApiError } from '../../services/apiRequest';

function formatRupees(cents: number): string {
  return `₹${Math.round(cents / 100).toLocaleString('en-IN')}`;
}

/**
 * "Buy more matches" bottom sheet - shown whenever a compatibility check
 * is gated by a 402 (INSUFFICIENT_CREDITS), or from the dashboard's own
 * "Buy More Matches" button. Mirrors BuyQuestionsSheet.tsx's structure and
 * its real Razorpay hosted-Checkout.js WebView flow exactly (see that
 * file's doc comment for why a WebView bridge instead of Razorpay's
 * native SDK). Shows the Silver/Gold/Diamond tiers' real discount
 * (originalPriceCents/discountPercent, computed server-side - see
 * data/matchPackages.ts) and a flat promo-code line, but deliberately
 * still leaves out BuyQuestionsSheet's star rating and named-testimonial
 * quote: a discount anchor price is this product's own call, a fabricated
 * named reviewer and user-count claims are not.
 */
export function BuyMatchesSheet({
  visible,
  initialPackageId,
  onClose,
  onPurchased,
}: {
  visible: boolean;
  /** Pre-selects this pack when the sheet opens (e.g. the pack tapped on the Reports tab). */
  initialPackageId?: string | null;
  onClose: () => void;
  onPurchased: (balance: MatchWalletBalance) => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [packages, setPackages] = useState<MatchPackage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<{ orderId: string; keyId: string; amountCents: number; currency: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!visible) return;
    matchingApi.getPackages().then((res) => {
      setPackages(res.items);
      setSelectedId(res.items.find((p) => p.id === initialPackageId)?.id ?? res.items.find((p) => p.isBestValue)?.id ?? res.items[0]?.id ?? null);
    }).catch(() => setError(t('matching.buySheet.couldNotLoadPackages')));
  }, [visible, initialPackageId, t]);

  const selected = packages.find((p) => p.id === selectedId) ?? null;

  const handleBuy = async () => {
    if (!selected) return;
    setError(null);
    setLoading(true);
    try {
      const res = await matchingApi.purchasePackage(selected.id);
      if (!res.razorpayKeyId || !res.orderId) {
        setError(t('matching.buySheet.paymentsNotAvailable'));
        return;
      }
      setCheckout({ orderId: res.order.id, keyId: res.razorpayKeyId, amountCents: res.amountCents, currency: res.currency });
    } catch (__err) {
      const err = asApiError(__err);
      setError(err.code === 'PAYMENT_NOT_CONFIGURED' ? t('matching.buySheet.paymentsNotAvailable') : err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckoutSuccess = async (result: RazorpaySuccessResult) => {
    if (!checkout) return;
    setVerifying(true);
    try {
      const res = await matchingApi.verifyPackagePayment(checkout.orderId, result);
      setCheckout(null);
      onPurchased(res.balance);
    } catch (__err) {
      const err = asApiError(__err);
      setCheckout(null);
      setError(err.message ?? t('matching.buySheet.verificationFailed'));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('a11y.close')} />
        <View style={[styles.sheet, { maxHeight: '88%', paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.grabber} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text variant="title" weight="semibold">{t('matching.buySheet.title')}</Text>
                <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.xs, textAlign: 'center' }}>
                  {t('matching.buySheet.subtitle')}
                </Text>
              </View>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.closeButton}>
                <X size={18} color={color.textSecondary} />
              </Pressable>
            </View>

            {error && <Text variant="caption" tone="danger" style={{ marginTop: spacing.sm, textAlign: 'center' }}>{error}</Text>}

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
                    {pack.isBestValue && (
                      <View style={styles.badge}>
                        <Text variant="caption" weight="semibold" style={{ color: color.bg }}>
                          {t('matching.buySheet.bestValue')}
                        </Text>
                      </View>
                    )}
                    <View style={[styles.radio, isSelected && styles.radioSelected]}>
                      {isSelected && <Check size={12} color={color.onPrimary} strokeWidth={3} />}
                    </View>
                    <View style={{ flex: 1, marginLeft: spacing.sm }}>
                      <Text variant="bodySm" weight="semibold">{pack.label}</Text>
                      {pack.credits > 1 && (
                        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
                          {t('reports.perReport', { price: formatRupees(Math.round(pack.priceCents / pack.credits)) })}
                        </Text>
                      )}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {pack.discountPercent > 0 && (
                          <View style={styles.discountBadge}>
                            <Text variant="caption" weight="semibold" style={{ color: color.onPrimary }}>{t('matching.buySheet.discountOff', { percent: pack.discountPercent })}</Text>
                          </View>
                        )}
                        {pack.originalPriceCents && (
                          <Text variant="caption" tone="muted" style={styles.strikethrough}>{formatRupees(pack.originalPriceCents)}</Text>
                        )}
                      </View>
                      <Text variant="body" weight="semibold" style={{ color: isSelected ? color.highlight : color.textPrimary, marginTop: 2 }}>
                        {formatRupees(pack.priceCents)}
                      </Text>
                      {pack.discountPercent > 0 && (
                        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>{t('reports.promoCode')}</Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Button
              label={selected ? t('matching.buySheet.buyCta', { count: selected.credits, price: formatRupees(selected.priceCents) }) : t('matching.buySheet.title')}
              fullWidth
              loading={loading}
              disabled={loading || !selected}
              style={{ marginTop: spacing.lg }}
              onPress={handleBuy}
            />

            {verifying && (
              <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
                {t('matching.buySheet.verifyingPayment')}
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
            setError(reason ?? t('matching.buySheet.paymentDidNotComplete'));
          }}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderColor: color.border,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: color.border, alignSelf: 'center', marginBottom: spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start' },
  closeButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceHover },
  packCard: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md,
    borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface,
  },
  packCardSelected: { borderColor: color.accent, backgroundColor: color.accentMuted },
  badge: {
    position: 'absolute', top: -10, left: spacing.md,
    backgroundColor: color.gold, borderRadius: radius.pill, paddingVertical: 2, paddingHorizontal: 10,
  },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: color.accent, backgroundColor: color.accent },
  discountBadge: { backgroundColor: color.primary, borderRadius: radius.sm, paddingVertical: 1, paddingHorizontal: 6 },
  strikethrough: { textDecorationLine: 'line-through' },
});
