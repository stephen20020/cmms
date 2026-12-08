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
import { getImageAndFiles } from '../../utils/overall';
import useAuth from '../../hooks/useAuth';
import { addLocation, getLocationChildren } from '../../slices/location';
import { getErrorMessage } from '../../utils/api';
import { formatLocationValues, getLocationFields } from '../../utils/fields';
import { formatCustomFields } from '../../utils/formatters';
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

const LOCATION_SECTION_FIELD_ORDER: string[][] = [
  ['name', 'address', 'parentLocation', 'image'],
  ['workers', 'teams', 'vendors', 'customers', 'files']
];

export default function CreateLocationScreen({
  navigation,
  route
}: RootStackScreenProps<'AddLocation'>) {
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
      name: Yup.string().required(t('required_location_name')),
      ...getCustomFieldsRequiredShape(
        customFields,
        CustomFieldEntityType.LOCATION,
        t
      )
    };
    const baseFields = [
      ...getFilteredFields(getLocationFields(t)),
      ...getCustomFieldsIFields(customFields, CustomFieldEntityType.LOCATION)
    ];
    const [configuredFields, fieldShape] = getWOFieldsAndShapes(
      baseFields,
      defaultShape
    );
    const orderedFields = orderFields(
      configuredFields,
      LOCATION_SECTION_FIELD_ORDER
    );
    const availableNames = new Set(orderedFields.map((field) => field.name));
    const customFieldNames = orderedFields
      .filter((field) => field.name.startsWith('customField_'))
      .map((field) => field.name);

    const sectionConfigs = buildFormSections(
      [
        {
          title: t('location_section_basics'),
          subtitle: t('location_section_basics_hint'),
          icon: 'map-marker-outline',
          fieldNames: LOCATION_SECTION_FIELD_ORDER[0]
        },
        {
          title: t('location_section_people'),
          subtitle: t('location_section_people_hint'),
          icon: 'account-group-outline',
          fieldNames: [...LOCATION_SECTION_FIELD_ORDER[1], ...customFieldNames],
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
        submitText={t('create_location')}
        values={{}}
        onChange={() => setIsFormDirty(true)}
        onSubmit={async (values) => {
          setIsFormDirty(false);
          let formattedValues = formatLocationValues(values);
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
            const createdLocation = await dispatch(
              addLocation(formattedValues)
            );
            dispatch(getLocationChildren(0, []));
            showSnackBar(t('location_create_success'), 'success');
            if (route.params?.openedFromSelector) {
              route.params?.onSuccess?.(createdLocation);
              navigation.goBack();
            } else {
              navigation.replace('LocationDetails', {
                id: createdLocation.id,
                locationProp: createdLocation
              });
            }
          } catch (err) {
            showSnackBar(
              getErrorMessage(err, t('location_create_failure')),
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
