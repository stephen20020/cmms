import { Task, TaskOption, TaskType } from '../models/tasks';
import { View } from './Themed';
import {
  Button,
  Checkbox,
  Chip,
  IconButton,
  Text,
  TextInput,
  useTheme
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import useAuth from '../hooks/useAuth';
import debounce from 'lodash.debounce';
import { SheetManager } from 'react-native-actions-sheet';
import { PermissionEntity } from '../models/role';
import { PlanFeature } from '../models/subscriptionPlan';
import { Image, StyleSheet, TouchableOpacity } from 'react-native';
import { sanitizeDecimalInput } from '../utils/validators';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { isTaskComplete } from '../utils/taskCompletion';
import { spacing } from '../theme/tokens';

interface SingleTaskProps {
  task: Task;
  preview?: boolean;
  compact?: boolean;
  handleChange?: (value: string | number, id: number) => void;
  handleSaveNotes?: (value: string, id: number) => Promise<void>;
  handleNoteChange?: (value: string, id: number) => void;
  handleSelectImages?: (id: number) => void;
  handleZoomImage?: (images: string[], image: string) => void;
  toggleNotes?: (id: number) => void;
  notes?: Map<number, boolean>;
}

export default function SingleTask({
  task,
  handleChange,
  handleNoteChange,
  handleSaveNotes,
  preview,
  compact = false,
  toggleNotes,
  notes,
  handleSelectImages,
  handleZoomImage
}: SingleTaskProps) {
  const theme = useTheme();
  const { t }: { t: any } = useTranslation();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [savingNotes, setSavingNotes] = useState<boolean>(false);
  const { user, hasCreatePermission, hasFeature } = useAuth();
  const [inputValue, setInputValue] = useState<string>(task.value?.toString() ?? '');
  const completed = isTaskComplete(task);
  const readOnly =
    preview || !!(task.taskBase.user && task.taskBase.user.id !== user.id);

  const changeHandler = (newValue: string) => {
    if (readOnly) return;

    let formattedValue = newValue;
    if (
      task.taskBase.taskType === 'METER' ||
      task.taskBase.taskType === 'NUMBER'
    ) {
      formattedValue = sanitizeDecimalInput(newValue);
      setInputValue(formattedValue);
    } else {
      setInputValue(formattedValue);
    }
    if (formattedValue !== '') handleChange?.(formattedValue, task.id);
  };

  const debouncedChangeHandler = useMemo(
    () => debounce(changeHandler, 1000),
    [task.id, task.taskBase.taskType]
  );

  useEffect(() => {
    setInputValue(task.value?.toString() ?? '');
  }, [task.value]);

  const onValueChange = (value: string | number) => {
    if (!readOnly) handleChange?.(value, task.id);
  };

  const subtaskOptions = ['OPEN', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETE'];
  const inspectionOptions = ['PASS', 'FLAG', 'FAIL'];

  const getOptions = (type: TaskType, options: TaskOption[]) => {
    switch (type) {
      case 'SUBTASK':
        return subtaskOptions.map((status) => ({
          value: status,
          label: t(status)
        }));
      case 'INSPECTION':
        return inspectionOptions.map((option) => ({
          value: option,
          label: t(option)
        }));
      case 'MULTIPLE':
        return options.map((option) => ({
          label: option.label,
          value: option.label
        }));
      default:
        return [];
    }
  };

  const containerStyle = compact
    ? [
        styles.compactContainer,
        completed && styles.completedContainer,
        { borderColor: theme.colors.outline }
      ]
    : [styles.container, completed && styles.completedContainer];

  const labelStyle = completed
    ? [styles.label, styles.completedLabel, { color: theme.colors.onSurfaceVariant }]
    : styles.label;

  const renderSubtaskControl = () => {
    const checked = task.value === 'COMPLETE';
    return (
      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        style={styles.subtaskRow}
        onPress={() => onValueChange(checked ? 'OPEN' : 'COMPLETE')}
        disabled={readOnly}
      >
        <Checkbox status={checked ? 'checked' : 'unchecked'} disabled={readOnly} />
        <Text variant="bodyLarge" style={[labelStyle, { flex: 1 }]}>
          {task.taskBase.label || `<${t('enter_task_name')}>`}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderInspectionControl = () => (
    <View style={styles.chipRow}>
      {inspectionOptions.map((option) => (
        <Chip
          key={option}
          compact
          selected={task.value === option}
          onPress={() => onValueChange(option)}
          disabled={readOnly}
          style={styles.chip}
        >
          {t(option)}
        </Chip>
      ))}
    </View>
  );

  const renderDropdownControl = () => (
    <TouchableOpacity
      onPress={() => {
        SheetManager.show('dropdown-sheet', {
          payload: {
            value: preview
              ? getOptions(task.taskBase.taskType, task.taskBase.options)[0]?.value
              : task.value,
            items: getOptions(task.taskBase.taskType, task.taskBase.options),
            setValue: onValueChange
          }
        });
      }}
      disabled={readOnly}
    >
      <View pointerEvents="none">
        <TextInput
          editable={false}
          value={
            getOptions(task.taskBase.taskType, task.taskBase.options).find(
              (option) =>
                option.value ===
                (preview
                  ? getOptions(task.taskBase.taskType, task.taskBase.options)[0]
                      ?.value
                  : task.value)
            )?.label
          }
          mode="outlined"
          right={<TextInput.Icon icon="menu-down" />}
        />
      </View>
    </TouchableOpacity>
  );

  const renderValueControl = () => {
    switch (task.taskBase.taskType) {
      case 'SUBTASK':
        return compact ? renderSubtaskControl() : renderSubtaskControl();
      case 'INSPECTION':
        return renderInspectionControl();
      case 'MULTIPLE':
        return renderDropdownControl();
      case 'METER':
      case 'NUMBER':
        return (
          <TextInput
            defaultValue={task.value?.toString()}
            onChangeText={changeHandler}
            label={t('value')}
            value={inputValue}
            mode="outlined"
            keyboardType="decimal-pad"
            disabled={readOnly}
            dense={compact}
          />
        );
      default:
        return (
          <TextInput
            defaultValue={task.value?.toString()}
            onChangeText={debouncedChangeHandler}
            label={t('value')}
            mode="outlined"
            disabled={readOnly}
            dense={compact}
          />
        );
    }
  };

  return (
    <View style={containerStyle}>
      {task.taskBase.taskType !== 'SUBTASK' && (
        <View style={styles.headerRow}>
          <Text variant={compact ? 'bodyLarge' : 'titleMedium'} style={labelStyle}>
            {task.taskBase.label || `<${t('enter_task_name')}>`}
          </Text>
          {!compact && (
            <View style={styles.headerActions}>
              <IconButton
                iconColor={theme.colors.primary}
                icon="image"
                size={20}
                onPress={() => handleSelectImages?.(task.id)}
                disabled={
                  readOnly ||
                  !(
                    hasCreatePermission(PermissionEntity.FILES) &&
                    hasFeature(PlanFeature.FILE)
                  )
                }
              />
              <IconButton
                iconColor={theme.colors.primary}
                icon="note-outline"
                size={20}
                onPress={() => toggleNotes?.(task.id)}
                disabled={readOnly}
              />
            </View>
          )}
        </View>
      )}

      {renderValueControl()}

      {!compact && task.taskBase.asset && (
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{t('concerned_asset')}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate('AssetDetails', {
                id: task.taskBase.asset.id
              })
            }
          >
            <Text style={{ color: theme.colors.primary }}>
              {task.taskBase.asset.name}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {!compact && task.taskBase.user && (
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{t('assigned_to')}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate('UserDetails', { id: task.taskBase.user.id })
            }
          >
            <Text style={{ color: theme.colors.primary }}>
              {`${task.taskBase.user.firstName} ${task.taskBase.user.lastName}`}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {!compact && notes?.get(task.id) && (
        <View style={styles.notesBlock}>
          <TextInput
            mode="outlined"
            multiline
            value={task.notes}
            label={t('notes')}
            onChangeText={(value) => handleNoteChange?.(value, task.id)}
          />
          <Button
            style={{ marginTop: spacing.sm }}
            mode="contained"
            loading={savingNotes}
            disabled={savingNotes}
            onPress={() => {
              setSavingNotes(true);
              handleSaveNotes?.(task.notes, task.id)?.finally(() =>
                setSavingNotes(false)
              );
            }}
          >
            {t('save')}
          </Button>
        </View>
      )}

      {!compact &&
        task.images.map((image) => (
          <TouchableOpacity
            key={image.id}
            onPress={() =>
              handleZoomImage?.(
                task.images.map((img) => img.url),
                image.url
              )
            }
            style={{ marginTop: spacing.sm }}
          >
            <Image
              source={{ uri: image.url }}
              style={styles.taskImage}
            />
          </TouchableOpacity>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md
  },
  compactContainer: {
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12
  },
  completedContainer: {
    opacity: 0.72
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs
  },
  headerActions: {
    flexDirection: 'row'
  },
  label: {
    flex: 1,
    fontWeight: '600'
  },
  completedLabel: {
    textDecorationLine: 'line-through'
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs
  },
  chip: {
    marginBottom: spacing.xs
  },
  metaRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  metaLabel: {
    fontWeight: 'bold'
  },
  notesBlock: {
    marginTop: spacing.sm
  },
  taskImage: {
    borderRadius: 8,
    height: 150
  }
});
