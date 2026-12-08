import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';
import { RootStackScreenProps } from '../../types';
import { useTranslation } from 'react-i18next';
import * as React from 'react';
import { useEffect, useState } from 'react';
import {
  Avatar,
  Button,
  Divider,
  Searchbar,
  Text,
  useTheme
} from 'react-native-paper';
import { getTaskFromTaskBase } from '../../utils/formatters';
import { getChecklists } from '../../slices/checklist';
import { useDispatch, useSelector } from '../../store';
import { Checklist } from '../../models/checklists';
import { spacing } from '../../theme/tokens';
import { matchesSearch } from '../../utils/search';

export default function SelectChecklistsModal({
  navigation,
  route
}: RootStackScreenProps<'SelectChecklists'>) {
  const { onChange, selected } = route.params;
  const theme = useTheme();
  const { loadingGet, checklists } = useSelector((state) => state.checklists);
  const { t }: { t: any } = useTranslation();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [preview, setPreview] = useState<Checklist | null>(null);
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(getChecklists());
  }, [dispatch]);

  useEffect(() => {
    navigation.setOptions({
      title: preview ? t('wo_checklist_preview') : t('checklist'),
      headerLeft: preview
        ? () => (
            <Button onPress={() => setPreview(null)}>{t('go_back')}</Button>
          )
        : undefined
    });
  }, [navigation, preview, t]);

  const filteredChecklists = checklists.filter((mini) =>
    matchesSearch(mini.name, searchQuery)
  );

  const applyChecklist = () => {
    if (!preview) return;
    const newTasks = preview.taskBases.map((taskBase) =>
      getTaskFromTaskBase(taskBase)
    );
    onChange([...selected, ...newTasks]);
    navigation.pop(2);
  };

  if (preview) {
    const taskCount = preview.taskBases?.length ?? 0;
    return (
      <View
        style={[styles.container, { backgroundColor: theme.colors.background }]}
      >
        <View style={styles.previewHeader}>
          <Text variant="titleLarge">{preview.name}</Text>
          <Text variant="bodyMedium" style={{ opacity: 0.7 }}>
            {t('wo_checklist_task_count', { count: taskCount })}
          </Text>
        </View>
        <ScrollView style={styles.previewList}>
          {taskCount === 0 ? (
            <Text style={styles.emptyText}>{t('wo_checklist_empty')}</Text>
          ) : (
            preview.taskBases.map((taskBase, index) => (
              <View key={taskBase.id ?? `task-${index}`} style={styles.previewRow}>
                <Text variant="bodySmall" style={styles.previewIndex}>
                  {index + 1}.
                </Text>
                <Text variant="bodyLarge" style={styles.previewLabel}>
                  {taskBase.label}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
        <View style={styles.previewActions}>
          <Button mode="outlined" onPress={() => setPreview(null)} style={styles.actionButton}>
            {t('cancel')}
          </Button>
          <Button
            mode="contained"
            onPress={applyChecklist}
            disabled={taskCount === 0}
            style={styles.actionButton}
          >
            {t('wo_add_tasks_count', { count: taskCount })}
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <Searchbar
        placeholder={t('search')}
        onChangeText={setSearchQuery}
        value={searchQuery}
        style={{ backgroundColor: theme.colors.background }}
      />
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={loadingGet}
            onRefresh={() => dispatch(getChecklists())}
          />
        }
      >
        {filteredChecklists.map((checklist) => (
          <TouchableOpacity
            key={checklist.id}
            onPress={() => setPreview(checklist)}
          >
            <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <View style={styles.cardRow}>
                <Avatar.Icon
                  size={44}
                  icon="format-list-checks"
                  style={{ backgroundColor: theme.colors.primaryContainer }}
                />
                <View style={{ flex: 1 }}>
                  <Text variant="titleMedium" style={styles.cardTitle}>
                    {checklist.name}
                  </Text>
                  <Text variant="bodySmall" style={{ opacity: 0.6 }}>
                    {t('wo_checklist_task_count', {
                      count: checklist.taskBases?.length ?? 0
                    })}
                  </Text>
                </View>
              </View>
            </View>
            <Divider />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  card: {
    padding: spacing.md
  },
  cardRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center'
  },
  cardTitle: {
    fontWeight: '600'
  },
  previewHeader: {
    padding: spacing.lg,
    gap: spacing.xs
  },
  previewList: {
    flex: 1,
    paddingHorizontal: spacing.lg
  },
  previewRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.sm
  },
  previewIndex: {
    width: 24,
    opacity: 0.6
  },
  previewLabel: {
    flex: 1
  },
  previewActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.12)'
  },
  actionButton: {
    flex: 1
  },
  emptyText: {
    padding: spacing.lg,
    opacity: 0.7
  }
});
