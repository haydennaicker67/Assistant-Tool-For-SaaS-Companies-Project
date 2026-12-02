import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { db } from '@vizzly-sa/api/src/lib/db'
import { projects } from '@vizzly-sa/api/src/db/schema'
import { desc, eq } from 'drizzle-orm'
import { UpgradeButton } from '@/app/components/UpgradeButton'
import { DeleteProjectButton } from '@/app/components/DeleteProjectButton'
import { ProjectsListClient } from './ProjectsListClient' // We'll create this next

export async function ProjectsList() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const allProjects = await db.select()
    .from(projects)
    .where(eq(projects.userId, user.id))
    .orderBy(desc(projects.createdAt))

  return (
    <div>
      <div className="flex justify-between items-center mb-8 border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Your Projects</h1>
          <p className="text-gray-500 mt-1">Manage your embedded analytics environments.</p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500">{user.email}</span>
          <form action="/auth/signout" method="post">
            <button className="text-sm text-red-600 hover:underline">Sign out</button>
          </form>
        </div>
      </div>

      {allProjects.length > 0 && (
        <div className="mb-6 flex justify-end">
          <Link 
            href="/projects/new"
            className="px-4 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800"
          >
            + New Project
          </Link>
        </div>
      )}
      
      {allProjects.length === 0 ? (
        <div className="text-center p-12 border-2 border-dashed rounded-lg border-gray-300 bg-gray-50">
          <h3 className="text-lg font-medium text-gray-900 mb-2">No projects yet</h3>
          <p className="text-gray-500 mb-6">Get started by connecting your first database.</p>
          <Link 
            href="/projects/new"
            className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-colors"
          >
            Create Project
          </Link>
        </div>
      ) : (
        <ProjectsListClient allProjects={allProjects} />
      )}
    </div>
  )
}