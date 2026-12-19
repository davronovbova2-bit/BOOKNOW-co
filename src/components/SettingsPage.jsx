import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'

function SettingsSelect({ label, value, options, onChange }) {
  return (
    <label className="settings-select-row">
      <span>{label}</span>
      <span className="settings-select-control">
        <select value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <Icon name="chevronRight" size={15} />
      </span>
    </label>
  )
}

function SettingsValue({ label, value }) {
  return (
    <div className="settings-value-row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

function SettingsNumber({ label, description, value, unit, onChange }) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  function updateDraft(event) {
    const nextDraft = event.target.value
    setDraft(nextDraft)
    if (/^\d+$/.test(nextDraft) && Number.isSafeInteger(Number(nextDraft)) && Number(nextDraft) > 0) {
      onChange(Number(nextDraft))
    }
  }

  function restoreValidValue() {
    setDraft(String(value))
  }

  return (
    <div className="settings-number-row">
      <label className="settings-number-copy" htmlFor="default-group-size">
        <span>{label}</span>
        <small>{description}</small>
      </label>
      <span className="settings-number-control">
        <input
          id="default-group-size"
          type="number"
          inputMode="numeric"
          min="1"
          step="1"
          value={draft}
          onBlur={restoreValidValue}
          onChange={updateDraft}
          aria-label={label}
          aria-describedby="group-size-help"
        />
        <span>{unit}</span>
      </span>
    </div>
  )
}

function SettingsToggle({ label, description, checked, onChange }) {
  return (
    <div className="settings-toggle-row">
      <span className="settings-toggle-copy">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <button
        aria-label={label}
        aria-checked={checked}
        className={checked ? 'settings-switch checked' : 'settings-switch'}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span />
      </button>
    </div>
  )
}

function SettingsGroup({ title, children }) {
  return (
    <section className="settings-group" aria-label={title}>
      <h2>{title}</h2>
      <div className="settings-card">{children}</div>
    </section>
  )
}

function SettingsPage({ onBack, onOpenSupport, onOpenTutorial }) {
  const { settings, updateSetting, t } = useAppSettings()

  return (
    <section className="section-page settings-page" aria-label={t('settings.title')}>
      <SectionPageHeader
        eyebrow="BOOKNOW"
        title={t('settings.title')}
        description={t('settings.description')}
        onBack={onBack}
      />

      <SettingsGroup title={t('settings.preferences')}>
        <SettingsSelect
          label={t('settings.language')}
          value={settings.language}
          options={[
            { value: 'en-GB', label: t('language.enGB') },
            { value: 'uz-UZ', label: t('language.uz') },
            { value: 'ru-RU', label: t('language.ru') },
          ]}
          onChange={(value) => updateSetting('language', value)}
        />
        <SettingsValue label={t('settings.currency')} value={t('settings.currencyValue')} />
        <SettingsSelect
          label={t('settings.appearance')}
          value={settings.appearance}
          options={[
            { value: 'dark', label: t('settings.dark') },
            { value: 'light', label: t('settings.light') },
          ]}
          onChange={(value) => updateSetting('appearance', value)}
        />
        <SettingsSelect
          label={t('settings.distance')}
          value={settings.distanceUnits}
          options={[
            { value: 'Kilometres', label: t('settings.kilometres') },
            { value: 'Miles', label: t('settings.miles') },
          ]}
          onChange={(value) => updateSetting('distanceUnits', value)}
        />
        <SettingsSelect
          label={t('settings.time')}
          value={settings.timeFormat}
          options={[
            { value: '24-hour', label: t('settings.24hour') },
            { value: '12-hour', label: t('settings.12hour') },
          ]}
          onChange={(value) => updateSetting('timeFormat', value)}
        />
        <SettingsNumber
          label={t('settings.groupSize')}
          description={t('settings.groupSizeDescription')}
          value={settings.groupSize}
          unit={t('settings.people')}
          onChange={(value) => updateSetting('groupSize', value)}
        />
        <p className="settings-number-help" id="group-size-help">
          {t('settings.groupSizeHelp')}
        </p>
      </SettingsGroup>

      <SettingsGroup title={t('settings.notifications')}>
        <SettingsToggle
          label={t('settings.push')}
          description={t('settings.pushDescription')}
          checked={settings.pushNotifications}
          onChange={(value) => updateSetting('pushNotifications', value)}
        />
        <SettingsToggle
          label={t('settings.bookingUpdates')}
          description={t('settings.bookingUpdatesDescription')}
          checked={settings.bookingUpdates}
          onChange={(value) => updateSetting('bookingUpdates', value)}
        />
        <SettingsToggle
          label={t('settings.reminders')}
          description={t('settings.remindersDescription')}
          checked={settings.bookingReminders}
          onChange={(value) => updateSetting('bookingReminders', value)}
        />
        <SettingsToggle
          label={t('settings.offers')}
          description={t('settings.offersDescription')}
          checked={settings.offers}
          onChange={(value) => updateSetting('offers', value)}
        />
      </SettingsGroup>

      <SettingsGroup title={t('settings.privacy')}>
        <SettingsSelect
          label={t('settings.locationAccess')}
          value={settings.locationAccess}
          options={[
            { value: 'While using app', label: t('settings.whileUsing') },
            { value: 'Ask every time', label: t('settings.askEveryTime') },
            { value: 'Never', label: t('settings.never') },
          ]}
          onChange={(value) => updateSetting('locationAccess', value)}
        />
        <SettingsToggle
          label={t('settings.personalized')}
          description={t('settings.personalizedDescription')}
          checked={settings.personalizedRecommendations}
          onChange={(value) => updateSetting('personalizedRecommendations', value)}
        />
      </SettingsGroup>

      <SettingsGroup title={t('profile.help')}>
        <button className="settings-support-link" type="button" onClick={onOpenTutorial}>
          <Icon name="sparkle" size={17} />
          <span>Ilova qo'llanmasi (Tutorial)</span>
          <Icon name="arrowRight" size={15} />
        </button>
        <button className="settings-support-link" type="button" onClick={onOpenSupport}>
          <Icon name="help" size={17} />
          <span>{t('profile.help')}</span>
          <Icon name="arrowRight" size={15} />
        </button>
      </SettingsGroup>

      <div className="settings-version">
        <Icon name="sparkle" size={14} />
        <span>{t('settings.version')}</span>
      </div>
    </section>
  )
}

export default SettingsPage
