import type { Work } from './opening.ts'

const RULES: [Work, RegExp][] = [
  [
    'ai',
    /\b(ai|a\.i\.|ml|machine learning|deep learning|nlp|llms?|gen ?ai|generative|computer vision|applied scien\w+|agentic|prompt engineer\w*)\b/i,
  ],
  [
    'data',
    /\b(data (scien\w+|engineer\w*|analy\w+|platform)|analytics engineer\w*|business intelligence)\b/i,
  ],
  [
    'security',
    /\b(cyber ?security|security (engineer|analyst|research\w*|intern)|soc analyst|penetration|infosec)\b/i,
  ],
  [
    'software',
    /\b(software|sde|swe|developer|web development|app development|back[- ]?end|front[- ]?end|full[- ]?stack|mobile|android|ios|devops|sre|site reliability|cloud|embedded|firmware|robotics|blockchain|programmer|qa|test automation|system administrator)\b/i,
  ],
]
/** Words of work that is not tech, such as sales. */
export const OTHER_WORK =
  /\b(sales|marketing|business development|recruit\w*|talent|human resources|hr|legal|finance|accounting|content|writer|copywriting|video|seo|supply chain|sourcing|customer (success|support)|community|social media)\b/i

/** The kinds of tech work that a title names. No kind means that the tool leaves it out. */
export function workOf(title: string): Work[] {
  if (OTHER_WORK.test(title)) return []
  return RULES.filter(([, rule]) => rule.test(title)).map(([work]) => work)
}
