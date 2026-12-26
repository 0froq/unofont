import type { FeatureTag, LigatureRule, Preset } from '@unofont/core'

export interface PresetTypoFixOptions {
  /** Misspelling to correction map. @default curated English list */
  typos?: Record<string, string>
  /** Reject matches inside a larger word. @default true */
  boundary?: boolean
  /** OpenType feature tag. Use e.g. `ss12` to let CSS toggle corrections. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

/**
 * Curated common English typos with mixed replacement lengths.
 * Written for unofont under MIT. Override `typos` to use another MIT wordlist.
 */
export const DEFAULT_TYPOS: Record<string, string> = {
  'accomodate': 'accommodate',
  'acheive': 'achieve',
  'adress': 'address',
  'alot': 'a lot',
  'arguement': 'argument',
  'beacuse': 'because',
  'becasue': 'because',
  'becuase': 'because',
  'beleive': 'believe',
  'commited': 'committed',
  'concious': 'conscious',
  'definately': 'definitely',
  'definitly': 'definitely',
  'dependancy': 'dependency',
  'dilemna': 'dilemma',
  'embarass': 'embarrass',
  'enviroment': 'environment',
  'enviornment': 'environment',
  'existance': 'existence',
  'foriegn': 'foreign',
  'foward': 'forward',
  'freind': 'friend',
  'goverment': 'government',
  'grammer': 'grammar',
  'harrass': 'harass',
  'hte': 'the',
  'intrest': 'interest',
  'knowlege': 'knowledge',
  'langauge': 'language',
  'libary': 'library',
  'maintainance': 'maintenance',
  'neccessary': 'necessary',
  'occassion': 'occasion',
  'occurance': 'occurrence',
  'occured': 'occurred',
  'occuring': 'occurring',
  'persistant': 'persistent',
  'publically': 'publicly',
  'realy': 'really',
  'recieve': 'receive',
  'recieved': 'received',
  'recomend': 'recommend',
  'recomended': 'recommended',
  'refered': 'referred',
  'seperate': 'separate',
  'seperated': 'separated',
  'seperation': 'separation',
  'succesful': 'successful',
  'succesfully': 'successfully',
  'sucessful': 'successful',
  'taht': 'that',
  'teh': 'the',
  'thier': 'their',
  'tommorow': 'tomorrow',
  'tounge': 'tongue',
  'towrad': 'toward',
  'untill': 'until',
  'untl': 'until',
  'wierd': 'weird',
  'wich': 'which',
  'writting': 'writing',
}

function addCaseVariants(out: Map<string, string>, typo: string, fix: string): void {
  const candidates: [string, string][] = [
    [typo, fix],
    [typo.toLowerCase(), fix.toLowerCase()],
    [typo.toUpperCase(), fix.toUpperCase()],
  ]
  const lowerTypo = typo.toLowerCase()
  const lowerFix = fix.toLowerCase()
  candidates.push([
    lowerTypo.charAt(0).toUpperCase() + lowerTypo.slice(1),
    lowerFix.charAt(0).toUpperCase() + lowerFix.slice(1),
  ])
  for (const [pattern, replacement] of candidates) {
    const existing = out.get(pattern)
    if (existing !== undefined && existing !== replacement) continue
    out.set(pattern, replacement)
  }
}

export function presetTypoFix(options: PresetTypoFixOptions = {}): Preset {
  const source = options.typos ?? DEFAULT_TYPOS
  const rules: LigatureRule[] = []
  const seen = new Map<string, string>()
  for (const [typo, fix] of Object.entries(source)) {
    if (!typo || !fix || typo === fix) continue
    addCaseVariants(seen, typo, fix)
  }
  for (const [pattern, replacement] of seen) {
    rules.push({
      type: 'ligature',
      pattern,
      replace: replacement,
      boundary: options.boundary ?? true,
      priority: options.priority,
      name: `typo-fix:${pattern}`,
    })
  }
  return { name: 'typo-fix', feature: options.feature, rules }
}

export default presetTypoFix
