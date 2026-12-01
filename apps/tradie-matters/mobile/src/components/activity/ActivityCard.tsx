import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PLATFORM_STYLE } from "@kaesava/ui/mobile";
import type { ActivityItem } from "@tradie-matters/capability-operations";
import { formatDate, formatMobileCurrency } from "../../lib/format";
import { getMobileBadgeColors, MOBILE_ACTIVITY_KIND_LABELS } from "./activityMobileHelpers";

interface ActivityCardProps {
  item: ActivityItem;
  onPress: (item: ActivityItem) => void;
}

export function ActivityCard({ item, onPress }: ActivityCardProps) {
  const badge = getMobileBadgeColors(item.kind);
  const amtColor = item.direction === "IN" ? "#047857" : item.direction === "OUT" ? "#BE123C" : "#1B2B4B";

  return (
    <Pressable style={styles.card} onPress={() => onPress(item)} accessibilityRole="button">
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.badgeText, { color: badge.text }]}>{MOBILE_ACTIVITY_KIND_LABELS[item.kind]}</Text>
        </View>
        <View style={styles.rightTop}>
          {item.amount != null && (
            <Text style={[styles.amount, { color: amtColor }]}>{formatMobileCurrency(Number(item.amount))}</Text>
          )}
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        </View>
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {item.reference ? `${item.reference} — ${item.title}` : item.title}
      </Text>
      {(item.partyName || item.jobNumber) && (
        <Text style={styles.meta} numberOfLines={1}>
          {[item.partyName, item.jobNumber].filter(Boolean).join(" · ")}
        </Text>
      )}
      <View style={styles.footer}>
        <Text style={styles.footerText} numberOfLines={1}>{item.actorOrMethod ?? "—"}</Text>
        <Text style={styles.footerText}>{formatDate(item.occurredAt)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#FFFFFF", borderRadius: 12, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", gap: 6, minHeight: PLATFORM_STYLE.minTouch },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: "700" },
  rightTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  amount: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  title: { fontSize: 14, fontWeight: "700", color: "#1B2B4B" },
  meta: { fontSize: 13, color: "#475569" },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 2 },
  footerText: { fontSize: 12, color: "#64748B" },
});
