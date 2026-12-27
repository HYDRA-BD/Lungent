-- Read-only. Run in the Supabase SQL editor before and after deploying the role change.
-- Sign-up used to let anyone pick a privileged role, so check every row you do not recognise.
SELECT u.email,
       u.created_at,
       u.raw_user_meta_data->>'role' AS self_declared_role, -- no longer trusted
       u.raw_app_meta_data->>'role'  AS trusted_role,       -- what the app now uses
       up.status,
       array_agg(ur.role_id) FILTER (WHERE ur.role_id IS NOT NULL) AS database_roles
FROM auth.users u
LEFT JOIN public.user_profiles up ON up.auth_user_id = u.id
LEFT JOIN public.user_roles ur ON ur.user_id = up.id
GROUP BY u.id, up.status
HAVING COALESCE(u.raw_user_meta_data->>'role', 'General User') <> 'General User'
    OR u.raw_app_meta_data->>'role' IS NOT NULL
    OR bool_or(ur.role_id <> 'patient')
ORDER BY u.created_at;

-- To grant a role to a person you have verified, run this by hand with their email:
-- UPDATE auth.users
-- SET raw_app_meta_data = raw_app_meta_data || '{"role": "Admin"}'::jsonb
-- WHERE email = 'person@example.com';
