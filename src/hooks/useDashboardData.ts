import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGateApis } from "./useGateApis";
import { useSapApis } from "@/lib/sapApisStore";
import { useSapConnection } from "@/lib/sapConnection";
import { readSapConfigured } from "@/lib/sapConfiguredRead";
import { ALL_MAT_DOC_API, materialDocumentKey, scopeMaterialDocuments } from "@/lib/materialDocuments";
import { loadReceiptTypes } from "@/lib/receiptHistory";
import { loadApprovals } from "@/lib/receiptApprovals";
import { scopeReady, scopeKey, scopeRows, useUserScope } from "@/lib/userScope";
import { buildDashboardRows, type DashboardApproval, type DashboardSourceRow } from "@/lib/dashboardData";
import { useReceiptUpdates } from "@/lib/receiptUpdates";
import { getPath } from "@/lib/getPath";

export function useDashboardData() {
  const scope = useUserScope();
  const key = scopeKey(scope);
  const { selectedApi } = useGateApis();
  const apis = useSapApis();
  const documentApi = apis.find(api => api.name === ALL_MAT_DOC_API);
  const connection = useSapConnection();
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick(value => value + 1), []);
  useReceiptUpdates(refresh);
  const generation = useRef(0);
  const [snapshot, setSnapshot] = useState<{ key: string; receipts: DashboardSourceRow[]; documents: DashboardSourceRow[]; types: Record<string, string>; approvals: DashboardApproval[]; updated: Date | null; loading: boolean; errors: string[] }>({ key: "", receipts: [], documents: [], types: {}, approvals: [], updated: null, loading: true, errors: [] });

  useEffect(() => {
    const controller = new AbortController();
    const version = ++generation.current;
    setSnapshot({ key, receipts: [], documents: [], types: {}, approvals: [], updated: null, loading: true, errors: [] });
    if (!scope || !scopeReady(scope)) {
      setSnapshot({ key, receipts: [], documents: [], types: {}, approvals: [], updated: null, loading: false, errors: ["Select an assigned Plant and Role to load the dashboard."] });
      return () => controller.abort();
    }
    async function load() {
      const reads = await Promise.allSettled([
        selectedApi ? readSapConfigured(selectedApi, selectedApi.endpoint, controller.signal) : Promise.reject(new Error("Activate Get DMR List in SAP API Settings.")),
        documentApi ? readSapConfigured(documentApi, documentApi.endpoint, controller.signal) : Promise.reject(new Error(`Activate ${ALL_MAT_DOC_API} in SAP API Settings.`)),
        loadReceiptTypes(),
        loadApprovals(),
      ]);
      if (controller.signal.aborted || generation.current !== version) return;
      const labels = ["All DMR", "All Mat Doc", "Receipt types", "Approval status"];
      const errors = reads.flatMap((result, index) => result.status === "rejected" ? [`${labels[index]}: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`] : []);
      const [receipts, documents, types, approvals] = reads;
      // Publish a complete snapshot only. Failures are never interpreted as zeros.
      if (receipts.status !== "fulfilled" || documents.status !== "fulfilled" || types.status !== "fulfilled" || approvals.status !== "fulfilled") {
        setSnapshot({ key, receipts: [], documents: [], types: {}, approvals: [], updated: null, loading: false, errors }); return;
      }
      const distinctDocuments = [...new Map(documents.value.map(row => [JSON.stringify([materialDocumentKey(row), ...["ServiceEntrySheet", "CancelRefDoc", "CancelRefYear", "PostingDate"].map(path => getPath(row, path) ?? "")]), row])).values()];
      setSnapshot({ key, receipts: scopeRows(receipts.value, selectedApi, scope), documents: scopeMaterialDocuments(distinctDocuments, documentApi, scope), types: types.value, approvals: approvals.value, updated: new Date(), loading: false, errors: [] });
    }
    void load();
    return () => controller.abort();
  }, [key, selectedApi, documentApi, connection.updatedAt, connection.middlewareUrl, tick]);

  const current = snapshot.key === key ? snapshot : { ...snapshot, receipts: [], documents: [], types: {}, approvals: [], updated: null, loading: true, errors: [] };
  useBrandLoading(current.loading, "Loading dashboard…");
  const data = useMemo(() => buildDashboardRows(current.receipts, current.documents, current.types, selectedApi ?? undefined, current.approvals), [current.receipts, current.documents, current.types, current.approvals, selectedApi]);
  return { ...data, loading: current.loading, errors: current.errors, updated: current.updated, refresh, scope };
}