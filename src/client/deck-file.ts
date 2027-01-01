import pptxgen from 'pptxgenjs'
import type { Slide } from '../lib/deck.ts'

// A page of 13.33 x 7.5 inches.
const WIDE = 13.33
const LEFT = 0.8
const FONT = 'Arial'

const dataOf = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

/** Make the PowerPoint file, and start its download. */
export async function makeDeck(
  slides: Slide[],
  company: string,
  author: string,
  picture: File | null,
) {
  const deck = new pptxgen()
  deck.layout = 'LAYOUT_WIDE'
  deck.title = `For ${company}`
  // The name of the package does not go into the Student's file.
  deck.author = author
  deck.company = ''
  deck.subject = ''
  const image = picture && { data: await dataOf(picture), file: await createImageBitmap(picture) }

  slides.forEach(({ title, lines }, n) => {
    const slide = deck.addSlide()
    const withImage = n === 0 && image
    const width = withImage ? 5.6 : WIDE - 2 * LEFT
    slide.addShape('rect', { x: 0, y: 0.5, w: WIDE, h: 0.14, fill: { color: '000000' } })
    slide.addText(title, {
      x: LEFT,
      y: 1,
      w: width,
      h: 2.2,
      fontFace: FONT,
      fontSize: n === 0 ? 36 : 32,
      bold: true,
      valign: 'top',
      // The first slide says the Hook, so it has the mark.
      ...(n === 0 && { highlight: 'FFC21A' }),
    })
    slide.addText(
      lines.map(line => ({ text: line, options: { breakLine: true } })),
      { x: LEFT, y: 3.4, w: width, h: 3.4, fontFace: FONT, fontSize: 22, valign: 'top' },
    )
    if (withImage) {
      const room = { w: WIDE - LEFT - 7, h: 5.8 }
      const scale = Math.min(room.w / image.file.width, room.h / image.file.height)
      const [w, h] = [image.file.width * scale, image.file.height * scale]
      slide.addImage({ data: image.data, x: 7 + (room.w - w) / 2, y: 1 + (room.h - h) / 2, w, h })
    }
  })
  // The package can start the download too, but its link has a style that our policy blocks.
  const file = (await deck.write({ outputType: 'blob', compression: true })) as Blob
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = `For ${company}.pptx`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
