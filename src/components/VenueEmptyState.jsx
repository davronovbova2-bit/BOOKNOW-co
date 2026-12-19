import { useAppSettings } from '../context/AppSettingsContext.jsx'
import EmptyState from './EmptyState.jsx'

function VenueEmptyState({ onCreateBusiness }) {
  const { t } = useAppSettings()

  return (
    <EmptyState
      icon="pin"
      eyebrow={t('venue.empty.eyebrow')}
      title={t('venue.empty.title')}
      description={t('venue.empty.description')}
      actionLabel={t('venue.empty.add')}
      onAction={onCreateBusiness}
    />
  )
}

export default VenueEmptyState
