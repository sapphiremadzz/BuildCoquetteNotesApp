'use client'

import { useEffect, useRef, useState } from 'react'
import { avatarPrefix, avatarSize } from '@/lib/blushnote'
import { Dialog, Icon, primary, soft } from './notebook-ui'

const center = { zoom: 1, x: 50, y: 50 }
const clamp = (n: number) => Math.max(0, Math.min(100, n))

export default function AvatarCrop({ close, save }: { close: () => void; save: (photo: string) => Promise<void> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const sequence = useRef(0)
  const drag = useRef<{ pointer: number; x: number; y: number; left: number; top: number } | null>(null)
  const [source, setSource] = useState<{ name: string; image: HTMLImageElement }>()
  const [crop, setCrop] = useState(center)
  const [pending, setPending] = useState(false)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => () => { sequence.current++ }, [])

  async function choose(file: File) {
    setError('')
    const current = ++sequence.current
    setReading(false)
    if ((file.type && !['image/jpeg', 'image/png'].includes(file.type)) || (!file.type && !/\.(jpe?g|png)$/i.test(file.name))) {
      setError('Choose a PNG, JPG, or JPEG file.'); return
    }
    if (file.size > 12 * 1024 * 1024) { setError('This photo is too large. Choose an image under 12 MB.'); return }
    setReading(true)
    const url = URL.createObjectURL(file)
    try {
      const image = new window.Image()
      image.src = url
      await image.decode()
      if (image.naturalWidth < 32 || image.naturalHeight < 32 || image.naturalWidth * image.naturalHeight > 50_000_000) {
        if (current === sequence.current) setError('Choose a photo at least 32 × 32 pixels and under 50 megapixels.')
        return
      }
      if (current === sequence.current) { setSource({ name: file.name, image }); setCrop(center) }
    } catch {
      if (current === sequence.current) setError('This photo could not be opened. Try another image.')
    } finally {
      URL.revokeObjectURL(url)
      if (current === sequence.current) setReading(false)
    }
  }

  const cropSide = source ? Math.min(source.image.naturalWidth, source.image.naturalHeight) / crop.zoom : 0
  const limitX = source ? source.image.naturalWidth - cropSide : 0
  const limitY = source ? source.image.naturalHeight - cropSide : 0
  function paint(node: HTMLCanvasElement) {
    const context = node.getContext('2d')
    if (!source || !context) return false
    context.clearRect(0, 0, avatarSize, avatarSize)
    context.drawImage(source.image, limitX * crop.x / 100, limitY * crop.y / 100, cropSide, cropSide, 0, 0, avatarSize, avatarSize)
    return true
  }
  useEffect(() => { if (canvas.current) paint(canvas.current) })

  async function submit() {
    if (!canvas.current || !paint(canvas.current)) { setError('Choose a photo to crop first.'); return }
    setPending(true); setError('')
    try {
      const photo = canvas.current.toDataURL('image/png')
      if (!photo.startsWith(avatarPrefix)) throw new Error('The photo could not be prepared. Try a different image.')
      await save(photo)
      close()
    } catch (e) { setError(e instanceof Error ? e.message : 'The photo could not be saved.') }
    finally { setPending(false) }
  }

  return <Dialog title="Edit profile photo" onClose={() => { if (!pending) close() }}>
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-muted" id="avatar-photo-help">Choose a PNG or JPG (JPEG), up to 12 MB. Only the cropped image is saved to your private profile.</p>
      <label className={`${soft} relative w-fit focus-within:ring-2 focus-within:ring-roseink focus-within:ring-offset-2`}>
        <Icon name="photo" />{source ? 'Choose another photo' : 'Choose photo'}
        <input className="sr-only" aria-label="Choose profile photo" aria-describedby="avatar-photo-help" type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" disabled={pending} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void choose(file) }} />
      </label>
      {reading && <p role="status" className="text-sm text-muted">Opening photo…</p>}
      {source && <div className="rounded-2xl border border-line bg-paper p-4">
        <p className="mb-3 break-all text-center text-sm font-semibold">{source.name}</p>
        <canvas ref={canvas} width={avatarSize} height={avatarSize} role="img" aria-label="Cropped profile photo preview" className={`mx-auto block aspect-square w-full max-w-44 touch-none rounded-full bg-soft object-cover ring-2 ring-roseink/25 ${pending ? '' : 'cursor-grab active:cursor-grabbing'}`}
          onPointerDown={e => { if (pending || e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { pointer: e.pointerId, x: crop.x, y: crop.y, left: e.clientX, top: e.clientY } }}
          onPointerMove={e => {
            const start = drag.current
            if (!start || start.pointer !== e.pointerId) return
            const scale = cropSide / e.currentTarget.getBoundingClientRect().width
            setCrop(c => ({ ...c, x: limitX > 0 ? clamp(start.x - (e.clientX - start.left) * scale / limitX * 100) : c.x, y: limitY > 0 ? clamp(start.y - (e.clientY - start.top) * scale / limitY * 100) : c.y }))
          }}
          onLostPointerCapture={() => { drag.current = null }}
        />
        <p className="mt-3 text-center text-sm text-muted">Drag the photo or use the sliders to reposition it.</p>
        <fieldset disabled={pending} className="mt-3">
          {([{ key: 'zoom', label: 'Zoom', min: 1, max: 3, step: .05 }, { key: 'x', label: 'Horizontal position', min: 0, max: 100, step: 1 }, { key: 'y', label: 'Vertical position', min: 0, max: 100, step: 1 }] as const).map(({ key, label, min, max, step }) => {
            const disabled = key === 'x' ? limitX < 1 : key === 'y' ? limitY < 1 : false
            return <label key={key} className="block text-sm font-medium">{label}<input type="range" className="block h-11 w-full accent-rosebutton disabled:opacity-45" min={min} max={max} step={step} value={crop[key]} disabled={disabled} onChange={e => setCrop(c => ({ ...c, [key]: e.target.valueAsNumber }))} /></label>
          })}
          <button className={soft} onClick={() => setCrop(center)}>Reset crop</button>
        </fieldset>
      </div>}
      {error && <p role="alert" className="rounded-xl bg-soft p-3 text-sm text-roseink">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4"><button className={soft} disabled={pending} onClick={close}>Cancel</button><button className={primary} disabled={pending || reading || !source} onClick={() => void submit()}><Icon name="check" />{pending ? 'Saving…' : 'Save photo'}</button></div>
    </div>
  </Dialog>
}
