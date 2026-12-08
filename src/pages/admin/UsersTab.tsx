import { useMemo, useState } from "react";
import { ChevronDown, Eye, EyeOff, Loader2, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { callAdmin, type PlantRow, type RoleRow, type UserRow } from "@/lib/rbac";
import { useDmrPlants } from '@/hooks/useDmrPlants';
import { dmrPlantOptions } from '@/lib/dmrPlants';
import { collectPlantRoles, selectedPlantRolePairs, userPlantLabel, type RolesByPlant } from "@/lib/userPlantRoles";
import { DmrPlantSourceStatus } from '@/components/DmrPlantSourceStatus';

interface Props {
  users: UserRow[];
  plants: PlantRow[];
  roles: RoleRow[];
  loading: boolean;
  reload: () => void;
}

interface FormState {
  id?: string;
  sap_user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  contact: string;
  password: string;
  confirm_password: string;
  status: string;
  plant_ids: string[];
  role_ids: string[];
  roleByPlant: RolesByPlant;
}

const emptyForm: FormState = {
  sap_user_id: "",
  first_name: "",
  last_name: "",
  email: "",
  contact: "",
  password: "",
  confirm_password: "",
  status: "active",
  plant_ids: [],
  role_ids: [],
  roleByPlant: {},
};

const PHONE_RE = /^\+?[0-9][0-9\s-]{7,18}$/;


export function UsersTab({ users, plants, roles, loading, reload }: Props) {
  const { can } = useAuth();
  const source = useDmrPlants();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [plantFilter, setPlantFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showDeleted, setShowDeleted] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const plantOptions = dmrPlantOptions(source.sourceError ? [] : source.data?.codes ?? [], source.data?.plants ?? plants, form.plant_ids);
  const plantFilterOptions = dmrPlantOptions(source.sourceError ? [] : source.data?.codes ?? [], source.data?.plants ?? plants, users.flatMap(u => u.plants.map(p => p.plant_id)));

  const changeField = (key: keyof FormState, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => { const next = { ...previous }; delete next[key]; return next; });
  };
  const errorProps = (key: string) => ({
    "aria-invalid": Boolean(errors[key]),
    "aria-describedby": errors[key] ? `user-${key}-error` : undefined,
  });

  const plantName = (id: string) => {
    const p = plants.find((x) => x.id === id);
    return p ? userPlantLabel(p) : "—";
  };
  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? "—";
  const selectableRoles = useMemo(
    () => (form.role_ids.length ? roles.filter((r) => form.role_ids.includes(r.id)) : roles),
    [roles, form.role_ids],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!showDeleted && u.deleted_at) return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (plantFilter !== "all" && !u.plants.some((p) => p.plant_id === plantFilter)) return false;
      if (roleFilter !== "all" && !u.roles.some((r) => r.role_id === roleFilter)) return false;
      if (!q) return true;
      return [u.name, u.email, u.sap_user_id, u.user_code, u.contact ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [users, search, statusFilter, plantFilter, roleFilter, showDeleted]);

  const openCreate = () => {
    setForm(emptyForm);
    setErrors({});
    setOpen(true);
  };

  const openEdit = (u: UserRow) => {
    const roleByPlant = collectPlantRoles(u.roles);
    const parts = (u.name ?? "").trim().split(/\s+/);
    setForm({
      id: u.id,
      sap_user_id: u.sap_user_id,
      first_name: parts[0] ?? "",
      last_name: parts.slice(1).join(" "),
      email: u.email,
      contact: u.contact ?? "",
      password: "",
      confirm_password: "",
      status: u.status,
      plant_ids: u.plants.map((p) => p.plant_id),
      role_ids: Array.from(new Set(u.roles.map((r) => r.role_id))),
      roleByPlant,
    });
    setErrors({});
    setOpen(true);
  };

  const togglePlant = (id: string) => {
    setForm((f) => {
      const has = f.plant_ids.includes(id);
      const plant_ids = has ? f.plant_ids.filter((p) => p !== id) : [...f.plant_ids, id];
      const roleByPlant = { ...f.roleByPlant };
      if (has) delete roleByPlant[id];
      return { ...f, plant_ids, roleByPlant };
    });
  };

  const toggleRole = (id: string) => {
    setForm((f) => {
      const has = f.role_ids.includes(id);
      const role_ids = has ? f.role_ids.filter((r) => r !== id) : [...f.role_ids, id];
      const roleByPlant = { ...f.roleByPlant };
      if (has) {
        for (const k of Object.keys(roleByPlant)) roleByPlant[k] = roleByPlant[k].filter(rid => rid !== id);
      }
      return { ...f, role_ids, roleByPlant };
    });
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.sap_user_id.trim()) e.sap_user_id = "SAP User ID is required";
    if (!form.first_name.trim()) e.first_name = "First name is required";
    if (!form.last_name.trim()) e.last_name = "Last name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = "Enter a valid email";
    if (!form.contact.trim()) e.contact = "Contact is required";
    else if (!PHONE_RE.test(form.contact.trim())) e.contact = "Enter a valid phone number";

    if (!form.id) {
      if (form.password.length < 8) e.password = "Password must be at least 8 characters";
      if (!form.confirm_password) e.confirm_password = "Confirm the password";
      else if (form.password !== form.confirm_password) e.confirm_password = "Passwords do not match";
    } else if (form.password || form.confirm_password) {
      if (form.password.length < 8) e.password = "Password must be at least 8 characters";
      if (form.password !== form.confirm_password) e.confirm_password = "Passwords do not match";
    }

    if (form.plant_ids.length === 0) e.plants = "Select at least one plant";
    if (form.role_ids.length === 0) e.roles = "Select at least one role";
    if (form.plant_ids.some((pid) => !(form.roleByPlant[pid] ?? []).some(rid => form.role_ids.includes(rid)))) e.rolePerPlant = "Assign at least one role for each selected plant";

    setErrors(e);
    if (Object.keys(e).length) {
      toast.error("Please fix the highlighted fields");
      setTimeout(() => document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"]')?.focus(), 50);
      return false;
    }
    return true;
  };

  const save = async () => {
    if (!validate()) return;

    const rolePairs = selectedPlantRolePairs(form.plant_ids, form.role_ids, form.roleByPlant);

    const seen = new Set<string>();
    for (const p of rolePairs) {
      const key = `${p.plant_id}|${p.role_id}`;
      if (seen.has(key)) {
        toast.error("Duplicate plant + role combination");
        return;
      }
      seen.add(key);
    }

    setSaving(true);
    try {
      await callAdmin(form.id ? "update_user" : "create_user", {
        id: form.id,
        sap_user_id: form.sap_user_id.trim(),
        name: `${form.first_name.trim()} ${form.last_name.trim()}`.trim(),
        email: form.email.trim(),
        contact: form.contact.trim(),
        password: form.password || undefined,
        status: form.status,
        plant_ids: form.plant_ids,
        roles: rolePairs,
      });
      toast.success(form.id ? "User updated" : "User created");
      setOpen(false);
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save user");
    } finally {
      setSaving(false);
    }
  };


  const doDelete = async (mode: "soft" | "permanent") => {
    if (!deleteTarget) return;
    try {
      await callAdmin("delete_user", { id: deleteTarget.id, mode });
      toast.success(mode === "permanent" ? "User permanently deleted" : "User moved to deleted");
      setDeleteTarget(null);
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete user");
    }
  };

  const restore = async (u: UserRow) => {
    try {
      await callAdmin("restore_user", { id: u.id });
      toast.success("User restored");
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not restore user");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name, email, SAP ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        <Select value={plantFilter} onValueChange={setPlantFilter}>
          <SelectTrigger className="h-9 w-[170px]"><SelectValue placeholder="Plant" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All plants</SelectItem>
            {plantFilterOptions.map((p) => (
              <SelectItem key={p.value} value={p.value} disabled={!p.id}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder="Role" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {roles.map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs">
          <Switch checked={showDeleted} onCheckedChange={setShowDeleted} aria-label="Show deleted users" />
          Show deleted
        </label>
        {can("user_management", "create") && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> New user
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
        <table className="w-full min-w-[1000px] whitespace-nowrap text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left font-semibold">SAP User ID</th>
              <th className="px-4 py-3 text-left font-semibold">Name</th>
              <th className="px-4 py-3 text-left font-semibold">Email</th>
              <th className="px-4 py-3 text-left font-semibold">Contact</th>
              <th className="px-4 py-3 text-left font-semibold">Status</th>
              <th className="px-4 py-3 text-left font-semibold">Plants</th>
              <th className="px-4 py-3 text-left font-semibold">Roles</th>
              <th className="px-4 py-3 text-left font-semibold">Last Login</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">No users found</td></tr>
            ) : (
              filtered.map((u) => (
                <tr key={u.id} className={u.deleted_at ? "bg-destructive/5" : "hover:bg-muted/40"}>
                  <td className="px-4 py-3 font-medium">
                    {u.sap_user_id}
                    <div className="text-[11px] text-muted-foreground">{u.user_code}</div>
                  </td>
                  <td className="px-4 py-3">{u.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">{u.contact ?? "—"}</td>
                  <td className="px-4 py-3">
                    {u.deleted_at ? (
                      <Badge variant="destructive">Deleted</Badge>
                    ) : (
                      <Badge variant={u.status === "active" ? "default" : "secondary"}>{u.status}</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.plants.length === 0 ? <span className="text-muted-foreground">—</span> :
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button size="sm" variant="outline" aria-label={`View plants for ${u.name}`}>
                            {u.plants.length} {u.plants.length === 1 ? "Plant" : "Plants"}<ChevronDown className="h-4 w-4" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="max-h-[var(--radix-popover-content-available-height)] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto whitespace-normal">
                          <h4 className="mb-2 font-semibold">Plants — {u.name}</h4>
                          <ul className="space-y-2 text-sm">
                            {u.plants.map(p => <li key={p.plant_id} className="break-words">{plantName(p.plant_id)}</li>)}
                          </ul>
                        </PopoverContent>
                      </Popover>}
                  </td>
                  <td className="px-4 py-3">
                    {u.roles.length === 0 ? <span className="text-muted-foreground">—</span> :
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button size="sm" variant="outline" aria-label={`View roles for ${u.name}`}>
                            {u.roles.length} {u.roles.length === 1 ? "Role" : "Roles"}<ChevronDown className="h-4 w-4" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto whitespace-normal">
                          <h4 className="mb-2 font-semibold">Roles — {u.name}</h4>
                          <ul className="space-y-2 text-sm">
                            {u.roles.map((r, i) => <li key={i} className="break-words">
                              <span className="font-medium">{roleName(r.role_id)}</span>
                              <span className="block text-muted-foreground">{r.plant_id ? plantName(r.plant_id) : "All plants"}</span>
                            </li>)}
                          </ul>
                        </PopoverContent>
                      </Popover>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : "Never"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {u.deleted_at && can("user_management", "edit") && (
                        <Button size="sm" variant="ghost" onClick={() => restore(u)}>
                          <RotateCcw className="h-4 w-4" /> Restore
                        </Button>
                      )}
                      {!u.deleted_at && can("user_management", "edit") && (
                        <Button size="icon" variant="ghost" onClick={() => openEdit(u)} aria-label="Edit user">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      {can("user_management", "delete") && (
                        <Button size="icon" variant="destructiveOutline" onClick={() => setDeleteTarget(u)} aria-label="Delete user">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit user" : "Create user"}</DialogTitle>
            <DialogDescription>
              USER_ID is generated automatically. Assign plants first, then select one or more roles for each plant.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SAP User ID" errorKey="sap_user_id" required error={errors.sap_user_id}>
              <Input
                {...errorProps("sap_user_id")}
                placeholder="e.g. SAP12345"
                value={form.sap_user_id}
                onChange={(e) => changeField("sap_user_id", e.target.value)}
              />
            </Field>
            <Field label="First Name" errorKey="first_name" required error={errors.first_name}>
              <Input
                {...errorProps("first_name")}
                placeholder="Enter first name"
                value={form.first_name}
                onChange={(e) => changeField("first_name", e.target.value)}
              />
            </Field>
            <Field label="Last Name" errorKey="last_name" required error={errors.last_name}>
              <Input
                {...errorProps("last_name")}
                placeholder="Enter last name"
                value={form.last_name}
                onChange={(e) => changeField("last_name", e.target.value)}
              />
            </Field>
            <Field label="Email" errorKey="email" required error={errors.email}>
              <Input
                {...errorProps("email")}
                type="email"
                placeholder="Enter email address"
                value={form.email}
                onChange={(e) => changeField("email", e.target.value)}
              />
            </Field>
            <Field label="Contact" errorKey="contact" required error={errors.contact}>
              <Input
                {...errorProps("contact")}
                type="tel"
                inputMode="tel"
                placeholder="Enter contact number"
                value={form.contact}
                onChange={(e) => changeField("contact", e.target.value)}
              />
            </Field>
            <Field label="Status" errorKey="status" required error={errors.status}>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger {...errorProps("status")}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label={form.id ? "New password (optional)" : "Password"} errorKey="password" required={!form.id} error={errors.password}>
              <div className="relative">
                <Input
                  {...errorProps("password")}
                  type={showPw ? "text" : "password"}
                  placeholder="Enter password"
                  className="pr-10"
                  value={form.password}
                  onChange={(e) => changeField("password", e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            <Field label="Confirm Password" errorKey="confirm_password" required={!form.id} error={errors.confirm_password}>
              <div className="relative">
                <Input
                  {...errorProps("confirm_password")}
                  type={showPw2 ? "text" : "password"}
                  placeholder="Confirm password"
                  className="pr-10"
                  value={form.confirm_password}
                  onChange={(e) => changeField("confirm_password", e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPw2 ? "Hide password" : "Show password"}
                  onClick={() => setShowPw2((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPw2 ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Plants <span className="text-destructive">*</span>
            </Label>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" disabled={source.loading || !!source.sourceError} className="w-full justify-between font-normal">
                  {form.plant_ids.length ? `${form.plant_ids.length} plant(s) selected` : "Select one or more plants"}
                  <ChevronDown className="h-4 w-4 opacity-60" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-2" align="start">
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {plantOptions.map((p) => (
                    <label key={p.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                      <Checkbox checked={!!p.id && form.plant_ids.includes(p.id)} disabled={!p.id || (p.disabled && !form.plant_ids.includes(p.id))} onCheckedChange={() => { if (p.id) togglePlant(p.id); }} />
                      {p.label}
                    </label>
                  ))}
                  {plantOptions.length === 0 && <span className="block px-2 py-1.5 text-sm text-muted-foreground">No DMR plants available.</span>}
                </div>
              </PopoverContent>
            </Popover>
            <DmrPlantSourceStatus loading={source.loading} error={source.sourceError} refresh={source.refresh} allowSync onSynced={reload}/>
            {form.plant_ids.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {form.plant_ids.map((pid) => (
                  <Badge key={pid} variant="secondary" className="gap-1">
                    {plantName(pid)}
                    <button type="button" aria-label="Remove plant" onClick={() => togglePlant(pid)}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            {errors.plants && <p className="text-xs text-destructive">{errors.plants}</p>}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Roles <span className="text-destructive">*</span>
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-between font-normal">
                  {form.role_ids.length ? `${form.role_ids.length} role(s) selected` : "Select roles"}
                  <ChevronDown className="h-4 w-4 opacity-60" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-2" align="start">
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {roles.map((r) => (
                    <label key={r.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                      <Checkbox checked={form.role_ids.includes(r.id)} onCheckedChange={() => toggleRole(r.id)} />
                      {r.name}
                    </label>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            {form.role_ids.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {form.role_ids.map((rid) => (
                  <Badge key={rid} variant="secondary" className="gap-1">
                    {roleName(rid)}
                    <button type="button" aria-label="Remove role" onClick={() => toggleRole(rid)}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            {errors.roles && <p className="text-xs text-destructive">{errors.roles}</p>}

            <div className="space-y-2 rounded-lg border p-3">
              {form.plant_ids.map((pid) => (
                <div key={pid} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                  <span className="w-24 shrink-0 text-sm font-medium">{plantName(pid)}</span>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="h-auto min-h-9 min-w-0 flex-1 justify-between font-normal" aria-label={`Roles for plant ${plantName(pid)}`}>
                        <span className="min-w-0 break-words text-left">{(form.roleByPlant[pid] ?? []).length ? (form.roleByPlant[pid] ?? []).map(roleName).join(", ") : "Select roles"}</span>
                        <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-2" align="start">
                      <div className="max-h-56 space-y-1 overflow-y-auto">
                        {selectableRoles.map(r => <label key={r.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                          <Checkbox aria-label={`${r.name} for plant ${plantName(pid)}`} checked={(form.roleByPlant[pid] ?? []).includes(r.id)} onCheckedChange={() => setForm(f => {
                            const selected = f.roleByPlant[pid] ?? [];
                            const next = selected.includes(r.id) ? selected.filter(id => id !== r.id) : [...selected, r.id];
                            return { ...f, roleByPlant: { ...f.roleByPlant, [pid]: next } };
                          })} />
                          {r.name}
                        </label>)}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              ))}
              {form.plant_ids.length === 0 && (
                <p className="text-sm text-muted-foreground">Please select a plant and assign at least one role for each plant.</p>
              )}
            </div>
            {errors.rolePerPlant && <p className="text-xs text-destructive">{errors.rolePerPlant}</p>}
          </div>
          </div>



          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="success" onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Temporary delete blocks sign-in and can be restored later. Permanent delete removes the account and all
              assignments — this cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button variant="warning" onClick={() => doDelete("soft")}>Temporary delete</Button>
            <AlertDialogAction className="button-danger" onClick={() => doDelete("permanent")}>
              Permanent delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Field({
  label,
  required,
  error,
  errorKey,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  errorKey?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p id={errorKey ? `user-${errorKey}-error` : undefined} className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

