import { expect, test } from 'vitest'
import { readFacts } from '../../src/lib/facts.ts'
import type { Facts } from '../../src/lib/opening.ts'

// Every sentence here is invented. The first line of a Posting is its title.
const TITLE = 'Software Intern'
const read = <K extends keyof Facts>(field: K, ...lines: string[]) =>
  readFacts([TITLE, ...lines])[field]?.value

type Cases<T> = [line: string, value: T | undefined][]
const each = <K extends keyof Facts>(field: K, cases: Cases<NonNullable<Facts[K]>['value']>) =>
  test.each(cases)(`${field}: %s`, (line, value) => {
    expect(read(field, line)).toEqual(value)
  })

each('students', [
  ['Bachelor student in computing or a close subject.', true],
  ['Enrolled as a full-time student at an accredited institution.', true],
  ['Students in all years are welcome.', true],
  ['This opportunity is for students only.', true],
  ['Who you are: a student or recent graduate.', true],
  ['Currently in college and keen on anything technical.', true],
  ['Anyone pursuing graduation in any stream.', true],
  ['B.Tech 2nd year onwards can apply.', true],
  ['We partner with students and teachers across India.', undefined],
  ['You will teach university students how to code.', undefined],
  ['Enrolled as a full-time student at an accredited institution.', true],
  ['Students in all years are welcome.', true],
  ['This opportunity is for students only.', true],
  ['Who you are: a student or recent graduate.', true],
  ['Currently in college and keen on anything technical.', true],
  ['Anyone pursuing graduation in any stream.', true],
  ['B.Tech 2nd year onwards can apply.', true],
  ['We partner with students and teachers across India.', undefined],
  ['You will teach university students how to code.', undefined],
  ['You are currently pursuing a B.Tech in Computer Science.', true],
  ["Currently enrolled in a bachelor's program in India.", true],
  ['Currently studying Software Engineering or a close subject.', true],
  ['Applicants must return to school after the internship.', true],
  ['We are looking for college students who love to build.', true],
  ['We are hiring a motivated undergraduate for the summer.', true],
  ['This internship is open to students in any branch.', true],
  ['Students from any engineering branch can apply.', true],
  ['You are studying mathematics at a university.', true],
  ['You are a student with a strong interest in compilers.', true],
  ['B.E and B.Tech students with good basics.', true],
  ['Must be able to keep your student status during the program.', true],
  ['Graduating in December 2027 from a computer science program.', true],
  ['A fresh graduate or a current student in a science subject.', true],
  ["Applicants must have completed their bachelor's degree.", false],
  ['This role is for recent graduates only.', false],
  ['You should have already graduated before you join.', false],
  ['This position is not open to current students.', false],
  ['We hire curious students of life.', undefined],
  ['Our app helps college students find a flat.', undefined],
  ['We build tools for students studying for exams.', undefined],
  ['Join the student success team.', undefined],
  ['You will look after student data with care.', undefined],
  ['We are seeking people who want to teach students.', undefined],
  ['We are currently pursuing new engineering markets.', undefined],
  ["A bachelor's degree in computer science is required.", undefined],
  ['You must have completed two semesters of programming.', undefined],
  ['Are you currently pursuing a degree', undefined],
  ['Do you study at a university? We want to hear from you?', undefined],
])

test('a line for students and a line against them together state nothing', () => {
  expect(read('students', 'Open to current students.', 'Recent graduates only.')).toBeUndefined()
})

each('batch', [
  ['Expected to complete your degree by June 2028.', [2000, 2028]],
  ['Our graduation rate rose in 2026.', undefined],
  ['We graduated 500 people from our bootcamp in 2025.', undefined],
  ['Expected to complete your degree by June 2028.', [2000, 2028]],
  ['Our graduation rate rose in 2026.', undefined],
  ['We graduated 500 people from our bootcamp in 2025.', undefined],
  ['Only the 2027 batch may apply.', [2027, 2027]],
  ['Open to 2027 and 2028 batches.', [2027, 2028]],
  ['Batch: 2026/27', [2026, 2027]],
  ['Class of 2028 or later.', [2028, 2099]],
  ['You are graduating in 2027+.', [2027, 2099]],
  ['Graduating between December 2027 and June 2029.', [2027, 2029]],
  ['Your graduation date is no later than June 2028.', [2000, 2028]],
  ['You expect to graduate before May 2029.', [2000, 2029]],
  ['2025 passouts can also apply.', [2025, 2025]],
  ['Year of passing: 2027', [2027, 2027]],
  ["Expected graduation: May '28", [2028, 2028]],
  ['Our 2027 batch of interns will build real tools.', undefined],
  ['We have run batch jobs in this system since 2021.', undefined],
  ['Summer 2027 Graduate Program', undefined],
  ['2025 graduates are not eligible.', undefined],
  ['Applications close in January 2027. Graduation gifts for all.', undefined],
  ['Preferably graduating in 2027.', undefined],
])

each('year', [
  ['Completed your first year of college.', [2, 5]],
  ['Freshman and sophomore students are encouraged to apply.', [1, 2]],
  ['5th semester or above.', [3, 5]],
  ['Our company is in its third year of rapid growth.', undefined],
  ['Completed your first year of college.', [2, 5]],
  ['Freshman and sophomore students are encouraged to apply.', [1, 2]],
  ['5th semester or above.', [3, 5]],
  ['Our company is in its third year of rapid growth.', undefined],
  ['Open to 3rd and 4th year students.', [3, 4]],
  ['Only pre-final year students.', [3, 3]],
  ['Students in their second year or above.', [2, 5]],
  ['2nd year onwards students may apply.', [2, 5]],
  ['We welcome sophomores and juniors.', [2, 3]],
  ['You are a rising senior.', [4, 4]],
  ["You are in the final year of your bachelor's.", [4, 4]],
  ['You have completed at least two years of your degree.', [3, 5]],
  ['Senior engineers will mentor you as a junior developer.', undefined],
  ['In your first year at the company you will learn a lot.', undefined],
  ["Final year of a master's degree.", undefined],
])

each('degree', [
  ['This internship is for PhD candidates.', 'phd'],
  ['Graduate students only.', 'master'],
  ['MBA students only.', 'master'],
  ['Integrated M.Tech students can apply.', undefined],
  ['This internship is for PhD candidates.', 'phd'],
  ['Graduate students only.', 'master'],
  ['MBA students only.', 'master'],
  ['Integrated M.Tech students can apply.', undefined],
  ['You are currently pursuing a PhD in machine learning.', 'phd'],
  ["Must be enrolled in a Master's program.", 'master'],
  ['Open to MS and PhD students.', 'master'],
  ['M.Tech students only.', 'master'],
  ["Currently pursuing a Bachelor's, Master's or PhD degree.", undefined],
  ['Currently pursuing a BE or MS in computing.', undefined],
  ['PhD students preferred.', undefined],
  ['You will be mentored by PhD researchers.', undefined],
  ['We are looking for interns to work with our PhD team.', undefined],
  ['Our founder has a PhD in physics.', undefined],
  ['Skilled in MS Office and seeking to learn.', undefined],
])

test('a title can state the degree, and a line for a bachelor beats it', () => {
  expect(readFacts(['PhD Research Intern']).degree?.value).toBe('phd')
  expect(readFacts(['Scrum Master Intern']).degree).toBeUndefined()
  const lines = ['(MS/PhD) Research Intern', "Students pursuing a bachelor's degree are welcome."]
  expect(readFacts(lines).degree).toBeUndefined()
})

each('experience', [
  ['3+ years in backend development required.', 3],
  ['5+ yrs exp in Java.', 5],
  ['You have 2+ years of hands-on experience.', 2],
  ['Work experience of at least 3 years.', 3],
  ['In 2 years, this experience will set you apart.', undefined],
  ['A 4 years degree is required.', undefined],
  ['3+ years in backend development required.', 3],
  ['5+ yrs exp in Java.', 5],
  ['You have 2+ years of hands-on experience.', 2],
  ['Work experience of at least 3 years.', 3],
  ['In 2 years, this experience will set you apart.', undefined],
  ['A 4 years degree is required.', undefined],
  ['2+ years of experience with React.', 2],
  ['Minimum 1 year of experience required.', 1],
  ['At least two years of professional experience.', 2],
  ['1-3 years experience', 1],
  ['Experience: 2 to 4 years', 2],
  ['Experience: 0-1 years', undefined],
  ['0 to 2 years of experience.', undefined],
  ['Up to 2 years of experience.', undefined],
  ['6 months of experience with Go.', undefined],
  ['Preferred: 2 years of experience.', undefined],
  ['2 years of experience is a plus.', undefined],
  ['Our team has 8 years of experience in payments.', undefined],
  ['Acme has over 9 years of experience in shipping.', undefined],
  ['For 40 years our experience has set us apart.', undefined],
  ['You will gain 2 years worth of experience in one summer.', undefined],
  ['No experience is required.', undefined],
])

test('a heading makes the lines under it nice to have, until the next heading', () => {
  const lines = ['Nice to have', '3 years of experience with Rust']
  expect(read('experience', ...lines)).toBeUndefined()
  expect(read('experience', ...lines, 'Requirements', '2 years of experience with C')).toBe(2)
})

each('college', [
  ['Only students from tier-1 colleges.', true],
  ['Open to students of IIT, NIT and IIIT only.', true],
  ['Candidates from premier institutes.', true],
  ['Open to students at Northfield University.', true],
  ['For students of the University of Wexham.', true],
  ['Our founders are IIT alumni.', undefined],
  ['Students from any university may apply.', undefined],
  ['Students at an accredited University.', undefined],
  ['Students learn from small bits of code.', undefined],
  ['Students from tier 1 colleges preferred.', undefined],
])

each('permit', [
  ['Visa support is provided for staff, but not for interns.', undefined],
  ['Visa sponsorship: No', 'needed'],
  ['Visa sponsorship: Yes', 'helped'],
  ['We are happy to sponsor your visa.', 'helped'],
  ['Sponsorship for employment visa status is not available.', 'needed'],
  ['Applicants who need sponsorship will not be considered.', 'needed'],
  ['Only candidates with existing work rights in Australia.', 'needed'],
  ['Applicants must hold EU citizenship or a residence permit.', 'needed'],
  ['U.S. citizens and permanent residents only.', 'needed'],
  ['We provide support for Visa and Mastercard payments.', undefined],
  ['Candidates must be based in India.', undefined],
  ['Visa sponsorship: No', 'needed'],
  ['Visa sponsorship: Yes', 'helped'],
  ['We are happy to sponsor your visa.', 'helped'],
  ['Sponsorship for employment visa status is not available.', 'needed'],
  ['Applicants who need sponsorship will not be considered.', 'needed'],
  ['Only candidates with existing work rights in Australia.', 'needed'],
  ['Applicants must hold EU citizenship or a residence permit.', 'needed'],
  ['U.S. citizens and permanent residents only.', 'needed'],
  ['We provide support for Visa and Mastercard payments.', undefined],
  ['Candidates must be based in India.', undefined],
  ['You must be legally authorized to work in the United States.', 'needed'],
  ['We cannot sponsor visas for this internship.', 'needed'],
  ['Sponsorship is not available for this position.', 'needed'],
  ['You need to work without visa sponsorship.', 'needed'],
  ['You must have the right to work in the Netherlands.', 'needed'],
  ['A valid work permit is required.', 'needed'],
  ['Must be a U.S. citizen; a clearance may be required.', 'needed'],
  ['We sponsor visas for interns.', 'helped'],
  ['Visa sponsorship is available.', 'helped'],
  ['We will arrange your work permit.', 'helped'],
  ['Visa and travel support will be provided.', 'helped'],
  ['We do sponsor visas, but not for every role.', undefined],
  ['Visa sponsorship may be available.', undefined],
  ['Will you need a visa?', undefined],
  ['Are you authorized to work in India', undefined],
  ['We are an equal opportunity employer and do not discriminate on visa status.', undefined],
  ['Work from anywhere, no visa required.', undefined],
  ['International students on CPT are welcome and authorized to work.', undefined],
  ['Students without a work permit have an earlier closing date.', undefined],
  ['We offer sponsorship for conference talks.', undefined],
])

test('a refusal to sponsor beats a line that offers help', () => {
  expect(read('permit', 'Visa support is provided.', 'U.S. citizenship is required.')).toBe(
    'needed',
  )
})

each('hours', [
  ['You can work full-time after graduation.', undefined],
  ['Top interns are offered a chance to work full-time.', undefined],
  ['Full-time, 6 months', [40, 40]],
  ['Internship Type: Full Time', [40, 40]],
  ['Duration: 3 months (Full time)', [40, 40]],
  ['We offer 24 hours of support to customers each week.', undefined],
  ['Our support team works 168 hours a week.', undefined],
  ['Full-time, 6 months', [40, 40]],
  ['Internship Type: Full Time', [40, 40]],
  ['Duration: 3 months (Full time)', [40, 40]],
  ['We offer 24 hours of support to customers each week.', undefined],
  ['Our support team works 168 hours a week.', undefined],
  ['Expect 20-30 hours per week.', [20, 30]],
  ['At least 20 hrs/week.', [20, 20]],
  ['Weekly hours: 25', [25, 25]],
  ['This is a 40-hour work week.', [40, 40]],
  ['This is a full-time internship.', [40, 40]],
  ['Join as a full-time, remote summer intern.', [40, 40]],
  ['Commitment: Full time', [40, 40]],
  ['You can work full-time, and it may convert to a full-time job.', [40, 40]],
  ['This internship is part-time.', [10, 30]],
  ['Job Type: Part-time', [10, 30]],
  ['Part-time, up to 40 hours per week', undefined],
  ['Full-time employees get health insurance.', undefined],
  ['Strong interns may get a full-time offer.', undefined],
  ['Our full-time engineers mentor each intern.', undefined],
  ['Interns can later join us full-time after the program.', undefined],
])

test('a number of hours is more exact than the word full-time', () => {
  expect(read('hours', 'A full-time internship.', 'About 35 hours per week.')).toEqual([35, 35])
})

each('months', [
  ['Tenure: 2 months', [2, 2]],
  ['We have shipped for 18 months.', undefined],
  ['Tenure: 2 months', [2, 2]],
  ['We have shipped for 18 months.', undefined],
  ['Duration: 6 months', [6, 6]],
  ['A 3 to 6 month internship.', [3, 6]],
  ['Minimum 3 months.', [3, 3]],
  ['The program runs for eight weeks.', [2, 2]],
  ['Internship length: 10 weeks', [2, 2]],
  ['This is an 11-week program.', [3, 3]],
  ['Our 16 week co-op.', [4, 4]],
  ['Internship from July to December 2027', [6, 6]],
  ['June 7, 2027 - August 13, 2027', [2, 2]],
  ['Interns work from 14/6/27 to 27/8/27.', [2, 2]],
  ['Your work is reviewed after 3 months of the program.', undefined],
  ['You need 6 months of internship experience.', undefined],
  ['A notice period of 1 month applies to the contract.', undefined],
  ['Duration: [for example 3 months]', undefined],
  ['Applications are open from May to June 2027 for the internship.', undefined],
])

each('starts', [
  ['Joining: January 2027', '2027-01'],
  ['Expected start date is March 2027.', '2027-03'],
  ['Joining: January 2027', '2027-01'],
  ['Expected start date is March 2027.', '2027-03'],
  ['Start date: January 2027', '2027-01'],
  ['The internship starts on 15 June 2027.', '2027-06'],
  ['Join our Summer 2027 internship.', '2027-05'],
  ['2027 Summer Internship', '2027-05'],
  ['Internship from July to December 2027', '2027-07'],
  ['The program runs 6/7/27 - 8/16/27.', '2027-06'],
  ['You are graduating in Summer 2028.', undefined],
  ['The company started in May 2019.', undefined],
  ['Start immediately.', undefined],
])

each('pay', [
  ['€2.000 gross per month', 'paid'],
  ['CHF 2500 monthly', 'paid'],
  ['40 USD per hour', 'paid'],
  ['Compensation: Equity only', undefined],
  ['€2.000 gross per month', 'paid'],
  ['CHF 2500 monthly', 'paid'],
  ['40 USD per hour', 'paid'],
  ['Compensation: Equity only', undefined],
  ['Stipend: ₹25,000 per month', 'paid'],
  ['A stipend of INR 15000 is given.', 'paid'],
  ['This is a paid internship.', 'paid'],
  ['$30/hr', 'paid'],
  ['The hourly rate is €18.', 'paid'],
  ['This is an unpaid internship.', 'unpaid'],
  ['We raised $30M from investors.', undefined],
  ['You get paid time off.', undefined],
  ['Full-time employees receive a competitive salary.', undefined],
  ['A paid role may follow: paid internship after 2 months.', undefined],
])

test('the Proof Line is the line as it stands', () => {
  const line = '  •  Graduating in 2028 (B.Tech)  '
  expect(readFacts([TITLE, line]).batch).toEqual({ value: [2028, 2028], line })
})

test('the place comes from the Source and stays as it is', () => {
  const place = { value: { mode: 'remote' as const, countries: [], cities: [] }, line: 'Remote' }
  expect(readFacts([TITLE], place)).toEqual({ place })
})

// The second round: invented lines in the forms that the unseen half of the test showed.

each('year', [
  ['Allowed students: B. Tech 3rd year, final years, MCA and pass outs.', [3, 4]],
  ['Final year students may join in the first week of June.', [4, 4]],
  ['3rd year or 4th year only.', [3, 4]],
  ['Only for pre-final year.', [3, 3]],
  ['Final year students of Tier II colleges.', [4, 4]],
  ['3rd year students with a CGPA of 7 and below may not apply.', [3, 3]],
  ['Who can apply: pre-final and final year.', [3, 4]],
  ['Eligibility: 2nd/3rd yr only.', [2, 3]],
  ['B.E. III year students.', [3, 3]],
  ['Students of 3rd year may write to us.', [3, 3]],
  ['Open to pre-final yr and final yr students.', [3, 4]],
  ['3rd year CSE students may apply.', [3, 3]],
  ['Currently enrolled as a 3rd-year student or below.', [1, 3]],
  ['Have completed at least the 2nd year of a relevant degree.', [3, 5]],
  ['Pursuing a diploma, in the final semester.', [4, 4]],
  ["Final-year or Master's student in mechanical design.", [4, 4]],
  ["From 3rd year Bachelor up to Master's level.", [3, 5]],
  ['This is for people in their last year.', [4, 4]],
  ['Penultimate or final year ideal, though all years are welcome to apply.', undefined],
  ['All years of study are welcome, also final-year students.', undefined],
  ['We give preference to students in their final year of study.', undefined],
  ['We are especially interested in people in their 3rd or 4th year of university.', undefined],
  ['We mentor students in our first year of operation.', undefined],
  ['In your first year you will mentor students.', undefined],
  ['Students built this in the third year of the company.', undefined],
  ['You return to university for one final semester after the summer.', undefined],
])

each('students', [
  ["What we're looking forPursuing or recently completed a degree in Robotics.", true],
  ['Currently enrolled in Informatics, Computer Science, or a related field.', true],
  ["Active pursuit of a Bachelor's degree in Earth Science.", true],
  [
    'Students, tinkerers, makers and all others with a strong interest in small tools, workflows and experiments can apply.',
    true,
  ],
  ['Students or recent graduates eager to work on real systems.', true],
  ['A graduation date in Fall 2027 or Spring 2028 in a relevant field.', true],
  ['We help students or recent graduates find work.', undefined],
  ['Non-students with a keen interest in tools can apply.', undefined],
  ["Bachelor's degree in Physics.", undefined],
])

each('batch', [
  ['2028 graduate', [2028, 2028]],
  ['2027 grads only.', [2027, 2027]],
  ['YOP: 2027', [2027, 2027]],
  [
    'A current student who will graduate from university between December 2028 and July 2029.',
    [2028, 2029],
  ],
  ['With a graduate date in early to mid 2028.', [2028, 2028]],
  ['A graduation date in Fall 2027 or Spring 2028 in a relevant field.', [2027, 2028]],
  ['2027 Graduate Program', undefined],
])

each('degree', [
  ['Currently pursuing a PhD after completing a Bachelor’s degree.', 'phd'],
  ['Preference will be given to students who are pursuing their MS degree.', undefined],
  ["Pursuit of a master's or PhD degree in a quantitative field.", 'master'],
  [
    "Enrolled in a Bachelor's or Master's program (or holding a completed Bachelor's degree).",
    undefined,
  ],
  ["We prefer students who are pursuing a Master's degree.", undefined],
])

test('a title with PhD or MS is a limit, also when a line speaks of a finished bachelor', () => {
  const title = 'AI Research Intern (PhD/MS)'
  const line = "You hold a Bachelor's degree and are pursuing an MS or PhD."
  expect(readFacts([title, line]).degree?.value).toBe('master')
  expect(readFacts(['Research Intern (MS)']).degree?.value).toBe('master')
  expect(readFacts(['MS Dynamics Intern']).degree).toBeUndefined()
  expect(readFacts(['Intern, MS Power Platform']).degree).toBeUndefined()
})

each('experience', [
  ['Two years in a similar job are a must.', 2],
  ['3 years of backend work is required.', 3],
  ['Two years of college are required.', undefined],
  ['In 2 years you will see why this is required.', undefined],
])

each('college', [
  ['Pursuing a B.Tech / B.E. (or equivalent) from a Tier 1 engineering institute.', true],
])

test('an institute in the title limits the college', () => {
  expect(readFacts(['IIT Delhi - Software Engineering Intern']).college?.value).toBe(true)
  expect(readFacts(['Software Intern, BITS Pilani']).college?.value).toBe(true)
  expect(readFacts(['Bits and Bytes Intern']).college).toBeUndefined()
})

each('permit', [
  ['We offer relocation and visa sponsorship where applicable.', undefined],
  ['We will arrange your visa, if eligible.', undefined],
  ['We do sponsor and take over sponsorship of employment visas for this role.', 'helped'],
  ["We can host you in spring or autumn and sponsor visa's if needed.", 'helped'],
  ['We will work with successful candidates to support the visa application process.', 'helped'],
  ['You must be a U.S. citizen or eligible to obtain the required authorizations.', undefined],
  ['Visa Sponsorship', undefined],
  ['Visa', undefined],
  ['Visa support and relocation', 'helped'],
  ['We use E-Verify to confirm that you are authorized to work in the U.S.', undefined],
  ['We use E-Verify. You must be authorized to work in the U.S.', 'needed'],
])

each('hours', [
  ['Acme | [Pune / Remote] | Full-time', [40, 40]],
  ['This role is based full-time in our Leeds office.', [40, 40]],
  ['Our summer internships are full-time, paid positions.', [40, 40]],
  ['Hours: Full or part time', [10, 40]],
  ['Our internships are full-time or part-time.', [10, 40]],
  [
    'Leave accrues at 1 hour for every 25 hours, about 3 hours a month at 20 hours/week.',
    undefined,
  ],
])

each('months', [
  ['Summer internship period: 24th May - 30th July 2027', [2, 2]],
  ['In the 10-12 weeks we will be together, you build one feature.', [2, 3]],
  ['Available for 4 or more months.', [4, 4]],
  ['Three months or more of relevant design engineering experience through projects.', undefined],
])

each('starts', [
  ['Summer internship period: 24th May - 30th July 2027', '2027-05'],
  ['You must start the internship in person on the last week of June 2027.', '2027-06'],
  ['Start: 01.02.27', '2027-02'],
  ['Our Winter 2027 term, starting in January.', '2027-01'],
  ['Internship (Spring & Summer 2027)', undefined],
])

each('pay', [
  ['Top-of-market new-grad pay', 'paid'],
  ['Above market salary', 'paid'],
  ['Stipend during training: With HR discussion', 'paid'],
  ['Hourly compensation', 'paid'],
  ['Stipend: None', undefined],
])

// Ways to say it that the third set of the Reader test had and the rules missed. Invented lines.
test.each([
  ['students', true, 'Enrollment in a bachelor\u2019s or master\u2019s degree program in physics.'],
  ['students', true, 'A degree in progress in Design, Robotics or equivalent.'],
  ['students', true, 'The person is pursuing a major in a STEM field.'],
  ['students', true, 'Student in the field of Robotics or a comparable course.'],
  [
    'students',
    true,
    'The hourly rate for this role is $30/hr for undergrads and $40/hr for Masters.',
  ],
  ['students', undefined, 'Our app shows the enrollment in each course.'],
  ['hours', [40, 40], 'Paid, full-time internships in our Lisbon office'],
  ['hours', [10, 40], 'You are available for full time or part time internships.'],
  ['months', [5, 5], 'This is a 5 month assignment in our lab.'],
  ['months', [3, 3], 'You work for 12 consecutive weeks.'],
  ['months', [2, 3], 'Over 10\u201312 weeks, you\u2019ll build models with our team.'],
  ['months', undefined, 'Over 3 months, our users grew by half.'],
  ['college', true, 'Students on a degree in Statistics from a leading university.'],
  ['permit', 'needed', 'This role is only for Kenyan citizens.'],
  ['permit', 'needed', 'You are legally authorized to do an internship in Canada.'],
  ['permit', 'helped', 'We\u2019re happy to sponsor international students.'],
  ['permit', 'helped', 'Sponsorship is available for this position.'],
  ['permit', 'needed', 'Sponsorship is not available for this position.'],
] as const)('%s is %j in: %s', (fact, value, line) => {
  expect(readFacts([line])[fact]?.value).toEqual(value)
})

test('a pay line that names undergraduates does not open a PhD internship', () => {
  const pay = 'The hourly rate for this role is $30/hr for undergrads and $50/hr for PhD students.'
  const { degree, students } = readFacts(['PhD Robotics Intern', pay])
  expect([degree?.value, students?.value]).toEqual(['phd', true])
})

test('a volunteer internship is unpaid', () => {
  expect(readFacts(['Intern System Administrator (Volunteer)']).pay?.value).toBe('unpaid')
  expect(readFacts(['Volunteer Program Intern']).pay).toBeUndefined()
})

// A Posting is data from a stranger. No line may stall the server or the browser.
test('a very long hostile line is read in a short time', () => {
  const units = [
    'Students of Aa ',
    'first and ',
    'currently pursuing ',
    'summer, ',
    '1,1.',
    'b.tech ',
    'eligibility ',
    'with a bachelor pursuing ',
    'visa ',
    '24th May ',
    'stipend ',
    'graduate from a ',
  ]
  const started = performance.now()
  for (const unit of units) readFacts([TITLE, unit.repeat(20_000 / unit.length)])
  expect(performance.now() - started).toBeLessThan(2000)
})

test('a line that no person writes is not read, and takes no time', () => {
  const start = performance.now()
  expect(
    readFacts(['Software Intern', '1,'.repeat(50_000), 'You are a student.']).students?.value,
  ).toBe(true)
  expect(performance.now() - start).toBeLessThan(500)
})
