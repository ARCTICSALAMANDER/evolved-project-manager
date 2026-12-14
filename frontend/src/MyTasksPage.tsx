import { CalendarDays, Check, ListTodo } from 'lucide-react'
import './MyTasksPage.css'

export type WorkspaceTask = {
  id: number
  title: string
  project: string
  status: 'In progress' | 'In review' | 'To do' | 'Done'
  due: string
}

function MyTasksPage({ tasks, onToggle }: { tasks: WorkspaceTask[]; onToggle: (taskId: number) => void }) {
  return (
    <section className="my-tasks-page">
      <header className="projects-page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> WORK ACROSS YOUR PROJECTS</div>
          <h1>My tasks</h1>
          <p>Tasks available across projects you can access.</p>
        </div>
      </header>
      <div className="panel my-tasks-list">
        <div className="my-tasks-list-heading"><span><ListTodo size={15} /> {tasks.length} tasks</span><span>STATUS</span><span>DUE DATE</span></div>
        {tasks.map((task) => (
          <div className="my-task-row" key={`${task.project}-${task.id}`}>
            <button className={`task-check ${task.status === 'Done' ? 'checked' : ''}`} aria-label={task.status === 'Done' ? `Reopen ${task.title}` : `Complete ${task.title}`} onClick={() => onToggle(task.id)}>{task.status === 'Done' && <Check size={12} />}</button>
            <div className="my-task-name">
              <strong className={task.status === 'Done' ? 'task-complete' : ''}>{task.title}</strong>
              <small className="my-task-project">PROJECT · {task.project}</small>
            </div>
            <span className={`status-pill ${task.status === 'Done' ? 'done' : task.status === 'In progress' ? 'progress' : task.status === 'In review' ? 'review' : 'todo'}`}><span />{task.status}</span>
            <span className="my-task-due"><CalendarDays size={12} />{task.due}</span>
          </div>
        ))}
        {!tasks.length && <div className="my-tasks-empty">No tasks are available yet. Create a project and add tasks to its workflow.</div>}
      </div>
    </section>
  )
}

export default MyTasksPage
