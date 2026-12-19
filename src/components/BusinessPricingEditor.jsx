import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { getBusinessPricingGroups } from '../data/business-pricing.js'
import BusinessImageField from './BusinessImageField.jsx'
import Icon from './Icon.jsx'

function BusinessPricingEditor({ category, value, onChange, onPendingChange }) {
  const { t } = useAppSettings()
  const groups = getBusinessPricingGroups(category, value)

  function updateItem(groupId, itemId, changes) {
    onChange((current) => ({
      ...current,
      [groupId]: (current[groupId] || []).map((item) => (
        item.id === itemId ? { ...item, ...changes } : item
      )),
    }))
  }

  function addItem(group) {
    const id = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `custom-${group.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`
    onChange((current) => ({
      ...current,
      [group.id]: [
        ...(current[group.id] || []),
        {
          id,
          name: '',
          labelKey: '',
          enabled: true,
          priceUzs: '',
          ...(group.id === 'services' && { durationMinutes: '30' }),
          ...(group.id === 'addOns' && { quantity: false }),
        },
      ],
    }))
  }

  if (!groups.length) return null

  return (
    <div className="business-pricing-groups">
      <p className="business-image-guidance">{t('business.optionalOffersHint')}</p>
      <p className="business-image-guidance">{t('business.offerImageHint')}</p>
      {groups.map((group) => (
        <section className={`business-pricing-group business-pricing-group-${group.id}`} key={group.id}>
          <div className="business-pricing-group-heading">
            <h3>{t(group.titleKey)}</h3>
            <button type="button" className="business-secondary-button" onClick={() => addItem(group)}>
              <Icon name="plus" size={14} /> {t('business.addOffer')}
            </button>
          </div>
          <div className={`business-pricing-columns business-pricing-columns-${group.id}`} aria-hidden="true">
            <span>{t('business.offerEnabled')}</span>
            <span>{t('business.offerName')}</span>
            {group.id === 'services' && <span>{t('business.serviceDuration')}</span>}
            <span>{t('business.price')}</span>
            {group.id === 'addOns' && <span>{t('business.quantityPricing')}</span>}
          </div>
          <div className="business-service-editor-list">
            {group.items.map((catalogItem) => {
              const valueItem = value[group.id]?.find((item) => item.id === catalogItem.id)
              if (!valueItem) return null
              const fallbackName = catalogItem.labelKey
                ? t(catalogItem.labelKey)
                : t('business.offerNamePlaceholder')

              return (
                <div className={`business-pricing-row${valueItem.enabled ? '' : ' is-disabled'}`} key={catalogItem.id}>
                  <label className="business-pricing-enabled">
                    <input
                      type="checkbox"
                      checked={valueItem.enabled}
                      aria-label={`${t('business.offerEnabled')}: ${valueItem.name || fallbackName}`}
                      onChange={(event) => updateItem(group.id, catalogItem.id, { enabled: event.target.checked })}
                    />
                    <span className="business-pricing-state">
                      {valueItem.enabled ? t('business.enabled') : ''}
                    </span>
                  </label>
                  <div className="business-pricing-offer">
                    <label className="business-form-field business-pricing-name">
                      <span>{t('business.offerName')}</span>
                      <input
                        value={valueItem.name}
                        placeholder={fallbackName}
                        required={valueItem.enabled && !catalogItem.labelKey}
                        disabled={!valueItem.enabled}
                        maxLength={100}
                        onChange={(event) => updateItem(group.id, catalogItem.id, { name: event.target.value })}
                      />
                    </label>
                    <BusinessImageField
                      id={`pricing:${group.id}:${catalogItem.id}`}
                      image={valueItem.image}
                      onChange={(image) => updateItem(group.id, catalogItem.id, { image })}
                      onPendingChange={onPendingChange}
                    />
                  </div>
                  {group.id === 'services' && (
                    <label className="business-form-field business-pricing-duration">
                      <span>{t('business.serviceDuration')}</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required={valueItem.enabled}
                        disabled={!valueItem.enabled}
                        value={valueItem.durationMinutes}
                        onChange={(event) => updateItem(group.id, catalogItem.id, { durationMinutes: event.target.value })}
                      />
                    </label>
                  )}
                  <label className="business-form-field business-pricing-price">
                    <span>{t('business.price')}</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required={valueItem.enabled}
                      disabled={!valueItem.enabled}
                      value={valueItem.priceUzs}
                      onChange={(event) => updateItem(group.id, catalogItem.id, { priceUzs: event.target.value })}
                    />
                  </label>
                  {group.id === 'addOns' && (
                    <label className="business-pricing-quantity">
                      <input
                        type="checkbox"
                        checked={valueItem.quantity}
                        disabled={!valueItem.enabled}
                        aria-label={`${t('business.quantityPricing')}: ${valueItem.name || fallbackName}`}
                        onChange={(event) => updateItem(group.id, catalogItem.id, { quantity: event.target.checked })}
                      />
                      <span>{t('business.quantityPricing')}</span>
                    </label>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

export default BusinessPricingEditor
