import ActionSheet, {
  ActionSheetRef,
  SheetProps
} from 'react-native-actions-sheet';
import { View } from 'react-native';
import { Divider, List, Text } from 'react-native-paper';
import * as React from 'react';
import { useRef } from 'react';
import { RootStackParamList } from '../../types';
import { useTranslation } from 'react-i18next';
import useAuth from '../../hooks/useAuth';
import { PermissionEntity } from '../../models/role';
import { useNetInfo } from '@react-native-community/netinfo';
import { IconSource } from 'react-native-paper/lib/typescript/components/Icon';
import { spacing } from '../../theme/tokens';

type CreateEntity = {
  title: string;
  description: string;
  icon: IconSource;
  goTo: keyof RootStackParamList;
  entity: PermissionEntity;
};

export default function CreateEntitiesSheet(
  props: SheetProps<{ navigation: any }>
) {
  const { t } = useTranslation();
  const { hasCreatePermission } = useAuth();
  const netInfo = useNetInfo();
  const actionSheetRef = useRef<ActionSheetRef>(null);

  const entityGroups: { title: string; entities: CreateEntity[] }[] = [
    {
      title: t('create_group_work'),
      entities: [
        {
          title: t('work_order'),
          description: t('create_wo_description'),
          icon: 'clipboard-text-outline',
          goTo: 'AddWorkOrder',
          entity: PermissionEntity.WORK_ORDERS
        },
        {
          title: t('request'),
          description: t('create_request_description'),
          icon: 'inbox-arrow-down-outline',
          goTo: 'AddRequest',
          entity: PermissionEntity.REQUESTS
        },
        {
          title: t('preventive_maintenance'),
          description: t('create_pm_description'),
          icon: 'calendar-sync-outline',
          goTo: 'AddPreventiveMaintenance',
          entity: PermissionEntity.PREVENTIVE_MAINTENANCES
        }
      ]
    },
    {
      title: t('create_group_assets'),
      entities: [
        {
          title: t('asset'),
          description: t('create_asset_description'),
          icon: 'package-variant-closed',
          goTo: 'AddAsset',
          entity: PermissionEntity.ASSETS
        },
        {
          title: t('location'),
          description: t('create_location_description'),
          icon: 'map-marker-outline',
          goTo: 'AddLocation',
          entity: PermissionEntity.LOCATIONS
        },
        {
          title: t('meter'),
          description: t('create_meter_description'),
          icon: 'gauge',
          goTo: 'AddMeter',
          entity: PermissionEntity.METERS
        },
        {
          title: t('part'),
          description: t('create_part_description'),
          icon: 'archive-outline',
          goTo: 'AddPart',
          entity: PermissionEntity.PARTS_AND_MULTIPARTS
        }
      ]
    },
    {
      title: t('create_group_people'),
      entities: [
        {
          title: t('invite_user'),
          description: t('create_user_description'),
          icon: 'account-outline',
          goTo: 'AddUser',
          entity: PermissionEntity.PEOPLE_AND_TEAMS
        }
      ]
    }
  ];

  return (
    <ActionSheet ref={actionSheetRef}>
      <View style={{ paddingHorizontal: 5, paddingVertical: 15 }}>
        <Text style={{ paddingHorizontal: 15 }} variant="headlineSmall">
          {t('create')}
        </Text>
        <Divider />
        {netInfo.isInternetReachable ? (
          entityGroups.map((group) => {
            const visibleEntities = group.entities.filter((entity) =>
              hasCreatePermission(entity.entity)
            );
            if (!visibleEntities.length) return null;
            return (
              <List.Section key={group.title}>
                <List.Subheader>{group.title}</List.Subheader>
                {visibleEntities.map((entity) => (
                  <List.Item
                    key={entity.goTo}
                    style={{ paddingHorizontal: 15 }}
                    title={entity.title}
                    description={entity.description}
                    descriptionNumberOfLines={2}
                    left={() => <List.Icon icon={entity.icon} />}
                    right={() => <List.Icon icon="chevron-right" />}
                    onPress={() => {
                      props.payload.navigation.navigate(entity.goTo);
                      actionSheetRef.current?.hide();
                    }}
                  />
                ))}
              </List.Section>
            );
          })
        ) : (
          <Text style={{ padding: spacing.lg }} variant={'bodyLarge'}>
            {t('no_internet_connection')}
          </Text>
        )}
      </View>
    </ActionSheet>
  );
}
