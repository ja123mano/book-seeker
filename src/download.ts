/** Hands a file made in the app to the browser, which saves it as a download. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // Not revoked at once: the download reads the address after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Today's date in local time as YYYY-MM-DD, for file names. */
export function fileDate(now: Date) {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}
