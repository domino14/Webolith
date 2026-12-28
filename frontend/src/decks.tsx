import {
  Button,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Modal,
  TextInput,
  ActionIcon,
  Tooltip,
  Switch,
  Divider,
} from "@mantine/core";
import { AppContext, SchedulerSettings } from "./app_context";
import { useContext, useEffect, useState } from "react";
import {
  Deck,
  DeckBreakdown,
  FsrsParameters,
  FsrsScheduler,
} from "./gen/rpc/wordvault/api_pb";
import { IconPlus, IconEdit, IconTrash } from "@tabler/icons-react";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useDisclosure } from "@mantine/hooks";
import {
  DEFAULT_MAX_INTERVAL_DAYS,
  FsrsSettingsFields,
  validateMaxIntervalDays,
  validateRetentionPercent,
} from "./fsrs_settings";

interface DeckFormValues {
  name: string;
  useCustomFsrs: boolean;
  retentionPercent: number;
  enableShortTerm: boolean;
  maxIntervalDays: number;
}

interface DeckFormModalProps {
  opened: boolean;
  onClose: () => void;
  deck?: Deck | null;
  existingDeckNames: string[];
  globalSchedulerSettings: SchedulerSettings | null;
  onSubmit: (
    name: string,
    fsrsParametersOverride: FsrsParameters | undefined,
    deck?: Deck
  ) => Promise<void>;
}

function DeckFormModal({
  opened,
  onClose,
  deck,
  existingDeckNames,
  globalSchedulerSettings,
  onSubmit,
}: DeckFormModalProps) {
  const isEditing = !!deck;

  const form = useForm<DeckFormValues>({
    initialValues: {
      name: "",
      useCustomFsrs: false,
      retentionPercent: 90,
      enableShortTerm: false,
      maxIntervalDays: DEFAULT_MAX_INTERVAL_DAYS,
    },
    validate: {
      name: (value) => {
        if (!value.trim()) {
          return "Deck name is required";
        }
        if (value.trim().length < 2) {
          return "Deck name must be at least 2 characters";
        }

        if (
          !isEditing ||
          value.trim().toLowerCase() !== deck?.name.toLowerCase()
        ) {
          if (existingDeckNames.includes(value.trim().toLowerCase())) {
            return "A deck with this name already exists";
          }
        }
        return null;
      },
      retentionPercent: (value, values) => {
        if (values.useCustomFsrs) {
          return validateRetentionPercent(value);
        }
        return null;
      },
      maxIntervalDays: (value, values) =>
        values.useCustomFsrs ? validateMaxIntervalDays(value) : null,
    },
  });

  useEffect(() => {
    const hasCustomFsrs = !!deck?.fsrsParametersOverride;
    const customRetention = deck?.fsrsParametersOverride?.requestRetention;
    const customScheduler = deck?.fsrsParametersOverride?.scheduler;

    form.setInitialValues({
      name: deck?.name || "",
      useCustomFsrs: hasCustomFsrs,
      retentionPercent: hasCustomFsrs && customRetention !== undefined
        ? customRetention * 100
        : globalSchedulerSettings?.retentionPercent ?? 90,
      enableShortTerm: hasCustomFsrs
        ? customScheduler === FsrsScheduler.SHORT_TERM
        : globalSchedulerSettings?.enableShortTerm ?? false,
      // 0 if the deck uses the global maximum
      maxIntervalDays:
        deck?.fsrsParametersOverride?.maxIntervalDays ||
        (globalSchedulerSettings?.maxIntervalDays ?? DEFAULT_MAX_INTERVAL_DAYS),
    });
    form.reset();
  }, [deck, globalSchedulerSettings]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (values: DeckFormValues) => {
    let fsrsOverride: FsrsParameters | undefined;
    if (isEditing && values.useCustomFsrs) {
      fsrsOverride = new FsrsParameters({
        requestRetention: values.retentionPercent / 100,
        scheduler: values.enableShortTerm
          ? FsrsScheduler.SHORT_TERM
          : FsrsScheduler.LONG_TERM,
        maxIntervalDays: values.maxIntervalDays,
      });
    }
    await onSubmit(values.name.trim(), fsrsOverride, deck || undefined);
    form.reset();
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={isEditing ? "Edit Deck" : "Add New Deck"}
      centered
    >
      <form onSubmit={form.onSubmit(handleSubmit)} key={deck?.id ?? "new"}>
        <Stack>
          <TextInput
            label="Deck Name"
            placeholder="Enter deck name"
            {...form.getInputProps("name")}
            data-autofocus
          />

          {isEditing && (
            <>
              <Divider mt="sm" />
              <Switch
                label="Use custom scheduling settings"
                description={
                  form.values.useCustomFsrs
                    ? "This deck uses its own scheduling settings"
                    : `Using global settings (${globalSchedulerSettings?.retentionPercent ?? 90}% retention, ${globalSchedulerSettings?.enableShortTerm ? "short-term" : "long-term"} scheduler, ${globalSchedulerSettings?.maxIntervalDays ?? DEFAULT_MAX_INTERVAL_DAYS} days maximum)`
                }
                checked={form.values.useCustomFsrs}
                {...form.getInputProps("useCustomFsrs")}
              />

              {form.values.useCustomFsrs && (
                <FsrsSettingsFields
                  values={form.values}
                  getInputProps={form.getInputProps}
                />
              )}
            </>
          )}

          <Group justify="flex-end" mt="md">
            <Button variant="subtle" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              {isEditing ? "Update Deck" : "Create Deck"}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

interface DeleteDeckModalProps {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  deckName: string;
}

function DeleteDeckModal({
  opened,
  onClose,
  onConfirm,
  deckName,
}: DeleteDeckModalProps) {
  const handleConfirm = async () => {
    await onConfirm();
    onClose();
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Delete Deck" centered>
      <Stack>
        <Text>
          Are you sure you want to delete the deck "{deckName}"? This action
          cannot be undone.
        </Text>
        <Group justify="flex-end">
          <Button variant="subtle" onClick={onClose}>
            Cancel
          </Button>
          <Button color="red" onClick={handleConfirm}>
            Delete Deck
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function DeckDisplay({
  breakdown,
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  breakdown: DeckBreakdown | null;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const overdue = breakdown?.breakdown["overdue"] ?? 0;
  const total = Object.values(breakdown?.breakdown ?? {}).reduce(
    (a, b) => a + b,
    0
  );

  const canDelete = total === 0;

  return (
    <Card withBorder>
      <Stack>
        <Group justify="space-between" align="flex-start">
          <Text fw={500}>{name}</Text>
          <Group gap="xs">
            {onEdit && (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                onClick={onEdit}
                aria-label="Edit deck name"
              >
                <IconEdit size={14} />
              </ActionIcon>
            )}
            {onDelete && (
              <Tooltip
                label="All cards must be moved or deleted from the deck first"
                disabled={canDelete}
              >
                <ActionIcon
                  variant="subtle"
                  color="red"
                  size="sm"
                  onClick={onDelete}
                  disabled={!canDelete}
                  aria-label="Delete deck"
                >
                  <IconTrash size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </Group>
        </Group>
        <Text c="dimmed">
          {overdue} {overdue === 1 ? "card" : "cards"} due • {total} total
        </Text>
      </Stack>
    </Card>
  );
}

function DefaultDeckDisplay({
  breakdown,
}: {
  breakdown: DeckBreakdown | null;
}) {
  return <DeckDisplay name="Default Deck" breakdown={breakdown} />;
}

function NonDefaultDeckDisplay({
  deck,
  breakdown,
  onEdit,
  onDelete,
}: {
  deck: Deck;
  breakdown: DeckBreakdown | null;
  onEdit: (deck: Deck) => void;
  onDelete: (deck: Deck) => void;
}) {
  return (
    <DeckDisplay
      name={deck.name}
      breakdown={breakdown}
      onEdit={() => onEdit(deck)}
      onDelete={() => onDelete(deck)}
    />
  );
}

function ManageDecks() {
  const {
    decksById,
    wordVaultClient,
    lexicon,
    addDeck,
    updateDeck,
    removeDeck,
    schedulerSettings,
  } = useContext(AppContext);
  const [opened, { open, close }] = useDisclosure(false);
  const [
    deleteModalOpened,
    { open: openDeleteModal, close: closeDeleteModal },
  ] = useDisclosure(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [deletingDeck, setDeletingDeck] = useState<Deck | null>(null);

  const [deckBreakdownsByDeckId, setDeckBreakdownsByDeckId] = useState<
    Map<bigint, DeckBreakdown>
  >(new Map());

  const existingDeckNames = [...decksById.values()].map((d) =>
    d.name.toLowerCase()
  );

  useEffect(() => {
    const fetchOverdueCounts = async () => {
      if (!wordVaultClient || !lexicon) {
        return;
      }

      try {
        const response = await wordVaultClient.nextScheduledCountByDeck({
          lexicon,
        });
        if (response.breakdowns) {
          setDeckBreakdownsByDeckId(
            new Map(
              response.breakdowns.map((breakdown) => [
                breakdown.deckId ?? 0n,
                breakdown,
              ])
            )
          );
        }
      } catch (error) {
        console.error("Error fetching card counts:", error);
      }
    };

    fetchOverdueCounts();
  }, [wordVaultClient, lexicon]);

  const handleFormSubmit = async (
    name: string,
    fsrsParametersOverride: FsrsParameters | undefined,
    deck?: Deck
  ) => {
    if (!wordVaultClient || !lexicon) {
      return;
    }

    try {
      if (deck) {
        const response = await wordVaultClient.editDeck({
          id: deck.id,
          name: name,
          fsrsParametersOverride: fsrsParametersOverride,
        });

        if (response.deck) {
          updateDeck(response.deck);
          notifications.show({
            color: "green",
            message: `Deck "${name}" updated successfully!`,
          });
        }
      } else {
        const response = await wordVaultClient.addDeck({
          name: name,
          lexicon,
        });

        if (response.deck) {
          addDeck(response.deck);
          notifications.show({
            color: "green",
            message: `Deck "${name}" created successfully!`,
          });
        }
      }
    } catch (error) {
      notifications.show({
        color: "red",
        title: "Error",
        message: String(error),
      });
      throw error; // Re-throw to prevent modal from closing
    }
  };

  const handleAddDeck = () => {
    setEditingDeck(null);
    open();
  };

  const handleEditDeck = (deck: Deck) => {
    setEditingDeck(deck);
    open();
  };

  const handleDeleteDeck = (deck: Deck) => {
    setDeletingDeck(deck);
    openDeleteModal();
  };

  const handleConfirmDelete = async () => {
    if (!wordVaultClient || !deletingDeck) {
      return;
    }

    try {
      await wordVaultClient.deleteDeck({
        id: deletingDeck.id,
      });

      removeDeck(deletingDeck.id);
      notifications.show({
        color: "green",
        message: `Deck "${deletingDeck.name}" deleted successfully!`,
      });
    } catch (error) {
      notifications.show({
        color: "red",
        title: "Error",
        message: String(error),
      });
      throw error; // Re-throw to prevent modal from closing
    }
  };

  const handleModalClose = () => {
    setEditingDeck(null);
    close();
  };

  const handleDeleteModalClose = () => {
    setDeletingDeck(null);
    closeDeleteModal();
  };

  return (
    <Stack mt="lg">
      <Group>
        <Button
          size="md"
          variant="light"
          leftSection={<IconPlus />}
          onClick={handleAddDeck}
        >
          Add Deck
        </Button>
      </Group>
      <SimpleGrid cols={{ base: 1, md: 2 }} maw={1000} spacing="lg">
        <DefaultDeckDisplay
          breakdown={deckBreakdownsByDeckId.get(0n) ?? null}
        />
        {[...decksById.values()].map((deck) => (
          <NonDefaultDeckDisplay
            deck={deck}
            key={deck.id}
            breakdown={deckBreakdownsByDeckId.get(deck.id) ?? null}
            onEdit={handleEditDeck}
            onDelete={handleDeleteDeck}
          />
        ))}
      </SimpleGrid>

      <DeckFormModal
        opened={opened}
        onClose={handleModalClose}
        deck={editingDeck}
        existingDeckNames={existingDeckNames}
        globalSchedulerSettings={schedulerSettings}
        onSubmit={handleFormSubmit}
      />

      <DeleteDeckModal
        opened={deleteModalOpened}
        onClose={handleDeleteModalClose}
        onConfirm={handleConfirmDelete}
        deckName={deletingDeck?.name ?? ""}
      />
    </Stack>
  );
}

function Decks() {
  return <ManageDecks />;
}

export default Decks;
