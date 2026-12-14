import { allowsMultiplePlants, rolesForPlant, rolesForPlants, setUserScope, type ScopePlant, type ScopeRole, type ScopeAssignment } from './userScope';
import { screenPermissionAllowed } from './screenAccess';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type PermAction = "view" | "create" | "edit" | "delete" | "approve";

export interface Profile {
  id: string;
  user_code: string;
  sap_user_id: string;
  name: string;
  email: string;
  contact: string | null;
  status: string;
  last_login_at: string | null;
  deleted_at: string | null;
}

export interface AuthState {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isMaster: boolean;
  roleNames: string[];
  plants: ScopePlant[];
  availableRoles: ScopeRole[];
  selectedPlant: ScopePlant | null;
  selectedPlants: ScopePlant[];
  selectablePlants: ScopePlant[];
  selectPlants: (ids: string[]) => void;
  selectedRole: ScopeRole | null;
  selectPlant: (id: string) => void;
  selectRole: (id: string) => void;
  permissions: Record<string, Record<PermAction, boolean>>;
  can: (screenKey: string, action?: PermAction) => boolean;
  refresh: () => Promise<void>;
  signIn: (login: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

const emptyPerm = (): Record<PermAction, boolean> => ({
  view: false,
  create: false,
  edit: false,
  delete: false,
  approve: false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isMaster, setIsMaster] = useState(false);
  const [roleNames, setRoleNames] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<Record<string, Record<PermAction, boolean>>>({});
  const [loading, setLoading] = useState(true);
  const [plants, setPlants] = useState<ScopePlant[]>([]);
  const [assignedRoles, setAssignedRoles] = useState<ScopeRole[]>([]);
  const [assignments, setAssignments] = useState<ScopeAssignment[]>([]);
  const [plantId, setPlantId] = useState('');
  const [plantIds, setPlantIds] = useState<string[] | null>(null);
  const [roleId, setRoleId] = useState('');
  const [rolePermissions, setRolePermissions] = useState<Record<string, Record<string, Record<PermAction, boolean>>>>({});
  const selectedPlants = useMemo(() => plantIds === null
    ? [plants.find(p => p.id === plantId) ?? plants[0]].filter((p): p is ScopePlant => !!p)
    : plants.filter(p => plantIds.includes(p.id)), [plants, plantId, plantIds]);
  const selectedPlant = selectedPlants[0] ?? null;
  const availableRoles = useMemo(() => rolesForPlants(assignedRoles, assignments, selectedPlants.map(p => p.id)), [assignedRoles, assignments, selectedPlants]);
  const selectedRole = availableRoles.find(r => r.id === roleId) ?? availableRoles[0] ?? null;
  const selectablePlants = plants.filter(p => !allowsMultiplePlants(selectedRole) || rolesForPlant(assignedRoles, assignments, p.id).some(r => r.id === selectedRole?.id));
  useLayoutEffect(() => {
    setPermissions(selectedRole ? rolePermissions[selectedRole.id] ?? {} : {});
    setIsMaster(selectedRole?.is_master ?? false);
    setUserScope(session?.user ? { userId: session.user.id, plant: selectedPlant, plants: selectedPlants, role: selectedRole, ready: !loading } : null);
  }, [session?.user.id, selectedPlant, selectedPlants, selectedRole, rolePermissions, loading]);
  const selectPlant = useCallback((id: string) => { if (plants.some(p => p.id === id)) { setPlantId(id); setPlantIds(null); setRoleId(''); } }, [plants]);
  const selectPlants = (ids: string[]) => {
    if (!selectedRole || !allowsMultiplePlants(selectedRole) || ids.some(id => !selectablePlants.some(p => p.id === id))) return;
    setRoleId(selectedRole.id);
    setPlantIds([...new Set(ids)]);
  };
  const selectRole = useCallback((id: string) => {
    const role = availableRoles.find(r => r.id === id);
    if (!role) return;
    setRoleId(id);
    if (!allowsMultiplePlants(role)) {
      const plant = selectedPlants[0] ?? plants.find(p => rolesForPlant(assignedRoles, assignments, p.id).some(r => r.id === id));
      if (plant) setPlantIds([plant.id]);
    }
  }, [availableRoles, selectedPlants, plants, assignedRoles, assignments]);
  useEffect(() => {
    if (selectedRole && !allowsMultiplePlants(selectedRole) && selectedPlants.length > 1) setPlantIds([selectedPlants[0].id]);
  }, [selectedRole, selectedPlants]);
  // Revalidate selections after assignments change; revoked memberships cannot survive refresh.
  useEffect(() => {
    if (plantIds === null || !plantIds.length) return;
    const retained = plantIds.filter(id => plants.some(p => p.id === id));
    if (retained.length !== plantIds.length) setPlantIds(retained.length ? retained : null);
  }, [plants, plantIds]);

  const loadContext = useCallback(async (uid: string) => {
    const { data: prof } = await supabase
      .from("profiles")
      .select("id,user_code,sap_user_id,name,email,contact,status,last_login_at,deleted_at")
      .eq("id", uid)
      .maybeSingle();
    setProfile((prof as Profile) ?? null);

    const { data: urs } = await supabase
      .from("user_roles")
      .select("role_id,plant_id, roles(id,name,status,is_master,deleted_at)")
      .eq("user_id", uid);

    const roles = (urs ?? [])
      .map((r) => (r as unknown as { roles: { id: string; name: string; status: string; is_master: boolean; deleted_at: string | null } | null }).roles)
      .filter((r): r is NonNullable<typeof r> => !!r && !r.deleted_at && r.status === "active");

    const { data: memberships, error: membershipError } = await supabase.from('user_plants')
      .select('plant_id,plants(id,code,name,status,deleted_at)').eq('user_id', uid);
    if (membershipError) { setPlants([]); setAssignedRoles([]); setAssignments([]); setRolePermissions({}); return; }
    const validPlants = (memberships ?? []).flatMap(m => {
      const p = m.plants;
      return p && p.status === 'active' && !p.deleted_at ? [{ id: p.id, code: p.code, name: p.name }] : [];
    }).sort((a,b) => a.code.localeCompare(b.code));
    setPlants(validPlants);
    setAssignedRoles([...new Map(roles.map(r => [r.id, r])).values()]);
    setAssignments((urs ?? []).map(r => ({ role_id: r.role_id, plant_id: r.plant_id })));
    setRoleNames([...new Set(roles.map((r) => r.name))]);


    const roleIds = [...new Set(roles.map((r) => r.id))];
    const maps: Record<string, Record<string, Record<PermAction, boolean>>> = {};
    if (roleIds.length) {
      const { data: perms } = await supabase
        .from("screen_permissions")
        .select("role_id,can_view,can_create,can_edit,can_delete,can_approve,screens(key)")
        .in("role_id", roleIds);
      for (const p of perms ?? []) {
        const key = (p as unknown as { screens: { key: string } | null }).screens?.key;
        if (!key) continue;
        const map = maps[p.role_id] ?? (maps[p.role_id] = {});
        const cur = map[key] ?? emptyPerm();
        map[key] = {
          view: cur.view || p.can_view,
          create: cur.create || p.can_create,
          edit: cur.edit || p.can_edit,
          delete: cur.delete || p.can_delete,
          approve: cur.approve || p.can_approve,
        };
      }
    }
    setRolePermissions(maps);
  }, []);

  useEffect(() => {
    let active = true;
    let loadedFor: string | null = null;

    const clear = () => {
      setProfile(null);
      setPermissions({});
      setRoleNames([]);
      setIsMaster(false);
      setPlants([]); setAssignedRoles([]); setAssignments([]); setRolePermissions({});
      setPlantId(''); setPlantIds(null); setRoleId(''); setUserScope(null);
      loadedFor = null;
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (!active) return;
      if (import.meta.env.DEV) console.debug("[auth]", event, !!s);

      if (event === "SIGNED_OUT") {
        setSession(null);
        clear();
        setLoading(false);
        return;
      }

      // Transient null session on a non-sign-out event (e.g. a rate-limited
      // token refresh): keep the current state and re-check instead of
      // dropping the user back to the login screen.
      if (!s?.user) {
        setLoading(false);
        setTimeout(async () => {
          const { data } = await supabase.auth.getSession();
          if (!active) return;
          if (data.session?.user) {
            setSession(data.session);
          } else {
            setSession(null);
            clear();
          }
        }, 1500);
        return;
      }

      setSession(s);
      if (loadedFor === s.user.id) {
        // Same user, just a refreshed token — no need to refetch RBAC data.
        setLoading(false);
        return;
      }
      loadedFor = s.user.id;
      setTimeout(() => {
        loadContext(s.user.id).finally(() => active && setLoading(false));
      }, 0);
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession((prev) => prev ?? data.session);
      if (data.session?.user) {
        if (loadedFor === data.session.user.id) {
          setLoading(false);
          return;
        }
        loadedFor = data.session.user.id;
        loadContext(data.session.user.id).finally(() => active && setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadContext]);

  const can = useCallback(
    (screenKey: string, action: PermAction = "view") => {
      if (isMaster) return true;
      return screenPermissionAllowed(permissions, screenKey, action);
    },
    [isMaster, permissions],
  );

  const refresh = useCallback(async () => {
    if (session?.user) await loadContext(session.user.id);
  }, [session, loadContext]);

  const signIn = useCallback(async (login: string, password: string) => {
    const value = login.trim();
    let email = value;
    if (!value.includes("@")) {
      const { data } = await supabase.rpc("resolve_login_email", { _login: value });
      if (!data) return { error: "No account found for that SAP User ID" };
      email = data as string;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    await supabase.rpc("touch_last_login");
    return {};
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthState>(
    () => ({ session, user: session?.user ?? null, profile, loading, isMaster, roleNames, plants, availableRoles, selectedPlant, selectedPlants, selectablePlants, selectedRole, selectPlant, selectPlants, selectRole, permissions, can, refresh, signIn, signOut }),
    [session, profile, loading, isMaster, roleNames, plants, availableRoles, selectedPlant, selectedPlants, selectablePlants, selectedRole, selectPlant, selectPlants, selectRole, permissions, can, refresh, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function initials(name?: string | null) {
  if (!name) return "??";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}
