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
import { formatMeterValues, getMeterFields } from '../../utils/fields';
import { formatCustomFields } from '../../utils/formatters';
import useAuth from '../../hooks/useAuth';
import { addMeter } from '../../slices/meter';
import { getErrorMessage } from '../../utils/api';
import { getImageAndFiles } from '../../utils/overall';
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

const METER_SECTION_FIELD_ORDER: string[][] = [
  ['name', 'unit', 'updateFrequency', 'meterCategory', 'image'],
  ['location', 'asset', 'users']
];

export default function CreateMeterScreen({
  navigation,
  route
}: RootStackScreenProps<'AddMeter'>) {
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
      name: Yup.string().required(t('required_meter_name')),
      unit: Yup.string().required(t('required_meter_unit')),
      updateFrequency: Yup.number().required(
        t('required_meter_update_frequency')
      ),
      ...getCustomFieldsRequiredShape(
        customFields,
        CustomFieldEntityType.METER,
        t
      )
    };
    const baseFields = [
      ...getFilteredFields(getMeterFields(t)),
      ...getCustomFieldsIFields(customFields, CustomFieldEntityType.METER)
    ];
    const [configuredFields, fieldShape] = getWOFieldsAndShapes(
      baseFields,
      defaultShape
    );
    const orderedFields = orderFields(
      configuredFields,
      METER_SECTION_FIELD_ORDER
    );
    const availableNames = new Set(orderedFields.map((field) => field.name));
    const customFieldNames = orderedFields
      .filter((field) => field.name.startsWith('customField_'))
      .map((field) => field.name);

    const sectionConfigs = buildFormSections(
      [
        {
          title: t('meter_section_basics'),
          subtitle: t('meter_section_basics_hint'),
          icon: 'gauge',
          fieldNames: METER_SECTION_FIELD_ORDER[0]
        },
        {
          title: t('meter_section_placement'),
          subtitle: t('meter_section_placement_hint'),
          icon: 'map-marker-outline',
          fieldNames: [...METER_SECTION_FIELD_ORDER[1], ...customFieldNames]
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
        submitText={t('add_meter')}
        values={{}}
        onChange={() => setIsFormDirty(true)}
        onSubmit={async (values) => {
          setIsFormDirty(false);
          let formattedValues = formatMeterValues(values);
          formattedValues = formatCustomFields(formattedValues);
          try {
            const uploadedFiles = await uploadFiles([], values.image);
            const imageAndFiles = getImageAndFiles(uploadedFiles);
            formattedValues = {
              ...formattedValues,
              image: imageAndFiles.image
            };
            const created = await dispatch(addMeter(formattedValues));
            showSnackBar(t('meter_create_success'), 'success');
            navigation.replace('MeterDetails', {
              id: created.id,
              meterProp: created,
              promptFirstReading: true
            });
          } catch (err) {
            showSnackBar(
              getErrorMessage(err, t('meter_create_failure')),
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
