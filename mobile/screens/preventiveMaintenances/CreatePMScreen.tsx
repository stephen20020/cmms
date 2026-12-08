import { StyleSheet } from 'react-native';
import * as Yup from 'yup';
import { useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RootStackScreenProps } from '../../types';
import { View } from '../../components/Themed';
import Form, { FormSectionConfig } from '../../components/form';
import { IField } from '../../models/form';
import { CompanySettingsContext } from '../../contexts/CompanySettingsContext';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import { useDispatch } from '../../store';
import { addPreventiveMaintenance } from '../../slices/preventiveMaintenance';
import {
  formatPreventiveMaintenanceValues,
  getPreventiveMaintenanceFields
} from '../../utils/fields';
import { getImageAndFiles } from '../../utils/overall';
import { getErrorMessage } from '../../utils/api';
import useUnsavedChanges from '../../hooks/useUnsavedChanges';
import {
  buildFormSections,
  orderFields
} from '../../utils/createFormSections';
import { Text } from 'react-native-paper';
import { spacing } from '../../theme/tokens';

const PM_SECTION_FIELD_ORDER: string[][] = [
  ['name', 'startsOn', 'endsOn', 'frequency', 'dueDateDelay'],
  [
    'title',
    'description',
    'location',
    'asset',
    'priority',
    'category',
    'primaryUser',
    'team'
  ],
  ['tasks'],
  ['estimatedStartDate', 'estimatedDuration', 'image', 'files']
];

export default function CreatePMScreen({
  navigation
}: RootStackScreenProps<'AddPreventiveMaintenance'>) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [isFormDirty, setIsFormDirty] = useState(false);
  const { uploadFiles, getWOFieldsAndShapes } = useContext(
    CompanySettingsContext
  );
  const { showSnackBar } = useContext(CustomSnackBarContext);

  useUnsavedChanges(navigation, isFormDirty);

  const { fields, validationShape, sections } = useMemo((): {
    fields: IField[];
    validationShape: { [key: string]: any };
    sections: FormSectionConfig[];
  } => {
    const defaultShape: { [key: string]: any } = {
      name: Yup.string().required(t('required_pm_name')),
      title: Yup.string().required(t('required_wo_title')),
      startsOn: Yup.date().required(t('required_starts_on')),
      frequency: Yup.number()
        .min(1, t('invalid_frequency'))
        .required(t('required_frequency'))
    };
    const [configuredFields, fieldShape] = getWOFieldsAndShapes(
      getPreventiveMaintenanceFields(t),
      defaultShape
    );
    const orderedFields = orderFields(
      configuredFields,
      PM_SECTION_FIELD_ORDER
    ).filter((field) => field.type !== 'titleGroupField');
    const availableNames = new Set(orderedFields.map((field) => field.name));

    const sectionConfigs = buildFormSections(
      [
        {
          title: t('pm_section_schedule'),
          subtitle: t('pm_section_schedule_hint'),
          icon: 'calendar-sync-outline',
          fieldNames: PM_SECTION_FIELD_ORDER[0]
        },
        {
          title: t('pm_section_wo_template'),
          subtitle: t('pm_section_wo_template_hint'),
          icon: 'clipboard-text-outline',
          fieldNames: PM_SECTION_FIELD_ORDER[1]
        },
        {
          title: t('wo_section_tasks'),
          subtitle: t('wo_section_tasks_hint'),
          icon: 'format-list-checks',
          fieldNames: PM_SECTION_FIELD_ORDER[2]
        },
        {
          title: t('wo_section_advanced'),
          subtitle: t('wo_section_advanced_hint'),
          icon: 'tune-variant',
          fieldNames: PM_SECTION_FIELD_ORDER[3],
          collapsible: true,
          defaultCollapsed: true
        }
      ],
      availableNames
    );

    return {
      fields: orderedFields,
      validationShape: fieldShape,
      sections: sectionConfigs
    };
  }, [getWOFieldsAndShapes, t]);

  return (
    <View style={styles.container}>
      <Form
        fields={fields}
        sections={sections}
        validation={Yup.object().shape(validationShape)}
        navigation={navigation}
        submitText={t('save')}
        values={{
          startsOn: new Date(),
          frequency: 7,
          dueDateDelay: 1,
          estimatedDuration: 1
        }}
        onChange={() => setIsFormDirty(true)}
        renderAboveSubmit={(values) => {
          const frequency = values.frequency || 7;
          const title = values.title?.trim() || t('work_order');
          if (!values.name?.trim() && !values.title?.trim()) return null;
          return (
            <Text
              variant="bodyMedium"
              style={styles.scheduleSummary}
            >
              {t('pm_schedule_summary', { frequency, title })}
            </Text>
          );
        }}
        onSubmit={async (values) => {
          setIsFormDirty(false);
          let formattedValues = formatPreventiveMaintenanceValues(values);
          try {
            const uploadedFiles = await uploadFiles(
              formattedValues.files,
              formattedValues.image
            );
            const imageAndFiles = getImageAndFiles(uploadedFiles);
            formattedValues = {
              ...formattedValues,
              image: imageAndFiles.image,
              files: imageAndFiles.files
            };
            const created = await dispatch(
              addPreventiveMaintenance(formattedValues)
            );
            showSnackBar(t('pm_create_success'), 'success');
            navigation.replace('PMDetails', { id: created.id });
          } catch (err) {
            showSnackBar(getErrorMessage(err, t('pm_create_failure')), 'error');
            throw err;
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  scheduleSummary: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    opacity: 0.85
  }
});
