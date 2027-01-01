import { expect, test } from 'vitest'
import { findTraps, type Trap } from '../../src/lib/traps.ts'

/** The signs in a posting of an invented company. */
const signs = (lines: string[], company = 'Quillbase') =>
  findTraps(lines, company).map(({ trap }) => trap)

const traps: [Trap, string][] = [
  ['fee', 'Registration fee: Rs. 499'],
  ['fee', 'No experience needed, pay a refundable security deposit of ₹2000.'],
  ['fee', 'You have to pay 1500 before the training starts.'],
  ['fee', 'Selected students complete a paid training first, then get the internship.'],
  ['fee', 'The application fee is not refundable.'],
  ['fee', 'Kindly pay the certificate charges to confirm your seat.'],
  ['chat', 'Send your resume on WhatsApp.'],
  ['chat', 'Interested students can DM us on Telegram @quill_hr'],
  ['chat', 'WhatsApp: +91 90000 00000'],
  ['chat', 'Apply here: https://wa.me/919000000000'],
  ['comment', "Comment 'interested' and we will send the link."],
  ['comment', 'Like this post and follow our page to apply.'],
  ['comment', 'Comment below with your email.'],
  ['mail', 'Send your CV to quillbase.hr@gmail.com'],
  ['mail', 'Mail us at careers.quill@yahoo.co.in.'],
  ['unpaid', 'Stipend: certificate and letter of recommendation'],
  ['unpaid', 'This is an unpaid internship. You get a certificate.'],
  ['unpaid', 'You get exposure instead of a stipend.'],
]

test.each(traps)('%s: %s', (trap, line) => {
  expect(findTraps([line], 'Quillbase')).toEqual([{ trap, line, text: expect.any(String) }])
})

test.each([
  'We never ask for a fee.',
  'We will never ask you to pay any registration fee.',
  'There is no registration or training fee.',
  'Registration is free.',
  'Application fee: nil',
  'We pay for your certification fee.',
  'Training fees are covered by us.',
  'The registration fee is waived for all students.',
  'We pay Rs 15000 a month to interns who join.',
  'We offer a paid internship with paid training.',
  'You will pay close attention to detail.',
  'Join our WhatsApp integration team.',
  'You will build Telegram bots for our product.',
  'Apply on our site. We also share news on WhatsApp.',
  'Leave clear comments in your code.',
  'Follow our coding rules to apply them in reviews.',
  'Write to careers@quillbase.dev',
  'Beware: we never write to you from a gmail.com address like quill@gmail.com',
  'Stipend: ₹15,000 a month, and a certificate at the end.',
  'This is not an unpaid internship, and you get a certificate.',
  'The work gives you real exposure to production systems.',
])('an honest line gives no sign: %s', line => {
  expect(signs([line])).toEqual([])
})

test('a chat number next to an email address or an apply page is not the only way', () => {
  expect(signs(['WhatsApp us: +91 90000 00000', 'Or write to jobs@quillbase.dev'])).toEqual([])
  expect(signs(['Send your CV on WhatsApp.', 'Apply: https://quillbase.dev/jobs/4'])).toEqual([])
  expect(findTraps(['Send your CV on WhatsApp.'], 'Quillbase', { hasPage: true })).toEqual([])
})

test('a posting that hides or does not give the company name gets a sign', () => {
  const hidden = 'A fast growing startup needs interns.'
  expect(findTraps([hidden], '')).toEqual([
    { trap: 'company', line: hidden, text: expect.any(String) },
  ])
  expect(findTraps(['We need interns. Apply soon.'], '')).toEqual([
    { trap: 'company', line: null, text: expect.any(String) },
  ])
})

test.each([
  'Quillbase is hiring interns.',
  'Company: quillbase',
  'Intern at Quillbase Labs',
  'Write to careers@quillbase.dev',
  'Apply: https://quillbase.dev/careers',
])('a posting that names its company gets no sign: %s', line => {
  expect(signs([line], '')).toEqual([])
})

test('a chat app or a form is not the name of a company', () => {
  expect(signs(['Join our WhatsApp group.', 'Apply: https://forms.gle/abc'], '')).toContain(
    'company',
  )
})

test('each kind of sign comes once, with the first line that shows it', () => {
  const found = findTraps(
    ['Registration fee: Rs 99', 'Training fee: Rs 500', 'Send your CV to q@gmail.com'],
    'Quillbase',
  )
  expect(found.map(({ trap, line }) => [trap, line])).toEqual([
    ['fee', 'Registration fee: Rs 99'],
    ['mail', 'Send your CV to q@gmail.com'],
  ])
})
