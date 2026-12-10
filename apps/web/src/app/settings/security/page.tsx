'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { useToast } from '@/app/components/Toast'

export default function SecuritySettingsPage() {
  const [enrolling, setEnrolling] = useState(false)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [factorId, setFactorId] = useState<string | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [hasMFA, setHasMFA] = useState(false)
  const [loading, setLoading] = useState(true)
  const { showToast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    async function checkMFA() {
      const { data: factors } = await supabase.auth.mfa.listFactors()
      setHasMFA(!!factors?.totp?.length)
      setLoading(false)
    }
    checkMFA()
  }, [supabase])

  const handleEnroll = async () => {
    setEnrolling(true)
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
    })

    if (error) {
      showToast(error.message, 'error')
      setEnrolling(false)
      return
    }

    setQrCode(data.totp.qr_code)
    setSecret(data.totp.secret)
    setFactorId(data.id)
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!factorId) return

    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId,
    })

    if (challengeError) {
      showToast(challengeError.message, 'error')
      return
    }

    const { error } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: verifyCode,
    })

    if (error) {
      showToast(error.message, 'error')
    } else {
      showToast('Two-factor authentication enabled!', 'success')
      setHasMFA(true)
      setQrCode(null)
      setSecret(null)
      setFactorId(null)
      setVerifyCode('')
      setEnrolling(false)
    }
  }

  if (loading) return <div className="p-8 text-center">Loading...</div>

  return (
    <div className="max-w-3xl mx-auto p-8">
      <div className="mb-8 border-b pb-4">
        <Link href="/dashboard" className="text-sm text-blue-600 hover:underline mb-2 inline-block">
          ← Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-gray-900">Security Settings</h1>
      </div>

      <div className="bg-white border rounded-lg p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-800 mb-2">Two-Factor Authentication (2FA)</h2>
        
        {hasMFA ? (
          <div className="flex items-center gap-2 text-green-600">
            <span>✅ Two-factor authentication is enabled.</span>
          </div>
        ) : qrCode ? (
          <div className="space-y-6">
            <p className="text-sm text-gray-500">
              Scan this QR code with Google Authenticator, Authy, or any TOTP app.
            </p>
            <div className="flex justify-center p-4 bg-white border rounded-md" dangerouslySetInnerHTML={{ __html: qrCode }} />
            <p className="text-xs text-gray-400 text-center">
              Can't scan? Enter this code manually: <code className="bg-gray-100 px-1 py-0.5 rounded">{secret}</code>
            </p>
            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Enter the 6-digit code from your app</label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-center text-xl tracking-widest"
                  placeholder="000000"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700"
              >
                Verify and Enable
              </button>
            </form>
          </div>
        ) : (
          <div>
            <p className="text-sm text-gray-500 mb-4">
              Add an extra layer of security by requiring a 6-digit code from your authenticator app when logging in.
            </p>
            <button
              onClick={handleEnroll}
              disabled={enrolling}
              className="px-4 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {enrolling ? 'Setting up...' : 'Enable 2FA'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}