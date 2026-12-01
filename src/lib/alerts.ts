import Swal from "sweetalert2";

export interface AlertDetail { label: string; value: string; newGroup?: boolean }
export type AlertContent = string | AlertDetail[];

const base = {
  confirmButtonColor: "hsl(var(--primary))",
  cancelButtonColor: "hsl(var(--muted-foreground))",
  background: "hsl(var(--card))",
  color: "hsl(var(--foreground))",
  customClass: { popup: "portal-alert", htmlContainer: "portal-alert-content" },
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
  Swal.fire({ ...base, icon: "success", titleText: title, ...contentOptions(content) });

export const alertError = (title: string, content?: AlertContent) =>
  Swal.fire({ ...base, icon: "error", titleText: title, ...contentOptions(content) });

export const confirmAction = async (title: string, content?: AlertContent, confirmText = "Yes, post") =>
  (await Swal.fire({ ...base, icon: "question", titleText: title, ...contentOptions(content), showCancelButton: true, confirmButtonText: confirmText })).isConfirmed;
