import { Task } from '../models/tasks';

const CREATED_UPDATE_THRESHOLD_MS = 5_000;

/** Whether a worker has meaningfully finished this task. */
export function isTaskComplete(task: Task): boolean {
  const { value } = task;
  if (value === null || value === undefined || value === '') {
    return false;
  }

  if (task.taskBase.taskType === 'SUBTASK') {
    return value === 'COMPLETE';
  }

  const createdAt = new Date(task.createdAt).getTime();
  const updatedAt = new Date(task.updatedAt).getTime();
  if (updatedAt - createdAt <= CREATED_UPDATE_THRESHOLD_MS) {
    return false;
  }

  return true;
}

export function getTaskCompletionStats(tasks: Task[]) {
  const completed = tasks.filter(isTaskComplete).length;
  return {
    completed,
    total: tasks.length,
    remaining: tasks.length - completed,
    progress: tasks.length ? completed / tasks.length : 1
  };
}

/** Incomplete tasks first so the next action is always at the top. */
export function sortTasksForCompletion(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const aDone = isTaskComplete(a);
    const bDone = isTaskComplete(b);
    if (aDone === bDone) return 0;
    return aDone ? 1 : -1;
  });
}
