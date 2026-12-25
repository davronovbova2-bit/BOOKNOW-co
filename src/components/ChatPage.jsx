import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'
import { useAuth } from '../context/AuthContext.js'
import { requireSupabaseAuthUser, supabase } from '../lib/supabase.js'
import { getUzbekPhoneTelHref } from '../utils/uzbek-mobile-phone.js'

const maximumMediaBytes = 10 * 1024 * 1024

function getDisplayName(profile, fallback = 'Foydalanuvchi') {
  return profile?.full_name?.trim()
    || `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim()
    || fallback
}

function getInitials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

function ProfileAvatar({ profile, name, className = '' }) {
  return profile?.avatar_url ? (
    <ImageWithFallback className={`chat-avatar ${className}`} src={profile.avatar_url} alt="" />
  ) : (
    <span className={`chat-avatar chat-avatar-initials ${className}`}>{getInitials(name) || <Icon name="profile" size={18} />}</span>
  )
}

function formatMessageTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('uz-UZ', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

function ConversationList({ activeUserId, onOpenConversation }) {
  const { user } = useAuth()
  const userId = user?.id
  const [conversations, setConversations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadConversations = useCallback(async () => {
    if (!userId || !supabase) return
    const { data, error: messagesError } = await supabase
      .from('messages')
      .select('id, sender_id, receiver_id, message_type, content, created_at, is_read')
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(500)

    if (messagesError) {
      setError(messagesError.message)
      setLoading(false)
      return
    }

    const latestByUser = new Map()
    for (const message of data || []) {
      const partnerId = message.sender_id === userId ? message.receiver_id : message.sender_id
      const conversation = latestByUser.get(partnerId) || {
        partnerId,
        latest: message,
        unread: 0,
      }
      if (message.receiver_id === userId && !message.is_read) conversation.unread += 1
      latestByUser.set(partnerId, conversation)
    }
    const rows = [...latestByUser.values()]
    if (!rows.length) {
      setConversations([])
      setError('')
      setLoading(false)
      return
    }

    const { data: profiles, error: profilesError } = await supabase
      .from('public_profiles')
      .select('id, first_name, last_name, full_name, phone, avatar_url')
      .in('id', rows.map((row) => row.partnerId))

    if (profilesError) {
      setError(profilesError.message)
      setLoading(false)
      return
    }
    const profilesById = new Map((profiles || []).map((profile) => [profile.id, profile]))
    setConversations(rows.map((row) => ({ ...row, profile: profilesById.get(row.partnerId) || null })))
    setError('')
    setLoading(false)
  }, [userId])

  useEffect(() => {
    if (!supabase || !userId) return undefined
    const request = window.setTimeout(() => loadConversations(), 0)

    const channel = supabase
      .channel(`chat-list-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, loadConversations)
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') setError('Chat yangilanishiga ulanib bo‘lmadi.')
      })

    return () => {
      window.clearTimeout(request)
      supabase.removeChannel(channel)
    }
  }, [loadConversations, userId])

  const displayedError = error || (!supabase ? 'Supabase sozlanmagan.' : '')

  return (
    <aside className="chat-sidebar">
      <div className="chat-sidebar-heading">
        <div>
          <span className="chat-eyebrow">BOOKNOW DIRECT</span>
          <h1>Xabarlar</h1>
        </div>
      </div>
      {displayedError && <p className="chat-error" role="alert">{displayedError}</p>}
      {!supabase ? null : loading ? (
        <p className="chat-empty">Suhbatlar yuklanmoqda…</p>
      ) : conversations.length ? (
        <div className="chat-conversation-list">
          {conversations.map((conversation) => {
            const name = getDisplayName(conversation.profile)
            const message = conversation.latest
            const preview = message.message_type === 'image'
              ? '📷 Rasm'
              : message.message_type === 'voice'
                ? '🎙 Ovozli xabar'
                : message.content
            return (
              <button
                type="button"
                key={conversation.partnerId}
                className={`chat-conversation${activeUserId === conversation.partnerId ? ' active' : ''}`}
                onClick={() => onOpenConversation(conversation.partnerId)}
              >
                <ProfileAvatar profile={conversation.profile} name={name} />
                <span className="chat-conversation-copy">
                  <span className="chat-conversation-topline">
                    <strong>{name}</strong>
                    <time>{formatMessageTime(message.created_at)}</time>
                  </span>
                  <span className="chat-conversation-bottomline">
                    <span>{preview || 'Media xabar'}</span>
                    {conversation.unread > 0 && <span className="chat-unread-badge">{conversation.unread}</span>}
                  </span>
                  {conversation.profile?.phone && <small>{conversation.profile.phone}</small>}
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="chat-empty-state">
          <Icon name="messages" size={25} />
          <strong>Hozircha suhbatlar yo‘q</strong>
          <span>Biznes egasi yoki mijoz profilidagi Chat tugmasi orqali suhbat boshlang.</span>
        </div>
      )}
    </aside>
  )
}

function AudioMessage({ src, duration }) {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [totalDuration, setTotalDuration] = useState(duration || 0)
  const [audioError, setAudioError] = useState('')

  async function togglePlayback() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
      setPlaying(false)
      return
    }
    try {
      await audio.play()
      setPlaying(true)
      setAudioError('')
    } catch (error) {
      setAudioError(error.message || 'Ovozli xabarni ijro qilib bo‘lmadi.')
    }
  }

  const shownTime = playing || currentTime > 0 ? currentTime : totalDuration

  return (
    <div className="chat-audio-player">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) setTotalDuration(event.currentTarget.duration)
        }}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false)
          setCurrentTime(0)
        }}
        onError={() => setAudioError('Ovozli faylni yuklab bo‘lmadi.')}
      />
      <button type="button" className="chat-audio-toggle" onClick={togglePlayback} aria-label={playing ? 'To‘xtatish' : 'Ijro etish'}>
        <Icon name={playing ? 'pause' : 'play'} size={15} />
      </button>
      <span className="chat-audio-wave" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>
      <span className="chat-audio-duration">{Math.floor(shownTime / 60)}:{String(Math.floor(shownTime % 60)).padStart(2, '0')}</span>
      {audioError && <span className="chat-audio-error">{audioError}</span>}
    </div>
  )
}

function ChatThread({ partnerId, venueId, initialPartner, onBackToChats }) {
  const { user } = useAuth()
  const userId = user?.id
  const [partner, setPartner] = useState(initialPartner || null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [error, setError] = useState('')
  const [mediaInputKey, setMediaInputKey] = useState(0)
  const messagesEndRef = useRef(null)
  const mediaInputRef = useRef(null)
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const recordingStartRef = useRef(0)

  const loadThread = useCallback(async () => {
    if (!userId || !partnerId) return
    if (!supabase) return
    const [threadResult, profileResult] = await Promise.all([
      supabase
        .from('messages')
        .select('id, sender_id, receiver_id, message_type, content, media_url, audio_duration, is_read, created_at')
        .or(`and(sender_id.eq.${userId},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${userId})`)
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('public_profiles')
        .select('id, first_name, last_name, full_name, phone, avatar_url')
        .eq('id', partnerId)
        .maybeSingle(),
    ])

    if (threadResult.error) setError(threadResult.error.message)
    else {
      setMessages((threadResult.data || []).reverse())
      setError('')
    }
    if (profileResult.error) setError(profileResult.error.message)
    else if (profileResult.data) {
      setPartner((current) => ({ ...current, ...profileResult.data }))
    }
    setLoading(false)

    if (!threadResult.error) {
      const unreadIds = (threadResult.data || [])
        .filter((message) => message.receiver_id === userId && !message.is_read)
        .map((message) => message.id)
      if (unreadIds.length) {
        const { error: readError } = await supabase
          .from('messages')
          .update({ is_read: true })
          .in('id', unreadIds)
        if (readError) setError(readError.message)
      }
    }
  }, [partnerId, userId])

  useEffect(() => {
    if (!supabase || !partnerId || !userId) return undefined
    const request = window.setTimeout(() => loadThread(), 0)

    const channel = supabase
      .channel(`chat-thread-${[userId, partnerId].sort().join('-')}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, loadThread)
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') setError('Xabarlar real vaqt rejimida yangilanmadi.')
      })

    return () => {
      window.clearTimeout(request)
      supabase.removeChannel(channel)
    }
  }, [loadThread, partnerId, userId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  useEffect(() => {
    if (!recording) return undefined
    const timer = window.setInterval(() => {
      setRecordingSeconds(Math.floor((Date.now() - recordingStartRef.current) / 1000))
    }, 250)
    return () => window.clearInterval(timer)
  }, [recording])

  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  async function sendText(event) {
    event?.preventDefault()
    const content = draft.trim()
    if (!content || sending || !user?.id || !partnerId || !supabase) return
    setSending(true)
    setError('')
    try {
      const authUser = await requireSupabaseAuthUser(user.id)
      const { error: sendError } = await supabase.from('messages').insert({
        sender_id: authUser.id,
        receiver_id: partnerId,
        venue_id: venueId || null,
        message_type: 'text',
        content,
      })
      if (sendError) throw sendError
      setDraft('')
      await loadThread()
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Xabar yuborilmadi. Qayta urinib koʻring.')
    } finally {
      setSending(false)
    }
  }

  async function uploadMedia(file, type, duration = null) {
    if (!user?.id || !partnerId || !supabase) {
      setError('Supabase sozlanmagan.')
      return
    }
    if (file.size > maximumMediaBytes) {
      setError('Fayl hajmi 10 MB dan oshmasligi kerak.')
      return
    }
    setSending(true)
    setError('')
    let path = ''
    let uploaded = false
    try {
      const authUser = await requireSupabaseAuthUser(user.id)
      const extension = file.name.split('.').pop()?.toLowerCase()
        || (type === 'image' ? 'jpg' : 'webm')
      const fileId = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
      path = `${authUser.id}/${partnerId}/${fileId}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('chat-media')
        .upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type })
      if (uploadError) throw uploadError
      uploaded = true

      const { data: publicUrlData } = supabase.storage.from('chat-media').getPublicUrl(path)
      const { error: messageError } = await supabase.from('messages').insert({
        sender_id: authUser.id,
        receiver_id: partnerId,
        venue_id: venueId || null,
        message_type: type,
        content: '',
        media_url: publicUrlData.publicUrl,
        audio_duration: duration,
      })
      if (messageError) throw messageError
      await loadThread()
    } catch (messageError) {
      if (uploaded) {
        let cleanupError
        try {
          const { error } = await supabase.storage.from('chat-media').remove([path])
          cleanupError = error
        } catch (error) {
          cleanupError = error
        }
        const errorMessage = messageError instanceof Error ? messageError.message : 'Media xabar yuborilmadi.'
        setError(cleanupError
          ? `${errorMessage} Media faylni tozalashda ham xato: ${cleanupError.message}`
          : errorMessage)
      } else {
        setError(messageError instanceof Error ? messageError.message : 'Media xabar yuborilmadi.')
      }
    } finally {
      setSending(false)
    }
  }

  async function chooseMedia(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Faqat rasm faylini yuborish mumkin.')
    } else {
      await uploadMedia(file, 'image')
    }
    setMediaInputKey((key) => key + 1)
  }

  async function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop()
      setRecording(false)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Bu brauzer ovoz yozishni qo‘llab-quvvatlamaydi.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus']
        .find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []
      recordingStartRef.current = Date.now()
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data)
      }
      recorder.onstop = async () => {
        const type = (recorder.mimeType || 'audio/webm').split(';')[0]
        const blob = new Blob(chunksRef.current, { type })
        const extension = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'mp4' : 'webm'
        const file = new File([blob], `voice-${Date.now()}.${extension}`, { type })
        const duration = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000))
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        if (file.size) await uploadMedia(file, 'voice', duration)
      }
      recorderRef.current = recorder
      recorder.start()
      setRecordingSeconds(0)
      setRecording(true)
      setError('')
    } catch (recordError) {
      setError(recordError.message || 'Mikrofonga ruxsat berilmadi.')
    }
  }

  const name = getDisplayName(partner)
  const partnerPhoneHref = getUzbekPhoneTelHref(partner?.phone)
  const displayedError = error || (!supabase ? 'Supabase sozlanmagan.' : '')

  return (
    <section className="chat-thread">
      <header className="chat-thread-header">
        <button type="button" className="chat-back-button" onClick={onBackToChats} aria-label="Suhbatlar ro‘yxatiga qaytish">
          <Icon name="arrowLeft" size={19} />
        </button>
        <ProfileAvatar profile={partner} name={name} />
        <div className="chat-thread-partner">
          <strong>{name}</strong>
          {partner?.role === 'super_admin' && (
            <span className="chat-support-badge">BookNow Qo'llab-quvvatlash</span>
          )}
          {partnerPhoneHref
            ? <a href={partnerPhoneHref} className="chat-partner-phone">{partner.phone}</a>
            : <span>Telefon raqami mavjud emas</span>}
        </div>
        {partnerPhoneHref ? (
          <a className="chat-call-button" href={partnerPhoneHref} aria-label="Qo‘ng‘iroq qilish"><Icon name="phone" size={18} /></a>
        ) : (
          <button className="chat-call-button" type="button" disabled aria-label="Telefon raqami mavjud emas"><Icon name="phone" size={18} /></button>
        )}
      </header>

      {displayedError && <p className="chat-error chat-thread-error" role="alert">{displayedError}</p>}

      <div className="chat-message-list" aria-live="polite">
        {!supabase ? (
          <p className="chat-empty">Chat serveri sozlanmagan.</p>
        ) : loading ? (
          <p className="chat-empty">Xabarlar yuklanmoqda…</p>
        ) : messages.length ? messages.map((message) => {
          const own = message.sender_id === user?.id
          return (
            <article key={message.id} className={`chat-message-row${own ? ' own' : ''}`}>
              <div className={`chat-message-bubble${own ? ' own' : ''}`}>
                {message.message_type === 'image' ? (
                  <a className="chat-image-link" href={message.media_url} target="_blank" rel="noreferrer">
                    <img src={message.media_url} alt="Chat orqali yuborilgan rasm" loading="lazy" />
                  </a>
                ) : message.message_type === 'voice' ? (
                  <AudioMessage src={message.media_url} duration={message.audio_duration} />
                ) : (
                  <p>{message.content}</p>
                )}
                <time>{formatMessageTime(message.created_at)}</time>
              </div>
            </article>
          )
        }) : (
          <div className="chat-thread-empty">
            <ProfileAvatar profile={partner} name={name} />
            <strong>{name} bilan suhbat</strong>
            <span>Salom deb yozib, suhbatni boshlang.</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form className="chat-composer" onSubmit={sendText}>
        <input
          key={mediaInputKey}
          ref={mediaInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="chat-hidden-file"
          onChange={chooseMedia}
          aria-label="Rasm tanlash"
        />
        <button type="button" className="chat-tool-button" onClick={() => mediaInputRef.current?.click()} disabled={sending} aria-label="Rasm yuborish">
          <Icon name="paperclip" size={19} />
        </button>
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Xabar yozing…"
          aria-label="Xabar matni"
          disabled={sending}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              sendText()
            }
          }}
        />
        {recording && <span className="chat-recording-timer">{Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}</span>}
        <button
          type="button"
          className={`chat-tool-button${recording ? ' recording' : ''}`}
          onClick={toggleRecording}
          disabled={sending}
          aria-label={recording ? 'Ovoz yozishni to‘xtatib yuborish' : 'Ovozli xabar yozish'}
          title={recording ? 'Yozishni to‘xtatish va yuborish' : 'Ovozli xabar yozish'}
        >
          <Icon name={recording ? 'stop' : 'microphone'} size={18} />
        </button>
        <button type="submit" className="chat-send-button" disabled={sending || !draft.trim()} aria-label="Xabar yuborish">
          <Icon name={sending ? 'clock' : 'arrowRight'} size={18} />
        </button>
      </form>
    </section>
  )
}

function ChatPage({ userId, venueId, partner, onOpenConversation, onBackToChats }) {
  return (
    <div className={`chat-page chat-layout${userId ? ' has-thread' : ''}`}>
      <ConversationList activeUserId={userId} onOpenConversation={onOpenConversation} />
      {userId ? (
        <ChatThread
          key={userId}
          partnerId={userId}
          venueId={venueId}
          initialPartner={partner}
          onBackToChats={onBackToChats}
        />
      ) : (
        <section className="chat-welcome">
          <span className="chat-welcome-mark"><Icon name="messages" size={28} /></span>
          <h2>Yaqinroq muloqot qiling</h2>
          <p>Suhbatni tanlang yoki profil sahifasidan yangi chat boshlang.</p>
        </section>
      )}
    </div>
  )
}

export default ChatPage
