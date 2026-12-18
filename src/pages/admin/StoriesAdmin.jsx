import { useEffect, useState } from 'react'
import { db } from '../../lib/db'
import { SERVICES, SERVICE_LABELS as SVC_LABEL } from '../../lib/clinic'
import { fmtDate } from '../../lib/slots'
import { BeforeAfter, Spinner, Toast } from '../../components/ui'
import { Icon } from '../../components/Illustrations'
import { Modal } from './Patients'


function ImagePick({ label, url, onFile, busy }) {
  return (
    <label className="img-pick">
      <span>{label}</span>
      <div className="img-box">
        {url ? <img src={url} alt="" /> : <div className="img-empty"><Icon name="image" size={34} /><small>Click to upload</small></div>}
        {busy && <div className="img-busy">Uploading…</div>}
      </div>
      <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
    </label>
  )
}

function StoryForm({ initial, onSaved, onCancel }) {
  const [s, setS] = useState({ title: '', body: '', category: '', before_url: '', after_url: '', published: true, is_sample: false, ...initial })
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const upload = (k) => async (file) => {
    setBusy(k); setErr('')
    try { setS((x) => ({ ...x, [k]: '' })); const url = await db.uploadImage(file, 'stories'); setS((x) => ({ ...x, [k]: url })) } catch (e) { setErr(e.message) } finally { setBusy('') }
  }
  const save = async (e) => {
    e.preventDefault()
    if (!s.before_url || !s.after_url) return setErr('Upload both the before and the after photo.')
    setBusy('save')
    try { onSaved(await db.saveStory({ ...s, is_sample: false })) } catch (ex) { setErr(ex.message) } finally { setBusy('') }
  }
  return (
    <form className="form-grid" onSubmit={save}>
      <div className="full-col img-pair">
        <ImagePick label="Before" url={s.before_url} onFile={upload('before_url')} busy={busy === 'before_url'} />
        <ImagePick label="After" url={s.after_url} onFile={upload('after_url')} busy={busy === 'after_url'} />
      </div>
      <p className="full-col muted sm">Tip: take both photos from the same angle and distance. Get the patient’s permission before publishing their photos.</p>
      <label className="span2">Title *<input value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} required placeholder="e.g. Smile makeover with scaling & whitening" /></label>
      <label className="span2">Treatment
        <select value={s.category} onChange={(e) => setS({ ...s, category: e.target.value })}>
          <option value="">—</option>
          {SERVICES.map((x) => <option key={x.key} value={x.key}>{SVC_LABEL[x.key]}</option>)}
        </select>
      </label>
      <label className="full-col">Story (Bangla or English)<textarea rows={5} value={s.body} onChange={(e) => setS({ ...s, body: e.target.value })} placeholder="What was the problem, what treatment was done, how many visits…" /></label>
      <label className="check full-col"><input type="checkbox" checked={s.published} onChange={(e) => setS({ ...s, published: e.target.checked })} /> Show on the website</label>
      {err && <div className="err full-col">{err}</div>}
      <div className="full-col row-gap">
        <button className="btn btn-primary" disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export default function StoriesAdmin() {
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)
  const [msg, setMsg] = useState('')
  const load = () => db.listStories({ all: true }).then(setRows)
  useEffect(() => { load() }, [])
  const del = async (s) => {
    if (!window.confirm(`Delete “${s.title}”? This cannot be undone.`)) return
    await db.deleteStory(s.id); setMsg('Deleted'); load()
  }
  const toggle = async (s) => { await db.saveStory({ id: s.id, published: !s.published }); load() }
  return (
    <div>
      <div className="title-row">
        <h1 className="admin-h1">Before / After stories</h1>
        <button className="btn btn-primary" onClick={() => setEdit({})}><Icon name="plus" size={18} /> New story</button>
      </div>
      <p className="muted">Upload a before and an after photo — they appear on the website with a drag slider. Items marked “Sample” are illustrations; replace or unpublish them once you have real cases.</p>
      {!rows ? <Spinner label="Loading…" /> : (
        <div className="story-admin-grid">
          {rows.map((s) => (
            <div key={s.id} className={`panel story-admin ${s.published ? '' : 'dim'}`}>
              <BeforeAfter before={s.before_url} after={s.after_url} alt={s.title} />
              <div className="story-meta">
                {s.is_sample && <span className="pill pill-warn">Sample</span>}
                <span className={`pill ${s.published ? 'pill-ok' : ''}`}>{s.published ? 'Published' : 'Hidden'}</span>
                <small className="muted">{fmtDate(s.created_at)}</small>
              </div>
              <b>{s.title}</b>
              <div className="row-gap">
                <button className="btn btn-ghost btn-sm" onClick={() => setEdit(s)}><Icon name="edit" size={16} /> Edit</button>
                <button className="btn btn-ghost btn-sm" onClick={() => toggle(s)}>{s.published ? 'Hide' : 'Publish'}</button>
                <button className="btn btn-ghost btn-sm danger" aria-label="মুছুন" title="মুছুন" onClick={() => del(s)}><Icon name="trash" size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && (
        <Modal title={edit.id ? 'Edit story' : 'New before / after story'} onClose={() => setEdit(null)}>
          <StoryForm initial={edit} onSaved={() => { setEdit(null); setMsg('Saved'); load() }} onCancel={() => setEdit(null)} />
        </Modal>
      )}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}
