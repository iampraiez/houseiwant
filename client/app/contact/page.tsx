'use client'

import { useState } from 'react'
import { motion } from 'motion/react'
import { EditorialPage } from '@/components/landing/editorial-page'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Spinner } from '@/components/ui/spinner'
import { ApiError, apiFetch } from '@/lib/api/client'
import { haptic } from '@/lib/haptics'

export default function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [topic, setTopic] = useState('General inquiry')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!name.trim() || !email.trim() || !message.trim()) {
      haptic.error()
      return
    }
    haptic.step()
    setSubmitting(true)
    try {
      await apiFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          topic,
          message: message.trim(),
        }),
      })
      setSubmitting(false)
      setSent(true)
      haptic.success()
    } catch (err) {
      setSubmitting(false)
      haptic.error()
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to send your message right now. Please try again.',
      )
    }
  }

  return (
    <EditorialPage
      eyebrow="Contact"
      title="Talk to our team"
      description="Questions about listings, partnerships, press, or account support? We typically reply within one business day."
    >
      {sent ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-[#62B2FE]/35 bg-[#EAF4FF]/60 px-6 py-8 text-center"
        >
          <p className="text-base font-medium text-foreground">Message received</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Thanks, {name}. We’ve logged your note and will reply to {email} shortly.
          </p>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-foreground/80">Your name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Maya Lin"
                className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-[#62B2FE] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-foreground/80">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-[#62B2FE] focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-foreground/80">Topic</span>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-[#62B2FE] focus:outline-none"
            >
              <option>General inquiry</option>
              <option>Listing & moderation support</option>
              <option>Account & billing</option>
              <option>Press & partnerships</option>
              <option>Accessibility or fair housing report</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-foreground/80">Message</span>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us how we can help..."
              className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-[#62B2FE] focus:outline-none"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="pt-1">
            <LiquidMetalButton type="submit" variant="accent" disabled={submitting}>
              {submitting ? <Spinner label="Sending message" /> : 'Send message'}
            </LiquidMetalButton>
          </div>
        </form>
      )}
    </EditorialPage>
  )
}
