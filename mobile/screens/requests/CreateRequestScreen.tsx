import { RootStackScreenProps } from '../../types';
import { View } from '../../components/Themed';
import Form, { FormSectionConfig } from '../../components/form';
import * as Yup from 'yup';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useContext, useMemo, useState } from 'react';
import { CompanySettingsContext } from '../../contexts/CompanySettingsContext';
import { getImageAndFiles } from '../../utils/overall';
import { useDispatch, useSelector } from '../../store';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import { formatRequestValues } from '../../utils/fields';
import { formatCustomFields } from '../../utils/formatters';
import { addRequest } from '../../slices/request';
import {
  IField,
  getCustomFieldsIFields,
  getCustomFieldsRequiredShape
} from '../../models/form';
import { CustomFieldEntityType } from '../../models/customField';
import useUnsavedChanges from '../../hooks/useUnsavedChanges';
import { getErrorMessage } from '../../utils/api';
import {
  buildFormSections,
  orderFields
} from '../../utils/createFormSections';

const REQUEST_SECTION_FIELD_ORDER: string[][] = [
  ['title', 'description', 'image', 'audioDescription', 'priority'],
  ['location', 'asset'],
  [
    'category',
    'primaryUser',
    'team',
    'dueDate',
    'estimatedStartDate',
    'estimatedDuration',
    'files'
  ]
];

export default function CreateRequestScreen({
  navigation,
  route
}: RootStackScreenProps<'AddRequest'>) {
  const { t } = useTranslation();
  const { uploadFiles, getRequestFieldsAndShapes } = useContext(
    CompanySettingsContext
  );
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const dispatch = useDispatch();
  const { customFields } = useSelector((state) => state.customFields);
  const [isFormDirty, setIsFormDirty] = useState(false);
  useUnsavedChanges(navigation, isFormDirty);

  const { fields, validationShape, sections } = useMemo((): {
    fields: IField[];
    validationShape: { [key: string]: any };
    sections: FormSectionConfig[];
  } => {
    const baseShape = getRequestFieldsAndShapes()[1];
    const customShape = getCustomFieldsRequiredShape(
      customFields,
      CustomFieldEntityType.WORK_ORDER,
      t
    );
    const configuredFields = [
      ...getRequestFieldsAndShapes()[0],
      ...getCustomFieldsIFields(customFields, CustomFieldEntityType.WORK_ORDER)
    ];
    const orderedFields = orderFields(
      configuredFields,
      REQUEST_SECTION_FIELD_ORDER
    ).filter((field) => field.type !== 'titleGroupField');
    const availableNames = new Set(orderedFields.map((field) => field.name));
    const customFieldNames = orderedFields
      .filter((field) => field.name.startsWith('customField_'))
      .map((field) => field.name);

    const sectionConfigs = buildFormSections(
      [
        {
          title: t('request_section_report'),
          subtitle: t('request_section_report_hint'),
          icon: 'alert-circle-outline',
          fieldNames: REQUEST_SECTION_FIELD_ORDER[0]
        },
        {
          title: t('request_section_where'),
          subtitle: t('request_section_where_hint'),
          icon: 'map-marker-outline',
          fieldNames: REQUEST_SECTION_FIELD_ORDER[1]
        },
        {
          title: t('request_section_optional'),
          subtitle: t('request_section_optional_hint'),
          icon: 'tune-variant',
          fieldNames: [
            ...REQUEST_SECTION_FIELD_ORDER[2],
            ...customFieldNames
          ],
          collapsible: true,
          defaultCollapsed: true
        }
      ],
      availableNames
    );

    return {
      fields: orderedFields,
      validationShape: { ...baseShape, ...customShape },
      sections: sectionConfigs
    };
  }, [customFields, getRequestFieldsAndShapes, t]);

  return (
    <View style={styles.container}>
      <Form
        fields={fields}
        sections={sections}
        validation={Yup.object().shape(validationShape)}
        navigation={navigation}
        submitText={t('save')}
        values={{ dueDate: null }}
        onChange={() => setIsFormDirty(true)}
        onSubmit={async (values) => {
          setIsFormDirty(false);
          try {
            let formattedValues = formatRequestValues(values);
            formattedValues = formatCustomFields(formattedValues);
            const uploadedFiles = await uploadFiles(
              formattedValues.files,
              formattedValues.image
            );
            const imageAndFiles = getImageAndFiles(uploadedFiles);
            if (values.audioDescription) {
              const audioFiles = await uploadFiles(
                [values.audioDescription],
                []
              );
              const audioImageAndFiles = getImageAndFiles(audioFiles);
              formattedValues.audioDescription = audioImageAndFiles.files[0];
            }
            formattedValues = {
              ...formattedValues,
              image: imageAndFiles.image,
              files: imageAndFiles.files
            };
            const created = await dispatch(addRequest(formattedValues));
            showSnackBar(t('request_create_success'), 'success');
            navigation.replace('RequestDetails', {
              id: created.id,
              requestProp: created
            });
          } catch (err) {
            showSnackBar(
              getErrorMessage(err, t('request_create_failure')),
              'error'
            );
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
