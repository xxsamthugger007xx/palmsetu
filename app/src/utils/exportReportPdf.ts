import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { matchingApi } from '../services/matchingApi';

/** A4 at 96 dpi - matches the 210 x 297 mm pages the server lays the report out on. */
const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

/**
 * Turns a finished compatibility report into a PDF the user can keep.
 * On a phone it writes the PDF file and opens the share sheet (save to
 * Files / Drive, WhatsApp, email...); on the web it opens the browser's
 * print dialog, which has "Save as PDF".
 */
export async function exportReportPdf(reportId: string): Promise<void> {
  const doc = await matchingApi.getReportDocument(reportId);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html: doc.html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html: doc.html, width: A4_WIDTH, height: A4_HEIGHT });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: doc.filename, UTI: 'com.adobe.pdf' });
  }
}
