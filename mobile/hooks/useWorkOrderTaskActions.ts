import { useCallback, useContext } from 'react';
import { useDispatch } from '../store';
import { patchTask } from '../slices/task';
import { Task } from '../models/tasks';
import { CustomSnackBarContext } from '../contexts/CustomSnackBarContext';
import { useTranslation } from 'react-i18next';
import { showMutationResult } from '../utils/offlineFeedback';

export default function useWorkOrderTaskActions(workOrderId: number, tasks: Task[]) {
  const dispatch = useDispatch();
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const { t } = useTranslation();

  const handleTaskChange = useCallback(
    (value: string | number, taskId: number) => {
      const task = tasks.find((item) => item.id === taskId);
      if (!task) return;

      return dispatch(patchTask(workOrderId, taskId, { ...task, value })).catch(
        (err) => showMutationResult(err, showSnackBar, t, 'task_update_failure')
      );
    },
    [dispatch, showSnackBar, t, tasks, workOrderId]
  );

  const handleSaveNotes = useCallback(
    (notes: string, taskId: number) => {
      const task = tasks.find((item) => item.id === taskId);
      if (!task) return Promise.resolve();

      return dispatch(patchTask(workOrderId, taskId, { ...task, notes }))
        .then(() => showSnackBar(t('notes_save_success'), 'success'))
        .catch((err) =>
          showMutationResult(err, showSnackBar, t, 'task_update_failure')
        );
    },
    [dispatch, showSnackBar, t, tasks, workOrderId]
  );

  return { handleTaskChange, handleSaveNotes };
}
