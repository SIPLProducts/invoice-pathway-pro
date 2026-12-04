REVOKE ALL ON public.approval_hierarchies, public.receipt_approvals, public.approval_decisions FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.approval_hierarchies, public.receipt_approvals, public.approval_decisions FROM authenticated;
GRANT SELECT ON public.approval_hierarchies, public.receipt_approvals, public.approval_decisions TO authenticated;
GRANT ALL ON public.approval_hierarchies, public.receipt_approvals, public.approval_decisions TO service_role;