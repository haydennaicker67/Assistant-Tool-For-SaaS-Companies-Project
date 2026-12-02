'use client'

import { useState } from 'react'
import { fetchApi } from '@/utils/api'
import { useToast } from '@/app/components/Toast'

export function DeleteProjectButton({ projectId, projectName }: { projectId: string, projectName: string }) {
  const { showToast } = useToast()
  const [deleting, setDeleting] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    try {
      const res = await fetchApi(`/v1/projects/${projectId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete project')
      showToast(`"${projectName}" deleted`, 'success')
      setTimeout(() => window.location.reload(), 600)
    } catch (err: any) {
      showToast(err.message, 'error')
      setDeleting(false)
      setShowConfirm(false)
    }
  }

  if (showConfirm) {
    return (
      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg p-6 max-w-md w-full shadow-xl">
          <h3 className="text-lg font-bold text-gray-900 mb-2">Delete "{projectName}"?</h3>
          <p className="text-gray-600 text-sm mb-6">
            This will permanently delete the project, its audit log, and all saved charts. This cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setShowConfirm(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded hover:bg-red-700 disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <button
      onClick={() => setShowConfirm(true)}
      className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded hover:bg-red-100 transition-colors"
    >
      Delete
    </button>
  )
}