import { crc32, deflateSync, inflateSync } from 'node:zlib'
import { avatarDataLimit, avatarPrefix, avatarSize } from './blushnote'

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

function chunk(name: string, data: Buffer) {
  const out = Buffer.alloc(data.length + 12)
  out.writeUInt32BE(data.length)
  out.write(name, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4)
  return out
}

// Save only a small, metadata-free crop on the private profile, not the
// original device image. Verify the raster and rebuild its PNG container.
export function normalizeAvatarThumbnail(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > avatarDataLimit || !value.startsWith(avatarPrefix)) return
  const encoded = value.slice(avatarPrefix.length)
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) return
  const png = Buffer.from(encoded, 'base64')
  if (!png.subarray(0, 8).equals(signature)) return
  let header: Buffer | undefined
  const compressed: Buffer[] = []
  let ended = false
  for (let offset = 8; offset + 12 <= png.length;) {
    const length = png.readUInt32BE(offset)
    const end = offset + 12 + length
    if (end > png.length) return
    const type = png.toString('ascii', offset + 4, offset + 8)
    const data = png.subarray(offset + 8, end - 4)
    if (crc32(png.subarray(offset + 4, end - 4)) !== png.readUInt32BE(end - 4)) return
    if (type === 'IHDR') {
      if (offset !== 8 || length !== 13 || data.readUInt32BE(0) !== avatarSize || data.readUInt32BE(4) !== avatarSize) return
      if (data[8] !== 8 || ![2, 6].includes(data[9]) || data[10] || data[11] || data[12]) return
      header = data
    } else if (!header) return
    else if (type === 'IDAT') compressed.push(data)
    else if (type === 'IEND') {
      ended = length === 0 && end === png.length
      break
    }
    offset = end
  }
  if (!header || !ended || !compressed.length) return
  const stride = avatarSize * (header[9] === 6 ? 4 : 3) + 1
  try {
    const pixels = inflateSync(Buffer.concat(compressed), { maxOutputLength: stride * avatarSize })
    if (pixels.length !== stride * avatarSize) return
    for (let row = 0; row < avatarSize; row++) if (pixels[row * stride] > 4) return
    return avatarPrefix + Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]).toString('base64')
  } catch {
    return
  }
}
