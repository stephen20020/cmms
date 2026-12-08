import { RootStackScreenProps } from '../../types';
import { View } from '../../components/Themed';
import Form, { FormSectionConfig } from '../../components/form';
import * as Yup from 'yup';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  getCustomFieldsIFields,
  getCustomFieldsRequiredShape,
  IField
} from '../../models/form';
import { useContext, useMemo, useState } from 'react';
import { CompanySettingsContext } from '../../contexts/CompanySettingsContext';
import { getImageAndFiles } from '../../utils/overall';
import { useDispatch, useSelector } from '../../store';
import { addWorkOrder } from '../../slices/workOrder';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import { formatWorkOrderValues, getWorkOrderFields } from '../../utils/fields';
import { formatCustomFields } from '../../utils/formatters';
import { assetStatuses } from '../../models/asset';
import { useAppTheme } from '../../custom-theme';
import { getErrorMessage } from '../../utils/api';
import { CustomFieldEntityType } from '../../models/customField';
import useUnsavedChanges from '../../hooks/useUnsavedChanges';

const WO_SECTION_FIELD_ORDER: string[][] = [
  ['title', 'description', 'location', 'asset', 'dueDate', 'priority'],
  ['category', 'primaryUser', 'assignedTo', 'team', 'customers'],
  ['tasks'],
  [
    'image',
    'estimatedStartDate',
    'estimatedDuration',
    'files',
    'requiredSignature',
    'assetStatus'
  ]
];

function orderWorkOrderFields(fields: IField[]): IField[] {
  const byName = Object.fromEntries(fields.map((field) => [field.name, field]));
  const orderedNames = WO_SECTION_FIELD_ORDER.flat();
  const ordered = orderedNames
    .map((name) => byName[name])
    .filter(Boolean) as IField[];
  const customFields = fields.filter((field) =>
    field.name.startsWith('customField_')
  );
  const covered = new Set([...orderedNames, ...customFields.map((f) => f.name)]);
  const remaining = fields.filter((field) => !covered.has(field.name));
  return [...ordered, ...customFields, ...remaining];
}

export default function CreateWorkOrderScreen({
  navigation,
  route
}: RootStackScreenProps<'AddWorkOrder'>) {
  const { t } = useTranslation();
  const [isFormDirty, setIsFormDirty] = useState(false);
  const theme = useAppTheme();
  const { uploadFiles, getWOFieldsAndShapes } = useContext(
    CompanySettingsContext
  );
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const dispatch = useDispatch();
  const { customFields } = useSelector((state) => state.customFields);

  useUnsavedChanges(navigation, isFormDirty);

  const { fields, validationShape, sections } = useMemo((): {
    fields: IField[];
    validationShape: { [key: string]: any };
    sections: FormSectionConfig[];
  } => {
    const shape: { [key: string]: any } = {
      title: Yup.string().required(t('required_wo_title')),
      ...getCustomFieldsRequiredShape(
        customFields,
        CustomFieldEntityType.WORK_ORDER,
        t
      )
    };
    const baseFields = [
      ...getWorkOrderFields(t),
      ...getCustomFieldsIFields(customFields, CustomFieldEntityType.WORK_ORDER),
      {
        name: 'assetStatus',
        type: 'select' as const,
        label: t('asset_status'),
        placeholder: t('select_asset_status'),
        items: assetStatuses.map((assetStatus) => ({
          label: t(assetStatus.status),
          value: assetStatus.status,
          color: assetStatus.color(theme)
        }))
      }
    ];
    const [configuredFields, fieldShape] = getWOFieldsAndShapes(
      baseFields,
      shape
    );
    const orderedFields = orderWorkOrderFields(configuredFields);
    const availableNames = new Set(orderedFields.map((field) => field.name));
    const customFieldNames = orderedFields
      .filter((field) => field.name.startsWith('customField_'))
      .map((field) => field.name);

    const sectionConfigs: FormSectionConfig[] = [
      {
        title: t('wo_section_basics'),
        subtitle: t('wo_section_basics_hint'),
        icon: 'clipboard-text-outline',
        fieldNames: WO_SECTION_FIELD_ORDER[0].filter((name) =>
          availableNames.has(name)
        )
      },
      {
        title: t('wo_section_assignment'),
        subtitle: t('wo_section_assignment_hint'),
        icon: 'account-group-outline',
        fieldNames: WO_SECTION_FIELD_ORDER[1].filter((name) =>
          availableNames.has(name)
        ),
        collapsible: true,
        defaultCollapsed: false
      },
      {
        title: t('wo_section_tasks'),
        subtitle: t('wo_section_tasks_hint'),
        icon: 'format-list-checks',
        fieldNames: WO_SECTION_FIELD_ORDER[2].filter((name) =>
          availableNames.has(name)
        )
      },
      {
        title: t('wo_section_advanced'),
        subtitle: t('wo_section_advanced_hint'),
        icon: 'tune-variant',
        fieldNames: [
          ...WO_SECTION_FIELD_ORDER[3].filter((name) => availableNames.has(name)),
          ...customFieldNames
        ],
        collapsible: true,
        defaultCollapsed: true
      }
    ].filter((section) => section.fieldNames.length > 0);

    return {
      fields: orderedFields,
      validationShape: fieldShape,
      sections: sectionConfigs
    };
  }, [customFields, getWOFieldsAndShapes, t, theme]);

  return (
    <View style={styles.container}>
      <Form
        fields={fields}
        sections={sections}
        validation={Yup.object().shape(validationShape)}
        navigation={navigation}
        submitText={t('save')}
        values={{
          requiredSignature: false,
          dueDate: null,
          location: route.params?.location
            ? {
                label: route.params.location.name,
                value: route.params.location.id.toString()
              }
            : null,
          asset: route.params?.asset
            ? {
                label: route.params.asset.name,
                value: route.params.asset.id.toString()
              }
            : null,
          estimatedDuration: 1
        }}
        onChange={() => setIsFormDirty(true)}
        onSubmit={async (values) => {
          setIsFormDirty(false);
          let formattedValues = formatWorkOrderValues(values);
          formattedValues = formatCustomFields(formattedValues);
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
            const created = await dispatch(addWorkOrder(formattedValues));
            showSnackBar(t('wo_create_success'), 'success');
            navigation.replace('WODetails', {
              id: created.id,
              workOrderProp: created
            });
          } catch (err) {
            showSnackBar(getErrorMessage(err, t('wo_create_failure')), 'error');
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
  }
});
