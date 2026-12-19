import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'
import { supabase } from '../lib/supabase.js'
import { getUzbekPhoneTelHref } from '../utils/uzbek-mobile-phone.js'

function PublicProfileCard({ userId, venueId, onChat, label, fallbackName, phoneFallback }) {
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!userId || !supabase) return undefined

    supabase
      .from('public_profiles')
      .select('id, first_name, last_name, full_name, phone, avatar_url')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) {
          setError(queryError.message)
          return
        }
        setProfile(data)
      })

    return () => {
      active = false
    }
  }, [userId])

  if (!userId) return null

  const name = profile?.full_name?.trim()
    || `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim()
    || fallbackName
    || label
    || 'Foydalanuvchi'
  const phone = profile?.phone || phoneFallback || ''
  const phoneHref = getUzbekPhoneTelHref(phone)
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <section className="public-profile-card" aria-label={`${name} profili`}>
      {profile?.avatar_url ? (
        <ImageWithFallback className="public-profile-avatar" src={profile.avatar_url} alt="" />
      ) : (
        <span className="public-profile-avatar public-profile-initials">{initials || <Icon name="profile" size={18} />}</span>
      )}
      <div className="public-profile-copy">
        <span className="public-profile-label">{label || 'Profil'}</span>
        <strong>{name}</strong>
        {phoneHref ? (
          <a href={phoneHref} className="public-profile-phone">{phone}</a>
        ) : error ? (
          <span className="public-profile-phone-error">Profil ma’lumotlari yuklanmadi</span>
        ) : (
          <span className="public-profile-phone">Telefon raqami mavjud emas</span>
        )}
      </div>
      <div className="public-profile-actions">
        {phoneHref ? (
          <a className="public-profile-action" href={phoneHref} aria-label={`${name} ga qo‘ng‘iroq qilish`}>
            <Icon name="phone" size={16} />
            <span>Qo‘ng‘iroq</span>
          </a>
        ) : (
          <button className="public-profile-action call-disabled" type="button" disabled title="Telefon raqami mavjud emas">
            <Icon name="phone" size={16} />
            <span>Qo‘ng‘iroq</span>
          </button>
        )}
        <button
          className="public-profile-action chat-action"
          type="button"
          onClick={() => onChat?.(userId, venueId)}
          aria-label={`${name} bilan chat`}
        >
          <Icon name="messages" size={16} />
          <span>Chat</span>
        </button>
      </div>
    </section>
  )
}

export default PublicProfileCard
