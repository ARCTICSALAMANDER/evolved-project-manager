import { ArrowRight, FolderKanban, Plus } from 'lucide-react'
import './ProjectsPage.css'

export type ProjectSummary = {
  id: number
  name: string
  short: string
  color: string
  progress: number
  description?: string
  repositoryUrl?: string | null
  isPublic: boolean
  taskCount: number
  memberCount: number
}

type Props = {
  projects: ProjectSummary[]
  onCreateProject: () => void
  onOpenWorkflow: (name: string) => void
}

function ProjectsPage({ projects, onCreateProject, onOpenWorkflow }: Props) {
  return (
    <section className="projects-page">
      <header className="projects-page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR WORKSPACE</div>
          <h1>Projects</h1>
          <p>Choose a project to open its workflow board, or start a new one.</p>
        </div>
        <button className="primary-button" onClick={onCreateProject}><Plus size={17} /> New project</button>
      </header>

      {projects.length ? (
        <div className="projects-page-grid">
          {projects.map((project) => (
            <article className="projects-page-card" key={project.name}>
              <div className="projects-page-card-top">
                <span className={`project-avatar ${project.color}`}>{project.short}</span>
                <span className="projects-page-type"><FolderKanban size={13} /> Project</span>
              </div>
              <h2>{project.name}</h2>
              <p>{project.description || 'Plan work, organize tasks, and collaborate with your team.'}</p>
              <span className="projects-page-meta">{project.taskCount} {project.taskCount === 1 ? 'task' : 'tasks'} · {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}</span>
              <div className="projects-page-progress">
                <div><span>Progress</span><strong>{project.progress}%</strong></div>
                <div className="progress-track"><span className={project.color} style={{ width: `${project.progress}%` }} /></div>
              </div>
              <button className="project-open-workflow" onClick={() => onOpenWorkflow(project.name)}>
                Open workflow <ArrowRight size={15} />
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="projects-page-empty">
          <span><FolderKanban size={21} /></span>
          <h2>No projects yet</h2>
          <p>Create a project to open its team workflow board.</p>
          <button className="primary-button" onClick={onCreateProject}><Plus size={16} /> New project</button>
        </div>
      )}
    </section>
  )
}

export default ProjectsPage
