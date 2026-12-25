import { useState } from 'react'
import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useProfile } from '../context/ProfileContext.js'
import ImageWithFallback from './ImageWithFallback.jsx'
import {
  formatUzbekPhoneInput,
  normalizeUzbekMobilePhone,
  UZBEK_MOBILE_PHONE_ERROR,
} from '../utils/uzbek-mobile-phone.js'

const maxAvatarBytes = 1024 * 1024

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
}

function EditProfileModal({ onClose }) {
  const { t } = useAppSettings()
  const { profile, updateProfile } = useProfile()
  const [form, setForm] = useState(() => ({
    ...profile,
    phone: formatUzbekPhoneInput(profile.phone),
  }))
  const [avatarError, setAvatarError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [validationErrors, setValidationErrors] = useState({})
  const [isSaving, setIsSaving] = useState(false)

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setSaveError('')
    setValidationErrors((current) => ({ ...current, [field]: '' }))
  }

  function handleAvatarChange(event) {
    const image = event.target.files?.[0]
    if (!image) return

    setAvatarError('')
    if (!image.type.startsWith('image/')) {
      setAvatarError('profile.imageTypeError')
      return
    }
    if (image.size > maxAvatarBytes) {
      setAvatarError('profile.imageSizeError')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setAvatarError('profile.imageReadError')
        return
      }
      updateField('avatar', reader.result)
    }
    reader.onerror = () => setAvatarError('profile.imageReadError')
    reader.readAsDataURL(image)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const errors = {}
    if (!form.firstName.trim()) errors.firstName = 'profile.requiredField'
    if (!form.lastName.trim()) errors.lastName = 'profile.requiredField'
    if (!form.email.trim()) {
      errors.email = 'profile.requiredField'
    } else if (!isValidEmail(form.email.trim())) {
      errors.email = 'profile.emailInvalid'
    }

    const phone = normalizeUzbekMobilePhone(form.phone)
    if (!form.phone.trim()) {
      errors.phone = 'profile.requiredField'
    } else if (!phone) {
      errors.phone = UZBEK_MOBILE_PHONE_ERROR
    }

    setValidationErrors(errors)
    if (Object.keys(errors).length > 0) return

    try {
      setIsSaving(true)
      await updateProfile({ ...form, phone })
      onClose()
    } catch (error) {
      console.error('Could not save the profile:', error)
      if (error?.code === '23505') {
        setSaveError('Bu telefon raqami boshqa akkauntga biriktirilgan.')
      } else if (error?.code === '42501') {
        setSaveError('Kirish sessiyasi yoki ruxsat topilmadi. Akkauntdan chiqib, qayta kiring.')
      } else {
        setSaveError('Profil saqlanmadi. Internet aloqasini va kiritilgan maʼlumotlarni tekshirib, qayta urinib koʻring.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="profile-edit-overlay">
      <section
        className="profile-edit-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-edit-title"
      >
        <header className="profile-edit-header">
          <div>
            <p className="eyebrow">{t('profile.edit')}</p>
            <h2 id="profile-edit-title">{t('profile.editTitle')}</h2>
          </div>
          <button className="profile-edit-close" type="button" onClick={onClose} aria-label={t('profile.cancel')}>
            <Icon name="close" size={18} />
          </button>
        </header>

        <form className="profile-edit-form" onSubmit={handleSubmit} noValidate>
          <div className="profile-edit-avatar-row">
            <ImageWithFallback className="profile-edit-avatar" src={form.avatar} alt="" />
            <label className="profile-edit-photo-field">
              <span>{t('profile.photo')}</span>
              <input type="file" accept="image/*" onChange={handleAvatarChange} />
              <small>{t('profile.photoHint')}</small>
            </label>
          </div>
          {avatarError && <p className="profile-edit-error" role="alert">{t(avatarError)}</p>}

          <div className="profile-edit-name-fields">
            <label className="profile-edit-field">
              <span>{t('profile.firstName')}</span>
              <input
                type="text"
                maxLength={60}
                required
                value={form.firstName}
                onChange={(event) => updateField('firstName', event.target.value)}
              />
              {validationErrors.firstName && <small className="profile-edit-validation">{t(validationErrors.firstName)}</small>}
            </label>
            <label className="profile-edit-field">
              <span>{t('profile.lastName')}</span>
              <input
                type="text"
                maxLength={60}
                required
                value={form.lastName}
                onChange={(event) => updateField('lastName', event.target.value)}
              />
              {validationErrors.lastName && <small className="profile-edit-validation">{t(validationErrors.lastName)}</small>}
            </label>
          </div>

          <label className="profile-edit-field">
            <span>{t('profile.email')}</span>
            <input
              type="email"
              maxLength={254}
              required
              value={form.email}
              onChange={(event) => updateField('email', event.target.value)}
            />
            <small>{t('profile.emailHint')}</small>
            {validationErrors.email && <small className="profile-edit-validation">{t(validationErrors.email)}</small>}
          </label>

          <label className="profile-edit-field">
            <span>{t('profile.phone')}</span>
            <input
              type="tel"
              autoComplete="tel"
              maxLength={30}
              required
              value={form.phone}
              placeholder="+998 (__) ___-__-__"
              inputMode="tel"
              aria-invalid={Boolean(validationErrors.phone)}
              onChange={(event) => updateField('phone', formatUzbekPhoneInput(event.target.value))}
            />
            <small>{t('profile.phoneHint')}</small>
            {validationErrors.phone && (
              <small className="profile-edit-validation">
                {validationErrors.phone === UZBEK_MOBILE_PHONE_ERROR
                  ? validationErrors.phone
                  : t(validationErrors.phone)}
              </small>
            )}
          </label>

          {saveError && <p className="profile-edit-error" role="alert">{t(saveError)}</p>}
          <div className="profile-edit-actions">
            <button className="profile-edit-cancel" type="button" onClick={onClose}>
              {t('profile.cancel')}
            </button>
            <button className="profile-edit-save" type="submit" disabled={isSaving}>
              {t(isSaving ? 'business.saving' : 'profile.save')}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default EditProfileModal
