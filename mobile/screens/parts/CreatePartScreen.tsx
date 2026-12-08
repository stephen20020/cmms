import { RootStackScreenProps } from '../../types';
import { View } from '../../components/Themed';
import Form, { FormSectionConfig } from '../../components/form';
import * as Yup from 'yup';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useContext, useMemo, useState } from 'react';
import { CompanySettingsContext } from '../../contexts/CompanySettingsContext';
import { useDispatch, useSelector } from '../../store';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import { formatPartValues, getPartFields } from '../../utils/fields';
import { formatCustomFields } from '../../utils/formatters';
import useAuth from '../../hooks/useAuth';
import { addPart } from '../../slices/part';
import { getImageAndFiles } from '../../utils/overall';
import { getErrorMessage } from '../../utils/api';
import {
  getCustomFieldsIFields,
  getCustomFieldsRequiredShape,
  IField
} from '../../models/form';
import { CustomFieldEntityType } from '../../models/customField';
import useUnsavedChanges from '../../hooks/useUnsavedChanges';
import {
  buildFormSections,
  orderFields
} from '../../utils/createFormSections';

const PART_SECTION_FIELD_ORDER: string[][] = [
  ['name', 'description', 'category', 'image', 'barcode', 'area'],
  ['cost', 'quantity', 'unit', 'minQuantity', 'nonStock'],
  ['assignedTo', 'teams', 'vendors', 'customers', 'files', 'additionalInfos']
];

export default function CreatePartScreen({
  navigation,
  route
}: RootStackScreenProps<'AddPart'>) {
  const { t } = useTranslation();
  const { uploadFiles, getWOFieldsAndShapes } = useContext(
    CompanySettingsContext
  );
  const { getFilteredFields } = useAuth();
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
    const defaultShape = {
      name: Yup.string().required(t('required_part_name')),
      ...getCustomFieldsRequiredShape(
        customFields,
        CustomFieldEntityType.PART,
        t
      )
    };
    const baseFields = [
      ...getFilteredFields(getPartFields(t)),
      ...getCustomFieldsIFields(customFields, CustomFieldEntityType.PART)
    ];
    const [configuredFields, fieldShape] = getWOFieldsAndShapes(
      baseFields,
      defaultShape
    );
    const orderedFields = orderFields(configuredFields, PART_SECTION_FIELD_ORDER);
    const availableNames = new Set(orderedFields.map((field) => field.name));
    const customFieldNames = orderedFields
      .filter((field) => field.name.startsWith('customField_'))
      .map((field) => field.name);

    const sectionConfigs = buildFormSections(
      [
        {
          title: t('part_section_basics'),
          subtitle: t('part_section_basics_hint'),
          icon: 'archive-outline',
          fieldNames: PART_SECTION_FIELD_ORDER[0]
        },
        {
          title: t('part_section_inventory'),
          subtitle: t('part_section_inventory_hint'),
          icon: 'counter',
          fieldNames: PART_SECTION_FIELD_ORDER[1],
          collapsible: true,
          defaultCollapsed: false
        },
        {
          title: t('part_section_people'),
          subtitle: t('part_section_people_hint'),
          icon: 'account-group-outline',
          fieldNames: [...PART_SECTION_FIELD_ORDER[2], ...customFieldNames],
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
  }, [customFields, getFilteredFields, getWOFieldsAndShapes, t]);

  return (
    <View style={styles.container}>
      <Form
        fields={fields}
        sections={sections}
        validation={Yup.object().shape(validationShape)}
        navigation={navigation}
        submitText={t('create_part')}
        values={{}}
        onChange={() => setIsFormDirty(true)}
        onSubmit={async (values) => {
          setIsFormDirty(false);
          let formattedValues = formatPartValues(values);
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
            const createdPart = await dispatch(addPart(formattedValues));
            showSnackBar(t('part_create_success'), 'success');
            if (route.params?.openedFromSelector) {
              route.params?.onSuccess?.(createdPart);
              navigation.goBack();
            } else {
              navigation.replace('PartDetails', {
                id: createdPart.id,
                partProp: createdPart
              });
            }
          } catch (err) {
            showSnackBar(
              getErrorMessage(err, t('part_create_failure')),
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
