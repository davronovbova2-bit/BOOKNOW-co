import EmptyState from './EmptyState.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'

function SavedPlacesPage({ onBack, onExplore }) {
  const { t } = useAppSettings()
  return (
    <section className="section-page saved-places-page" aria-label={t('saved.title')}>
      <SectionPageHeader
        eyebrow={t('saved.eyebrow')}
        title={t('saved.title')}
        description={t('saved.description')}
        onBack={onBack}
      />
      <EmptyState
        icon="heart"
        eyebrow={t('saved.count')}
        title={t('saved.emptyTitle')}
        description={t('saved.emptyCopy')}
        actionLabel={t('saved.explore')}
        onAction={onExplore}
      />
    </section>
  )
}

export default SavedPlacesPage
