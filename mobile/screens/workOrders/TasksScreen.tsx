import { getTasks } from '../../slices/task';
import { useTranslation } from 'react-i18next';
import { useContext, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from '../../store';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import { ScrollView, StyleSheet, View } from 'react-native';
import SingleTask from '../../components/SingleTask';
import { RootStackScreenProps } from '../../types';
import { addFiles } from '../../slices/file';
import * as ImagePicker from 'expo-image-picker';
import mime from 'mime';
import { formatImages } from '../../utils/overall';
import { showMutationResult } from '../../utils/offlineFeedback';
import ImageView from 'react-native-image-viewing';
import { SheetManager } from 'react-native-actions-sheet';
import { openLibraryWithPermission } from '../../utils/mediaPermissions';
import InAppCamera from '../../components/InAppCamera';
import { ProgressBar, Text } from 'react-native-paper';
import { useAppTheme } from '../../custom-theme';
import useWorkOrderTaskActions from '../../hooks/useWorkOrderTaskActions';
import {
  getTaskCompletionStats,
  sortTasksForCompletion
} from '../../utils/taskCompletion';
import { spacing } from '../../theme/tokens';

export default function TasksScreen({
  navigation,
  route
}: RootStackScreenProps<'Tasks'>) {
  const { t }: { t: any } = useTranslation();
  const theme = useAppTheme();
  const { workOrderId, tasksProps } = route.params;
  const [isImageViewerOpen, setIsImageViewerOpen] = useState<boolean>(false);
  const [currentImage, setCurrentImage] = useState<string>();
  const [currentImages, setCurrentImages] = useState<string[]>([]);
  const initialNotes = new Map<number, boolean>();
  tasksProps.forEach((task) => {
    if (task.notes) initialNotes.set(task.id, true);
  });
  const [notes, setNotes] = useState<Map<number, boolean>>(initialNotes);
  const [cameraTaskId, setCameraTaskId] = useState<number | null>(null);
  const dispatch = useDispatch();
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const tasksFromStore = useSelector(
    (state) => state.tasks.tasksByWorkOrder[workOrderId]
  );
  const tasks = tasksFromStore ?? tasksProps;
  const sortedTasks = useMemo(() => sortTasksForCompletion(tasks), [tasks]);
  const stats = useMemo(() => getTaskCompletionStats(tasks), [tasks]);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const displayTasks = useMemo(
    () =>
      sortedTasks.map((task) => ({
        ...task,
        notes: noteDrafts[task.id] ?? task.notes
      })),
    [noteDrafts, sortedTasks]
  );
  const { handleTaskChange, handleSaveNotes } = useWorkOrderTaskActions(
    workOrderId,
    tasks
  );

  useEffect(() => {
    dispatch(getTasks(workOrderId));
  }, [dispatch, workOrderId]);

  function handleNoteChange(value: string, id: number) {
    setNoteDrafts((current) => ({ ...current, [id]: value }));
  }

  function toggleNotes(id: number) {
    const newNotes = new Map(notes);
    newNotes.set(id, !newNotes.get(id));
    setNotes(newNotes);
  }

  function handleSaveNotesAndClose(value: string, id: number) {
    return handleSaveNotes(value, id).then(() => toggleNotes(id));
  }

  const onImageUploadSuccess = () => {
    showSnackBar(t('images_add_task_success'), 'success');
  };
  const onImageUploadFailure = (err: unknown) =>
    showMutationResult(err, showSnackBar, t, 'images_add_task_failure');

  const handleZoomImage = (images: string[], image: string) => {
    setCurrentImage(image);
    setCurrentImages(images);
    setIsImageViewerOpen(true);
  };

  const uploadImage = async (taskId: number) => {
    const result = await openLibraryWithPermission('TasksScreen', {
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 1
    });
    if (!result || result.canceled) return;
    await onImagePicked(result, taskId);
  };

  const takePhoto = (taskId: number) => setCameraTaskId(taskId);

  const handleInAppCapture = async (uri: string) => {
    if (cameraTaskId === null) return;
    const taskId = cameraTaskId;
    setCameraTaskId(null);
    const fileName = uri.split('/').pop() || 'photo.jpg';
    const files = [
      { uri, name: fileName, type: mime.getType(fileName) || 'image/jpeg' }
    ];
    return dispatch(addFiles(files, 'IMAGE', taskId))
      .then(onImageUploadSuccess)
      .then(() => dispatch(getTasks(workOrderId)))
      .catch(onImageUploadFailure);
  };

  const onImagePicked = async (
    result: ImagePicker.ImagePickerResult,
    taskId: number
  ) => {
    if (result.canceled) return;
    return dispatch(addFiles(formatImages(result), 'IMAGE', taskId))
      .then(onImageUploadSuccess)
      .then(() => dispatch(getTasks(workOrderId)))
      .catch(onImageUploadFailure);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <InAppCamera
        visible={cameraTaskId !== null}
        onCapture={handleInAppCapture}
        onClose={() => setCameraTaskId(null)}
      />
      <View style={[styles.header, { backgroundColor: theme.colors.surface }]}>
        <Text variant="titleMedium" style={styles.headerTitle}>
          {t('wo_tasks_progress', {
            completed: stats.completed,
            total: stats.total
          })}
        </Text>
        <ProgressBar progress={stats.progress} style={styles.progressBar} />
        {stats.remaining > 0 ? (
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {t('wo_tasks_tap_to_complete')}
          </Text>
        ) : (
          <Text variant="bodySmall" style={{ color: theme.colors.primary }}>
            {t('wo_tasks_all_done')}
          </Text>
        )}
      </View>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {displayTasks.map((task) => (
          <SingleTask
            key={task.id}
            task={task}
            handleChange={handleTaskChange}
            handleNoteChange={handleNoteChange}
            handleSaveNotes={handleSaveNotesAndClose}
            toggleNotes={toggleNotes}
            handleSelectImages={(taskId) => {
              SheetManager.show('upload-file-sheet', {
                payload: {
                  onPickImage: () => uploadImage(taskId),
                  onTakePhoto: () => takePhoto(taskId)
                }
              });
            }}
            handleZoomImage={handleZoomImage}
            notes={notes}
          />
        ))}
      </ScrollView>
      <ImageView
        images={currentImages.map((uri) => ({ uri }))}
        imageIndex={currentImages.findIndex((img) => img === currentImage)}
        visible={isImageViewerOpen}
        onRequestClose={() => setIsImageViewerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm
  },
  headerTitle: {
    fontWeight: '700'
  },
  progressBar: {
    height: 8,
    borderRadius: 4
  },
  container: {
    flex: 1
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl
  }
});
