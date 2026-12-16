import TaskItem from './TaskItem'
import { SparkleIcon } from './Icons'

export default function TaskList({ tasks, today, onToggle, onUpdate, onSubtasks, onDelete }) {
  if (tasks.length === 0) {
    return (
      <div className="empty glass">
        <SparkleIcon />
        <p className="empty-title">Todo despejado</p>
        <p className="empty-sub">No hay tareas que mostrar aquí.</p>
      </div>
    )
  }

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} today={today} onToggle={onToggle} onUpdate={onUpdate} onSubtasks={onSubtasks} onDelete={onDelete} />
      ))}
    </ul>
  )
}
