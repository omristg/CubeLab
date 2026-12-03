import { useEffect, useRef, useState } from 'react'
import { youtubeEmbed, type LibraryItem } from '../engine/library'
import { getFile } from '../files'

export function Viewer({ item, onClose }: { item: LibraryItem; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [file, setFile] = useState<string>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  useEffect(() => {
    if (item.kind !== 'pdf') return
    let url = ''
    let live = true
    getFile(item.id)
      .then((blob) => {
        if (!live) return
        if (!blob) return setError('This file is not on this device. Edit the item to upload it again.')
        url = URL.createObjectURL(blob)
        setFile(url)
      })
      .catch(() => live && setError('The file could not be read.'))
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [item])
  const src = item.kind === 'youtube' ? youtubeEmbed(item.url) : file
  return (
    <dialog ref={ref} className={`dialog viewer ${item.kind === 'youtube' ? 'video' : ''}`} aria-label={item.title} onClose={onClose}>
      <div className="viewer-body">
        <header className="row between">
          <h2 dir="auto">{item.title}</h2>
          <div className="row">
            {(item.url || file) && <a className="btn" href={item.url || file} target="_blank" rel="noopener noreferrer">Open in new tab</a>}
            <button className="icon" aria-label="Close" onClick={() => ref.current?.close()}>✕</button>
          </div>
        </header>
        {error ? <p className="error">{error}</p> : src && (
          <iframe src={src} title={item.title} allow="fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        )}
      </div>
    </dialog>
  )
}
