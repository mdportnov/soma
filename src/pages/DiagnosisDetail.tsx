import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FlaskConical, Pencil, Pill, Stethoscope, Trash2 } from "lucide-react";
import { useApp } from "@/app/AppContext";
import { useQuery } from "@/hooks/useQuery";
import { createDiagnosis, deleteDiagnosis, getDiagnosis, getDiagnosisRelations } from "@/db/repos";
import { IconAction } from "@/components/app/IconAction";
import { useConfirm } from "@/components/app/Confirm";
import { useToast } from "@/components/app/Toast";
import { notifyDataChanged, useDataChanged } from "@/components/app/QuickEntry";
import { DiagnosisForm } from "./Diagnoses";
import { RelatedLinks, type RelatedItem } from "@/components/app/RelatedLinks";
import { PageHeader } from "@/components/app/PageHeader";
import { Loading } from "@/components/app/Loading";
import { EmptyState } from "@/components/app/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, todayISO } from "@/lib/utils";
import { diagnosisLabel } from "@/lib/condition-search";
import { episodeDays } from "@/lib/illness";
import { pluralForm } from "@/lib/plural";
import { useI18n } from "@/lib/i18n";

export function DiagnosisDetail() {
  const { id } = useParams();
  const diagnosisId = Number(id);
  const { t, lang } = useI18n();
  const { profileId } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const { confirmDelete } = useConfirm();
  const [editOpen, setEditOpen] = React.useState(false);

  const { data, loading, reload } = useQuery(async () => {
    const diagnosis = await getDiagnosis(diagnosisId);
    if (!diagnosis) return { diagnosis: null, relations: null };
    const relations = await getDiagnosisRelations(diagnosis);
    return { diagnosis, relations };
  }, [diagnosisId]);
  useDataChanged(() => void reload());

  if (loading || !data) return <Loading />;
  if (!data.diagnosis)
    return <EmptyState icon={FlaskConical} title={t("diagnosisDetail.notFound")} />;
  const { diagnosis, relations } = data;

  const relatedItems: RelatedItem[] = [];
  if (relations?.visit) {
    const v = relations.visit;
    relatedItems.push({
      id: `visit-${v.id}`,
      icon: Stethoscope,
      label: t("related.fromVisit"),
      sublabel: [v.doctorName || v.specialty, formatDate(v.date)].filter(Boolean).join(" · "),
      to: `/visits/${v.id}`,
    });
  }
  for (const m of relations?.medications ?? []) {
    relatedItems.push({
      id: `med-${m.id}`,
      icon: Pill,
      label: m.name,
      sublabel: t("related.treatedBy"),
      to: `/medications/${m.id}`,
    });
  }

  const episode = diagnosis.kind === "episode";
  const days = episodeDays(
    diagnosis.date,
    diagnosis.status === "active" ? null : diagnosis.resolvedDate,
    todayISO(),
  );

  const remove = async () => {
    const { id: _id, ...rest } = diagnosis;
    const name = diagnosisLabel(diagnosis, lang);
    const ok = await confirmDelete({
      entity: "diagnosis",
      name,
      dateLabel: formatDate(diagnosis.date),
      undoable: true,
    });
    if (!ok) return;
    await deleteDiagnosis(diagnosis.id);
    notifyDataChanged();
    navigate("/diagnoses");
    toast.showUndo(t("toasts.deleted", { name }), async () => {
      await createDiagnosis(rest);
      notifyDataChanged();
    });
  };

  return (
    <>
      <PageHeader
        nav={{ leaf: diagnosisLabel(diagnosis, lang), selectable: true }}
        title={diagnosisLabel(diagnosis, lang)}
        description={diagnosis.icdCode ? `ICD ${diagnosis.icdCode}` : undefined}
        actions={
          <>
            <Badge
              variant={
                diagnosis.status === "active"
                  ? "warning"
                  : diagnosis.status === "resolved"
                    ? "success"
                    : "secondary"
              }
            >
              {episode && diagnosis.status === "active"
                ? t("illness.ill")
                : t(`status.${diagnosis.status}`)}
            </Badge>
            <IconAction
              label={t("common.edit")}
              icon={<Pencil />}
              onClick={() => setEditOpen(true)}
            />
            <IconAction
              label={t("common.delete")}
              icon={<Trash2 />}
              destructive
              onClick={() => void remove()}
            />
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{t("diagnosisDetail.detailsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <DetailRow
              label={t(episode ? "illness.fields.start" : "diagnoses.fields.diagnosis")}
              value={formatDate(diagnosis.date)}
            />
            {episode && (
              <DetailRow
                label={t("illness.fields.duration")}
                value={t(`illness.days.${pluralForm(lang, days)}`, { n: String(days) })}
              />
            )}
            {diagnosis.icdCode && (
              <DetailRow label={t("diagnoses.fields.icd")} value={diagnosis.icdCode} />
            )}
            <DetailRow
              label={t("diagnoses.fields.status")}
              value={t(`status.${diagnosis.status}`)}
            />
            {diagnosis.resolvedDate && (
              <DetailRow
                label={t(episode ? "illness.fields.end" : "diagnoses.fields.resolvedDate")}
                value={formatDate(diagnosis.resolvedDate)}
              />
            )}
          </dl>
          {diagnosis.notes && (
            <div className="mt-4 border-t pt-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {t("fields.notes")}
              </p>
              <p className="whitespace-pre-wrap text-sm selectable">{diagnosis.notes}</p>
            </div>
          )}
          <RelatedLinks title={t("related.title")} items={relatedItems} />
        </CardContent>
      </Card>

      <DiagnosisForm
        open={editOpen}
        editing={diagnosis}
        profileId={profileId}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          notifyDataChanged();
        }}
      />
    </>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm selectable">{value}</dd>
    </div>
  );
}
