'use client'

import { useState } from 'react'
import Link from 'next/link'
import { UpgradeButton } from '@/app/components/UpgradeButton'
import { DeleteProjectButton } from '@/app/components/DeleteProjectButton'

const PAGE_SIZE = 6

export function ProjectsListClient({ allProjects }: { allProjects: any[] }) {
  const [page, setPage] = useState(0)
  const totalPages = Math.ceil(allProjects.length / PAGE_SIZE)
  const visibleProjects = allProjects.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleProjects.map((project) => (
          <div key={project.id} className="bg-white border rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col">
            <div className="p-6 flex-1">
              <div className="flex justify-between items-start mb-4">
                <Link href={`/projects/${project.id}/overview`}>
                  <h2 className="text-xl font-bold text-gray-900 truncate hover:text-blue-600 transition-colors">{project.name}</h2>
                </Link>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  project.planTier === 'free' ? 'bg-gray-100 text-gray-800' : 
                  project.planTier === 'growth' ? 'bg-blue-100 text-blue-800' : 
                  'bg-purple-100 text-purple-800'
                }`}>
                  {project.planTier.toUpperCase()}
                </span>
              </div>
              
              <p className="text-sm text-gray-500 mb-2 font-mono truncate">
                ID: {project.id}
              </p>
              <p className="text-sm text-gray-500">
                Created: {new Date(project.createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="bg-gray-50 px-6 py-3 border-t rounded-b-lg flex flex-wrap gap-3 justify-between items-center">
              <div className="flex flex-wrap gap-3">
                <Link href={`/projects/${project.id}/overview`} className="text-sm font-medium text-gray-800 hover:text-gray-900">Overview</Link>
                <Link href={`/projects/${project.id}/semantic-layer`} className="text-sm font-medium text-blue-600 hover:text-blue-800">Edit Layer</Link>
                <Link href={`/projects/${project.id}/audit`} className="text-sm font-medium text-gray-600 hover:text-gray-800">Audit Log</Link>
                <Link href={`/projects/${project.id}/dashboard`} className="text-sm font-medium text-green-600 hover:text-green-800">View Dashboard →</Link>
              </div>
              
              <div className="flex gap-2">
                {project.planTier === "free" && <UpgradeButton projectId={project.id} />}
                <DeleteProjectButton projectId={project.id} projectName={project.name} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* P5 FIX: Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-8 pt-4 border-t border-gray-200">
          <span className="text-sm text-gray-600">
            Page {page + 1} of {totalPages} ({allProjects.length} total)
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}