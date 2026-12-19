import { ProfileContext } from './ProfileContext.js'
import { useAuth } from './AuthContext.js'

const guestProfile = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  avatar: '',
}

export function ProfileProvider({ children }) {
  const { user, isAuthenticated, loadError, updateUser } = useAuth()
  const profile = user
    ? {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        avatar: user.avatar,
      }
    : guestProfile

  async function updateProfile(nextProfile) {
    if (!user) throw new Error('Profilni yangilash uchun tizimga kiring.')
    return updateUser({
      ...user,
      firstName: nextProfile.firstName.trim(),
      lastName: nextProfile.lastName.trim(),
      fullName: `${nextProfile.firstName.trim()} ${nextProfile.lastName.trim()}`.trim(),
      email: nextProfile.email.trim(),
      phone: nextProfile.phone.trim(),
      avatar: nextProfile.avatar,
    })
  }

  return (
    <ProfileContext.Provider
      value={{
        profile,
        updateProfile,
        loadError,
        isRegistered: isAuthenticated,
        role: user?.role || null,
      }}
    >
      {children}
    </ProfileContext.Provider>
  )
}
