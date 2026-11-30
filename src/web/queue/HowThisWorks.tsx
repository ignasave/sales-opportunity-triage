import { Button, List, Modal, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { en } from '../locales/en';

/** The ordering rules in words, so a manager can check a position against them. */
export function HowThisWorks() {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button variant="default" onClick={() => setOpened(true)}>
        {t('how.title')}
      </Button>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={t('how.title')}
        size="lg"
        closeButtonProps={{ 'aria-label': t('app.close') }}
      >
        <Stack gap="sm">
          <Text>{t('how.intro')}</Text>
          <Text>{t('how.groupsTitle')}</Text>
          <List type="ordered">
            {en.how.groups.map((_, index) => (
              <List.Item key={index}>{t(`how.groups.${index}`)}</List.Item>
            ))}
          </List>
          <Text>{t('how.boundary')}</Text>
          <Text>{t('how.value')}</Text>
          <Text>{t('how.unknowns')}</Text>
          <Text>{t('how.challenge')}</Text>
        </Stack>
      </Modal>
    </>
  );
}
