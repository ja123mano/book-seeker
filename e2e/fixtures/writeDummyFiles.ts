// Writes the dummy data as files to load into the app by hand:
//   npm run dummy-data
// Then, in the app's side panel, "Restore backup" takes dummy-backup.json and
// "Import Excel" takes dummy-books.xlsx. The dates are counted back from the
// moment the script runs, so run it again on another day for fresh charts.
import { mkdir, writeFile } from 'node:fs/promises'
import writeExcelFile from 'write-excel-file/node'
import { DUMMY_EXCEL_ROWS, dummyBackup } from './dummyData.ts'

const folder = 'dummy-data'
await mkdir(folder, { recursive: true })
await writeFile(`${folder}/dummy-backup.json`, JSON.stringify(dummyBackup(new Date()), null, 2))
await writeExcelFile(DUMMY_EXCEL_ROWS).toFile(`${folder}/dummy-books.xlsx`)
console.log(`Wrote ${folder}/dummy-backup.json and ${folder}/dummy-books.xlsx`)
