import { supabase } from '../lib/supabase.js'

const superAdminEmail = import.meta.env.VITE_SUPER_ADMIN_EMAIL || ''

export async function getSupportAdminProfile() {
  if (!supabase) throw new Error('Supabase sozlanmagan.')

  const { data, error } = await supabase.rpc('get_support_admin_id', {
    p_email: superAdminEmail || null,
  })
  if (error) throw error
  if (typeof data === 'string' && data) {
    const { data: profile, error: profileError } = await supabase
      .from('public_profiles')
      .select('id, first_name, last_name, full_name, phone, avatar_url')
      .eq('id', data)
      .maybeSingle()
    if (profileError) throw profileError
    if (!profile) throw new Error('BookNow Super Admin profili topilmadi.')
    return { ...profile, role: 'super_admin' }
  }
  if (!data || typeof data !== 'object' || typeof data.id !== 'string' || !data.id) {
    throw new Error('BookNow Super Admin topilmadi.')
  }

  return { ...data, role: 'super_admin' }
}
