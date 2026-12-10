/** The words of the Sale Sheet screen's get flow. Plain words, US spelling, no dashes. */
export const SHEET_FILE_NAME = 'Sale_Sheet_blank.xlsx';

export const SHEET_COPY = {
  intro: 'Type a whole sale at a keyboard. Fill in a blank Sale Sheet with Google Sheets or Excel, one lot per row. Then bring it back here and the app builds the lots in order.',
  template: 'The app makes the blank Sale Sheet for you, so you do not need a file of your own. Already keep a spreadsheet? It loads too, if it has a row of headings that includes Item name and Price. Save it as an .xlsx or .csv file.',
  stepsTitle: 'How to get it',
  steps: [
    'Tap Get a blank Sale Sheet.',
    'Your phone opens its share panel. That panel is how the sheet gets saved. Choose Drive, pick a folder, and save.',
    'Open the file from Google Drive in Google Sheets and fill it in.',
    'Come back here and tap Import a filled Sale Sheet.',
  ],
  photos: 'Photos stay on the phone. After import, each lot waits for its photo.',
  get: 'Get a blank Sale Sheet',
  getting: 'Getting the sheet ready',
  afterShare: `The share panel closed. If you chose Drive, ${SHEET_FILE_NAME} is in the Drive folder you picked. Open it there in Google Sheets and fill it in. If you did not save it, tap Get a blank Sale Sheet again.`,
  failed: 'The blank sheet could not be made. Nothing was lost. Try once more.',
};
