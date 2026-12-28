import React, { useCallback, useContext, useState } from "react";
import { Button, Checkbox, Divider, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import dayjs from "dayjs";
import { AppContext } from "./app_context";

const UTF8_BOM = new Uint8Array([0xef, 0xbb, 0xbf]);

const downloadCsv = (pages: Uint8Array[], filename: string) => {
  // Without a byte order mark, Excel garbles letters like Ń. Leave it out when
  // there are none, as it trips up some scripts.
  const parts = pages.some((page) => page.some((b) => b > 127))
    ? [UTF8_BOM, ...pages]
    : pages;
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
  const [includeReviewHistory, setIncludeReviewHistory] = useState(false);

  const exportCards = useCallback(async () => {
    if (!wordVaultClient || !lexicon) {
      return;
    }
    try {
      setLoading(true);
      const pages: Uint8Array[] = [];
      let numCards = 0;
      let pageToken = "";
      do {
        const resp = await wordVaultClient.exportCards({
          lexicon,
          includeReviewHistory,
          pageToken,
        });
        pages.push(resp.csv);
        numCards += resp.numCards;
        pageToken = resp.nextPageToken;
      } while (pageToken !== "");
      if (numCards === 0) {
        notifications.show({
          color: "yellow",
          message: `You have no ${lexicon} cards to export.`,
        });
        return;
      }
      downloadCsv(
        pages,
        `wordvault-${lexicon}${includeReviewHistory ? "-with-history" : ""}-${dayjs().format("YYYY-MM-DD")}.csv`,
      );
      notifications.show({
        color: "green",
        message: `Exported ${numCards} ${numCards === 1 ? "card" : "cards"}.`,
      });
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: String(e) });
    } finally {
      setLoading(false);
    }
  }, [wordVaultClient, lexicon, includeReviewHistory]);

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
      <Checkbox
        mt="md"
        label="Include full review history"
        description="Adds a review_history column listing every time you reviewed each card: when, how you rated it, and how it was scheduled. It's in JSON format, meant for backups and for analyzing with scripts. It's hard to read in a spreadsheet and makes the file much larger, so leave this off if you just want a list of your cards."
        checked={includeReviewHistory}
        onChange={(e) => setIncludeReviewHistory(e.currentTarget.checked)}
        disabled={loading}
      />
      <Button
        variant="light"
        mt="md"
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
