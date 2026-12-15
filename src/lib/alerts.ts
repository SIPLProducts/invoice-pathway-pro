import Swal from "sweetalert2";
import { withBrandLoadingPaused } from './brandLoading';

export interface AlertDetail { label: string; value: string; newGroup?: boolean }
export type AlertContent = string | AlertDetail[];

const base = {
  buttonsStyling: false,
  background: "hsl(var(--card))",
  color: "hsl(var(--foreground))",
  customClass: { popup: "portal-alert", htmlContainer: "portal-alert-content", confirmButton: "portal-button button-success button-filled portal-alert-button", cancelButton: "portal-button button-brand button-outline portal-alert-button" },
};

// SAP values are always text nodes, never executable HTML.
const contentOptions = (content?: AlertContent) => {
  if (!Array.isArray(content)) return { text: content };
  const container = document.createElement("div");
  container.className = "portal-alert-details";
  for (const detail of content) {
    const row = document.createElement("div");
    row.className = `portal-alert-detail${detail.newGroup ? " portal-alert-group" : ""}`;
    const label = document.createElement("strong");
    label.textContent = `${detail.label}: `;
    const value = document.createElement("span");
    value.textContent = detail.value;
    row.append(label, value);
    container.append(row);
  }
  return { html: container };
};

export const alertSuccess = (title: string, content?: AlertContent) =>
  withBrandLoadingPaused(() => Swal.fire({ ...base, icon: "success", titleText: title, ...contentOptions(content) }));

export const alertError = (title: string, content?: AlertContent) =>
  withBrandLoadingPaused(() => Swal.fire({ ...base, icon: "error", titleText: title, ...contentOptions(content) }));

export const confirmAction = async (title: string, content?: AlertContent, confirmText = "Yes, post", tone: "success" | "warning" | "danger" = "success", cancelText = "Cancel", dismissible = true) =>
  (await withBrandLoadingPaused(() => Swal.fire({ ...base, customClass: { ...base.customClass, confirmButton: `portal-button button-${tone} button-filled portal-alert-button` }, icon: "question", titleText: title, ...contentOptions(content), showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: cancelText, allowOutsideClick: dismissible, allowEscapeKey: dismissible }))).isConfirmed;
