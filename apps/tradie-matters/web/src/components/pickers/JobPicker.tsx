"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { EntityPicker } from "@kaesava/ui/web";
import { trpc } from "../../lib/trpc";

export interface JobPickerProps {
  value: string;
  onChange: (jobId: string) => void;
  enabled?: boolean;
}

export function JobPicker({ value, onChange, enabled = true }: JobPickerProps) {
  const jobsQuery = trpc.jobs.list.useQuery({ limit: 100 }, { enabled });
  const options = (jobsQuery.data ?? []).map((j) => ({
    value: j.id,
    label: `${j.jobNumber} — ${j.title}`,
    badge: j.status,
    keywords: [j.jobNumber, j.title, j.status],
  }));

  return (
    <EntityPicker
      value={value}
      onChange={onChange}
      options={options}
      isLoading={jobsQuery.isLoading}
      placeholder={t("tradieWeb.selectJobLabel")}
      searchPlaceholder={t("tradieWeb.searchJobsPlaceholder")}
    />
  );
}
