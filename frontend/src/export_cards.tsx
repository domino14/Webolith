import React, { useCallback, useContext, useState } from "react";
import { Button, Divider, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import dayjs from "dayjs";
import { AppContext } from "./app_context";

const UTF8_BOM = new Uint8Array([0xef, 0xbb, 0xbf]);

const downloadCsv = (csv: Uint8Array, filename: string) => {
  // Without a byte order mark, Excel garbles letters like Ń. Leave it out when
  // there are none, as it trips up some scripts.
  const parts = csv.some((b) => b > 127) ? [UTF8_BOM, csv] : [csv];
  const url = URL.createObjectURL(
    new Blob(parts, { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

// Downloads the user's cards in the current lexicon.
const ExportCards: React.FC = () => {
  const { wordVaultClient, lexicon } = useContext(AppContext);
  const [loading, setLoading] = useState(false);

  const exportCards = useCallback(async () => {
    if (!wordVaultClient || !lexicon) {
      return;
    }
    try {
      setLoading(true);
      const resp = await wordVaultClient.exportCards({ lexicon });
      if (resp.numCards === 0) {
        notifications.show({
          color: "yellow",
          message: `You have no ${lexicon} cards to export.`,
        });
        return;
      }
      downloadCsv(
        resp.csv,
        `wordvault-${lexicon}-${dayjs().format("YYYY-MM-DD")}.csv`,
      );
      notifications.show({
        color: "green",
        message: `Exported ${resp.numCards} ${resp.numCards === 1 ? "card" : "cards"}.`,
      });
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: String(e) });
    } finally {
      setLoading(false);
    }
  }, [wordVaultClient, lexicon]);

  return (
    <>
      <Divider mt="lg" />
      <Text size="xl" mt="lg">
        Export
      </Text>
      <Text size="sm" c="dimmed" mt="sm">
        Download all your {lexicon} cards, with their words, decks and
        schedules, as a CSV file. It opens in Excel, Google Sheets and any text
        editor.
      </Text>
      <Button
        variant="light"
        mt="sm"
        onClick={exportCards}
        loading={loading}
        disabled={!lexicon}
      >
        Export {lexicon} cards
      </Button>
    </>
  );
};

export default ExportCards;
