// Administrative names and codes from MIMAXUZ/uzbekistan-regions-data (GPL-3.0).
import districtsAndCities from './uzbekistan-locations.json'
import regions from './uzbekistan-regions.json'

export const uzbekistanLocationGroups = regions.map((region) => {
  const isTashkentCity = region.id === 11
  const regionLocation = {
    id: `region-${region.id}`,
    name: region.name_uz,
    type: 'Region',
    value: isTashkentCity ? 'Tashkent, Uzbekistan' : `${region.name_uz}, Uzbekistan`,
  }
  const localities = districtsAndCities
    .filter((locality) => locality.region_id === region.id)
    .map((locality) => ({
      id: `locality-${locality.id}`,
      name: locality.name_uz,
      type: locality.name_uz.toLowerCase().includes('tumani') ? 'District' : 'City',
      value: `${locality.name_uz}, ${region.name_uz}`,
    }))

  return {
    id: region.id,
    name: region.name_uz,
    options: [regionLocation, ...localities],
  }
})
