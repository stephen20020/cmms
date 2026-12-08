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
import { formatAssetValues, getAssetFields } from '../../utils/fields';
import { formatCustomFields } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/api';
import useAuth from '../../hooks/useAuth';
import { addAsset, getAssetChildren } from '../../slices/asset';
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

const ASSET_SECTION_FIELD_ORDER: string[][] = [
  ['name', 'location', 'description', 'image', 'category', 'barCode', 'nfcId'],
  [
    'manufacturer',
    'model',
    'serialNumber',
    'power',
    'area',
    'acquisitionCost',
    'inServiceDate',
    'warrantyExpirationDate'
  ],
  ['primaryUser', 'assignedTo', 'teams', 'customers', 'vendors'],
  ['parts', 'parentAsset'],
  ['files', 'additionalInfos']
];

export default function CreateAssetScreen({
  navigation,
  route
}: RootStackScreenProps<'AddAsset'>) {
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
      name: Yup.string().required(t('required_asset_name')),
      ...getCustomFieldsRequiredShape(
        customFields,
        CustomFieldEntityType.ASSET,
        t
      )
    };
    const baseFields = [
      ...getFilteredFields(getAssetFields(t)),
      ...getCustomFieldsIFields(customFields, CustomFieldEntityType.ASSET)
    ];
    const [configuredFields, fieldShape] = getWOFieldsAndShapes(
      baseFields,
      defaultShape
    );
    const orderedFields = orderFields(
      configuredFields,
      ASSET_SECTION_FIELD_ORDER
    ).filter((field) => field.type !== 'titleGroupField');
    const availableNames = new Set(orderedFields.map((field) => field.name));
    const customFieldNames = orderedFields
      .filter((field) => field.name.startsWith('customField_'))
      .map((field) => field.name);

    const sectionConfigs = buildFormSections(
      [
        {
          title: t('asset_section_basics'),
          subtitle: t('asset_section_basics_hint'),
          icon: 'package-variant-closed',
          fieldNames: ASSET_SECTION_FIELD_ORDER[0]
        },
        {
          title: t('asset_section_specs'),
          subtitle: t('asset_section_specs_hint'),
          icon: 'information-outline',
          fieldNames: ASSET_SECTION_FIELD_ORDER[1],
          collapsible: true,
          defaultCollapsed: true
        },
        {
          title: t('asset_section_assignment'),
          subtitle: t('asset_section_assignment_hint'),
          icon: 'account-group-outline',
          fieldNames: ASSET_SECTION_FIELD_ORDER[2],
          collapsible: true,
          defaultCollapsed: true
        },
        {
          title: t('asset_section_structure'),
          subtitle: t('asset_section_structure_hint'),
          icon: 'sitemap',
          fieldNames: ASSET_SECTION_FIELD_ORDER[3],
          collapsible: true,
          defaultCollapsed: true
        },
        {
          title: t('asset_section_files'),
          subtitle: t('asset_section_files_hint'),
          icon: 'paperclip',
          fieldNames: [...ASSET_SECTION_FIELD_ORDER[4], ...customFieldNames],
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
        submitText={t('create_asset')}
        values={{
          inServiceDate: null,
          warrantyExpirationDate: null,
          location: route.params?.location
            ? {
                label: route.params.location.name,
                value: route.params.location.id.toString()
              }
            : null,
          parentAsset: route.params?.parentAsset
            ? {
                label: route.params.parentAsset.name,
                value: route.params.parentAsset.id.toString()
              }
            : null,
          nfcId: route.params?.nfcId ?? null,
          barCode: route.params?.barCode ?? null
        }}
        onChange={() => setIsFormDirty(true)}
        onSubmit={async (values) => {
          setIsFormDirty(false);
          let formattedValues = formatAssetValues(values);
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
            const createdAsset = await dispatch(addAsset(formattedValues));
            await dispatch(getAssetChildren(0, []));
            showSnackBar(t('asset_create_success'), 'success');
            if (route.params?.openedFromSelector) {
              route.params?.onSuccess?.(createdAsset);
              navigation.goBack();
            } else {
              navigation.replace('AssetDetails', {
                id: createdAsset.id,
                assetProp: createdAsset
              });
            }
          } catch (err) {
            showSnackBar(
              getErrorMessage(err, t('asset_create_failure')),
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
