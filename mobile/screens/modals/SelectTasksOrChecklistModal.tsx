import { ScrollView, StyleSheet } from 'react-native';
import { RootStackScreenProps } from '../../types';
import { useTranslation } from 'react-i18next';
import * as React from 'react';
import { Divider, List, Text, useTheme } from 'react-native-paper';
import { IconSource } from 'react-native-paper/lib/typescript/components/Icon';
import { spacing } from '../../theme/tokens';

export default function SelectTasksOrChecklistModal({
  navigation,
  route
}: RootStackScreenProps<'SelectTasksOrChecklist'>) {
  const { onChange, selected } = route.params;
  const theme = useTheme();
  const { t }: { t: any } = useTranslation();
  const options: {
    label: string;
    description: string;
    screen: 'SelectTasks' | 'SelectChecklists';
    icon: IconSource;
  }[] = [
    {
      label: t('task'),
      description: t('wo_add_task_description'),
      screen: 'SelectTasks',
      icon: 'checkbox-outline'
    },
    {
      label: t('checklist'),
      description: t('wo_add_checklist_description'),
      icon: 'format-list-bulleted',
      screen: 'SelectChecklists'
    }
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text variant="bodyMedium" style={styles.intro}>
        {t('wo_section_tasks_hint')}
      </Text>
      <List.Section>
        {options.map((option) => (
          <React.Fragment key={option.screen}>
            <List.Item
              title={option.label}
              description={option.description}
              descriptionNumberOfLines={2}
              left={(props) => <List.Icon {...props} icon={option.icon} />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() =>
                navigation.navigate(option.screen, {
                  onChange,
                  selected
                })
              }
            />
            <Divider />
          </React.Fragment>
        ))}
      </List.Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    paddingBottom: spacing.xl
  },
  intro: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    opacity: 0.8
  }
});
