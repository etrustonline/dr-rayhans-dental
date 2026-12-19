import { useRef } from 'react'
import { Icon } from './Illustrations'

// Two ways to add reports: the phone camera (one photo at a time), or files from the phone or
// computer (photos and PDFs, several at once).
export default function ReportPicker({ onFiles, busy = false, progress = '', bn = true }) {
  const cam = useRef(null)
  const files = useRef(null)
  const pick = (e) => { const list = [...(e.target.files || [])]; e.target.value = ''; if (list.length) onFiles(list) }
  return (
    <div className="report-pick">
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={pick} data-testid="report-camera" />
      <input ref={files} type="file" accept="image/*,application/pdf" multiple hidden onChange={pick} data-testid="report-files" />
      <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => cam.current?.click()}><Icon name="camera" size={16} /> {bn ? 'ছবি তুলুন' : 'Take photo'}</button>
      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => files.current?.click()}><Icon name="upload" size={16} /> {bn ? 'ফাইল দিন (একসাথে অনেক)' : 'Choose files'}</button>
      {busy && <small className="report-progress" role="status">{progress || (bn ? 'সেভ হচ্ছে…' : 'Saving…')}</small>}
    </div>
  )
}

// Uploads one by one so a bad file does not stop the rest. Returns what went in and what failed.
export async function uploadEach(files, send, onProgress) {
  const done = [], failed = []
  for (let i = 0; i < files.length; i++) {
    onProgress?.(i + 1, files.length)
    try { done.push(await send(files[i])) } catch (ex) { failed.push({ name: files[i].name, error: ex.message }) }
  }
  return { done, failed }
}
