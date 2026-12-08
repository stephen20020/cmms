import { Pressable, RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { View } from '../../components/Themed';
import {
  Button,
  HelperText,
  List,
  RadioButton,
  Text,
  TextInput,
  useTheme
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import * as React from 'react';
import { useContext, useEffect, useState } from 'react';
import { emailRegExp } from '../../utils/validators';
import { useDispatch, useSelector } from '../../store';
import { getRoles } from '../../slices/role';
import { Role, RoleCode } from '../../models/role';
import { inviteUsers } from '../../slices/user';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import { RootStackScreenProps } from '../../types';

export default function InviteUserScreen({
  navigation
}: RootStackScreenProps<'AddUser'>) {
  const theme = useTheme();
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [email, setEmail] = useState<string>('');
  const { roles, loadingGet } = useSelector((state) => state.roles);
  const [selectedRole, setSelectedRole] = useState<number>();
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);
  const [isInviteSubmitting, setIsInviteSubmitting] = useState<boolean>(false);
  const [inviteCount, setInviteCount] = useState(0);
  const { showSnackBar } = useContext(CustomSnackBarContext);

  useEffect(() => {
    dispatch(getRoles());
  }, [dispatch]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={() => navigation.goBack()} style={{ paddingRight: 12 }}>
          <Text variant="titleMedium">{t('done')}</Text>
        </Pressable>
      )
    });
  }, [navigation, t]);

  const defaultRoles: Partial<
    Record<RoleCode, { name: string; description: string }>
  > = {
    ADMIN: {
      name: 'ADMIN_name',
      description: 'ADMIN_description'
    },
    LIMITED_ADMIN: {
      name: 'LIMITED_ADMIN_name',
      description: 'LIMITED_ADMIN_description'
    },
    TECHNICIAN: {
      name: 'TECHNICIAN_name',
      description: 'TECHNICIAN_description'
    },
    LIMITED_TECHNICIAN: {
      name: 'LIMITED_TECHNICIAN_name',
      description: 'LIMITED_TECHNICIAN_description'
    },
    VIEW_ONLY: {
      name: 'VIEW_ONLY_name',
      description: 'VIEW_ONLY_description'
    },
    REQUESTER: {
      name: 'REQUESTER_name',
      description: 'REQUESTER_description'
    }
  };

  const getOrderedRoles = (): Role[] => {
    if (roles.length) {
      const defaultRolesOnly: Role[] = Object.keys(defaultRoles)
        .map((code) => roles.find((role) => role.code === code))
        .filter(Boolean) as Role[];
      const customRoles = roles.filter((role) => role.code === 'USER_CREATED');
      return [...defaultRolesOnly, ...customRoles];
    }
    return [];
  };

  useEffect(() => {
    const ordered = getOrderedRoles();
    if (!selectedRole && ordered.length) {
      const technician = ordered.find((role) => role.code === 'TECHNICIAN');
      setSelectedRole(technician?.id ?? ordered[0].id);
    }
  }, [roles, selectedRole]);

  const onInvite = () => {
    setHasSubmitted(true);
    const invite = (emails: string[]) => {
      setIsInviteSubmitting(true);
      dispatch(inviteUsers(selectedRole, emails))
        .then(() => {
          setInviteCount((count) => count + 1);
          setEmail('');
          setHasSubmitted(false);
          showSnackBar(t('user_invite_success'), 'success');
        })
        .catch(() => showSnackBar(t('user_invite_failure'), 'error'))
        .finally(() => setIsInviteSubmitting(false));
    };
    if (selectedRole) {
      if (emailRegExp.test(email)) {
        invite([email]);
      } else showSnackBar(t('invalid_email'), 'error');
    } else showSnackBar(t('please_select_role'), 'error');
  };

  const orderedRoles = getOrderedRoles();
  const selectedRoleMeta = orderedRoles.find((role) => role.id === selectedRole);

  return (
    <ScrollView
      style={{ ...styles.container, backgroundColor: theme.colors.background }}
      refreshControl={
        <RefreshControl
          refreshing={loadingGet}
          onRefresh={() => dispatch(getRoles())}
          colors={[theme.colors.primary]}
        />
      }
    >
      <View style={{ padding: 20 }}>
        {inviteCount > 0 && (
          <HelperText type="info" style={styles.inviteCount}>
            {t('invites_sent_count', { count: inviteCount })}
          </HelperText>
        )}
        <TextInput
          error={hasSubmitted && !emailRegExp.test(email)}
          label={t('email')}
          onChangeText={(text) => setEmail(text)}
          value={email}
          mode="outlined"
          autoCapitalize="none"
          keyboardType="email-address"
        />
        {!emailRegExp.test(email) && hasSubmitted && (
          <HelperText type="error">{t('invalid_email')}</HelperText>
        )}
        <List.Subheader>{t('select_role')}</List.Subheader>
        {orderedRoles.map((role) => (
          <List.Item
            key={role.id}
            title={
              role.code === 'USER_CREATED'
                ? role.name
                : t(defaultRoles[role.code].name)
            }
            description={
              selectedRole === role.id
                ? role.code === 'USER_CREATED'
                  ? role.description
                  : t(defaultRoles[role.code].description)
                : role.code === 'USER_CREATED'
                ? role.description
                : t(defaultRoles[role.code].name)
            }
            descriptionNumberOfLines={selectedRole === role.id ? 6 : 1}
            onPress={() => setSelectedRole(role.id)}
            left={() => (
              <RadioButton
                value={String(role.id)}
                status={selectedRole === role.id ? 'checked' : 'unchecked'}
                onPress={() => setSelectedRole(role.id)}
              />
            )}
          />
        ))}
        {selectedRoleMeta && (
          <HelperText type="info">{t('invite_user_hint')}</HelperText>
        )}
        <Button
          disabled={isInviteSubmitting}
          loading={isInviteSubmitting}
          onPress={onInvite}
          style={{ marginTop: 20 }}
          mode="contained"
          icon="email-send-outline"
        >
          {t('invite')}
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  inviteCount: {
    marginBottom: 8
  }
});
