import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.js'

const placeholderImage = 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800'
const categories = [
  { value: 'Football Fields', label: 'Stadion / Sport' },
  { value: 'Restaurants', label: 'Choyxona / Restoran' },
  { value: 'Barbershops', label: 'Sartaroshxona / Go‘zallik' },
  { value: 'Auto Services', label: 'Avtoservis' },
  { value: 'Other', label: 'Boshqa' },
]

function CreateBusiness() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    category: '',
    city: '',
    address: '',
    phone: '',
    pricePerHour: '',
    cardNumber: '',
    description: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  function navigateTo(path) {
    navigate(path)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    if (isSubmitting) return
    if (!user?.id) {
      window.alert('Avval akkauntingizga kiring.')
      navigateTo('/login?next=%2Fbusiness-create')
      return
    }
    if (!supabase) {
      window.alert('Xato: Supabase sozlanmagan.')
      return
    }

    setIsSubmitting(true)
    try {
      const { data: existingProfile, error: profileLookupError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle()
      if (profileLookupError) throw profileLookupError

      const fullName = user.full_name || user.fullName || user.email || 'Foydalanuvchi'
      if (!existingProfile) {
        const { error: profileUpsertError } = await supabase
          .from('profiles')
          .upsert({
            id: user.id,
            full_name: fullName,
            email: user.email || '',
          }, { onConflict: 'id' })
        if (profileUpsertError) throw profileUpsertError
      } else {
        const { error: profileUpdateError } = await supabase
          .from('profiles')
          .update({ full_name: fullName, email: user.email || '' })
          .eq('id', user.id)
        if (profileUpdateError) throw profileUpdateError
      }

      const pricePerHour = Number(form.pricePerHour)
      const { data: business, error: businessError } = await supabase
        .from('businesses')
        .insert({
          owner_id: user.id,
          name: form.name.trim(),
          title: form.name.trim(),
          category: form.category,
          city: form.city.trim(),
          address: form.address.trim(),
          phone: form.phone.trim(),
          description: form.description.trim(),
          price_per_hour: pricePerHour,
          price_per_unit: pricePerHour,
          price_uzs: pricePerHour,
          unit: 'hour',
          unit_type: 'hour',
          location: { address: form.address.trim() },
          open_time: '09:00',
          close_time: '22:00',
          working_hours: {},
          image_url: placeholderImage,
          images: [placeholderImage],
          status: 'approved',
          business_listing: true,
          is_active: true,
        })
        .select('id')
        .single()
      if (businessError) throw businessError

      if (form.cardNumber.trim()) {
        const { error: paymentDetailsError } = await supabase
          .from('business_payment_details')
          .upsert({
            business_id: business.id,
            payment_card: form.cardNumber.trim(),
            card_number: form.cardNumber.trim(),
            card_holder: fullName,
          }, { onConflict: 'business_id' })
        if (paymentDetailsError) {
          const { error: rollbackError } = await supabase
            .from('businesses')
            .delete()
            .eq('id', business.id)
          if (rollbackError) console.error('Could not roll back business after payment details failed:', rollbackError)
          throw paymentDetailsError
        }
      }

      window.alert('Biznes muvaffaqiyatli yaratildi.')
      navigateTo('/')
    } catch (error) {
      console.error('Business creation failed:', error)
      window.alert(`Xato: ${error?.message || JSON.stringify(error)}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return <main className="create-business-screen" role="status">Ma’lumotlar yuklanmoqda…</main>
  }

  if (!user?.id) {
    return (
      <main className="create-business-screen">
        <section className="create-business-card">
          <p className="create-business-eyebrow">BOOKNOW BIZNES</p>
          <h1>Biznes yaratish</h1>
          <p>Davom etish uchun akkauntingizga kiring.</p>
          <button
            className="create-business-submit"
            type="button"
            onClick={() => navigateTo('/login?next=%2Fbusiness-create')}
          >
            Kirish
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="create-business-screen">
      <section className="create-business-card">
        <p className="create-business-eyebrow">BOOKNOW BIZNES</p>
        <h1>Biznes yaratish</h1>
        <p className="create-business-intro">Biznesingiz haqida ma’lumotlarni kiriting.</p>
        <form className="create-business-form" onSubmit={submit}>
          <label>
            <span>Biznes nomi</span>
            <input name="name" value={form.name} onChange={updateField} required maxLength={100} />
          </label>
          <label>
            <span>Kategoriya</span>
            <select name="category" value={form.category} onChange={updateField} required>
              <option value="" disabled>Kategoriyani tanlang</option>
              {categories.map((category) => (
                <option key={category.value} value={category.value}>{category.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Shahar / Tuman</span>
            <input name="city" value={form.city} onChange={updateField} required maxLength={100} />
          </label>
          <label>
            <span>Manzil</span>
            <input name="address" value={form.address} onChange={updateField} required maxLength={250} />
          </label>
          <label>
            <span>Telefon raqami</span>
            <input
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={updateField}
              required
              maxLength={22}
            />
          </label>
          <label>
            <span>Soatlik narx (UZS)</span>
            <input
              name="pricePerHour"
              type="number"
              min="0"
              step="1"
              value={form.pricePerHour}
              onChange={updateField}
              required
            />
          </label>
          <label>
            <span>To‘lov uchun karta raqami (ixtiyoriy)</span>
            <input
              name="cardNumber"
              type="text"
              inputMode="numeric"
              autoComplete="cc-number"
              value={form.cardNumber}
              onChange={updateField}
              maxLength={23}
            />
          </label>
          <label>
            <span>Tavsif</span>
            <textarea
              name="description"
              rows="4"
              value={form.description}
              onChange={updateField}
              maxLength={1000}
            />
          </label>
          <button className="create-business-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saqlanmoqda…' : 'Biznesni yaratish'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default CreateBusiness
