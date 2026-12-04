// Curated lexicons for the content analysis pass.
// Every list in this file was written by hand for Coauthored. No third-party word list is copied here.
//
// Matching happens on normalized tokens: NFKC, lowercase, curly apostrophes folded to ASCII.
// Multi-word entries are space-separated token sequences and are matched by the phrase matcher.

export type CategoryId =
  | 'please' | 'thanks' | 'sorry-user' | 'swear-mild' | 'swear-strong'
  | 'why' | 'again-still' | 'not-working' | 'exasperation' | 'praise'
  | 'instruction' | 'go-on' | 'undo' | 'agent-agree' | 'agent-sorry'
  | 'agent-confident' | 'agent-narration' | 'agent-praise';

export interface Category {
  id: CategoryId;
  role: 'user' | 'agent';
  /** May a count from this category ever appear on a share card (still opt-in per stat)? */
  shareEligible: boolean;
  /** Shown terms are censored in the UI (first letter + asterisks). */
  censor?: boolean;
  phrases: string[];
}

export const CATEGORIES: Category[] = [
  {
    id: 'please', role: 'user', shareEligible: true,
    phrases: ['please', 'pls', 'plz', 'pleeease', 'kindly', 'bitte', 'por favor', 'per favore', 's\'il te plaît',
      's\'il vous plaît', 'пожалуйста', 'пж', '请', 'お願い', 'お願いします', '부탁해', '부탁합니다', 'lütfen', 'proszę'],
  },
  {
    id: 'thanks', role: 'user', shareEligible: true,
    phrases: ['thanks', 'thank you', 'thx', 'ty', 'tysm', 'thank u', 'cheers', 'appreciate it', 'much appreciated',
      'merci', 'danke', 'gracias', 'grazie', 'obrigado', 'obrigada', 'спасибо', 'спс', '谢谢', '多谢',
      'ありがとう', 'ありがとうございます', '감사합니다', '고마워', 'teşekkürler', 'dzięki', 'dank je'],
  },
  {
    id: 'sorry-user', role: 'user', shareEligible: true,
    phrases: ['sorry', 'my bad', 'my mistake', 'oops', 'apologies', 'désolé', 'perdón', 'entschuldigung', 'извини', 'прости'],
  },
  {
    id: 'swear-mild', role: 'user', shareEligible: true, censor: true,
    phrases: ['damn', 'dammit', 'damnit', 'crap', 'hell', 'bloody', 'heck', 'frick', 'freaking', 'friggin',
      'merde', 'mist', 'mierda', 'блин', 'чёрт', 'черт', 'cazzo'],
  },
  {
    id: 'swear-strong', role: 'user', shareEligible: true, censor: true,
    phrases: ['fuck', 'fucking', 'fucked', 'fucks', 'wtf', 'ffs', 'shit', 'shitty', 'bullshit', 'asshole',
      'goddamn', 'scheiße', 'scheisse', 'joder', 'putain', 'блять', 'бля', 'сука', 'хрен', 'kurwa'],
  },
  {
    id: 'why', role: 'user', shareEligible: true,
    phrases: ['why', 'warum', 'pourquoi', 'por qué', 'perché', 'почему', 'зачем', '为什么', 'なぜ', 'どうして', '왜'],
  },
  {
    id: 'again-still', role: 'user', shareEligible: true,
    phrases: ['still', 'again', 'once again', 'same error', 'same issue', 'same problem', 'опять', 'снова', 'encore', 'immer noch'],
  },
  {
    id: 'not-working', role: 'user', shareEligible: true,
    phrases: ['not working', 'doesn\'t work', 'does not work', 'didn\'t work', 'did not work', 'still broken',
      'it\'s broken', 'is broken', 'still failing', 'still fails', 'не работает', 'funktioniert nicht', 'ne marche pas',
      'no funciona', '还是不行', '動かない'],
  },
  {
    id: 'exasperation', role: 'user', shareEligible: true,
    phrases: ['ugh', 'argh', 'come on', 'seriously', 'what the', 'no no', 'no no no', 'nope', 'facepalm', 'omg', 'jesus'],
  },
  {
    id: 'praise', role: 'user', shareEligible: true,
    phrases: ['perfect', 'great job', 'nice', 'nice work', 'awesome', 'amazing', 'love it', 'well done', 'good job',
      'brilliant', 'excellent', 'beautiful', 'nailed it', 'lgtm', 'super', 'génial', 'отлично', '完美', '完璧'],
  },
  {
    id: 'instruction', role: 'user', shareEligible: true,
    phrases: ['make sure', 'don\'t', 'do not', 'never', 'always', 'instead', 'actually', 'just', 'only', 'step by step',
      'think hard', 'ultrathink', 'be concise', 'can you', 'no mistakes', 'double check', 'run the tests', 'write tests',
      'add tests', 'commit', 'push', 'refactor', 'simplify', 'clean up', 'read the', 'look at', 'check the'],
  },
  {
    id: 'go-on', role: 'user', shareEligible: true,
    phrases: ['continue', 'keep going', 'go ahead', 'go on', 'proceed', 'yes', 'yep', 'yeah', 'ok', 'okay', 'k',
      'sure', 'do it', 'ship it', 'go', 'next', 'да', 'давай', 'oui', 'ja', 'sí', '好', '好的', 'はい'],
  },
  {
    id: 'undo', role: 'user', shareEligible: true,
    phrases: ['revert', 'undo', 'roll back', 'rollback', 'put it back', 'go back', 'start over', 'try again',
      'that\'s wrong', 'that is wrong', 'wrong', 'not what i asked', 'not what i meant', 'stop'],
  },
  {
    id: 'agent-agree', role: 'agent', shareEligible: true,
    phrases: ['you\'re absolutely right', 'you are absolutely right', 'you\'re right', 'you are right',
      'great question', 'good catch', 'great catch', 'great idea', 'good point', 'great point', 'absolutely', "you're wrong"],
  },
  {
    id: 'agent-sorry', role: 'agent', shareEligible: true,
    phrases: ['i apologize', 'my apologies', 'apologies for', 'sorry for the confusion', 'sorry about that',
      'i made an error', 'i made a mistake', 'my mistake'],
  },
  {
    id: 'agent-confident', role: 'agent', shareEligible: true,
    phrases: ['perfect', 'excellent', 'production ready', 'comprehensive', 'robust',
      'all tests pass', 'all tests are passing', 'fully functional', 'successfully', 'seamlessly'],
  },
  {
    id: 'agent-narration', role: 'agent', shareEligible: false,
    phrases: ['let me', 'now let me', 'i\'ll', 'i will', 'i see the issue', 'i see the problem', 'the issue is',
      'the problem is', 'now i understand', 'i understand', 'let\'s'],
  },
  {
    id: 'agent-praise', role: 'agent', shareEligible: true,
    phrases: ['great', 'great work', 'nice work', 'well done', 'happy to help', 'glad'],
  },
];

// Upper-case words that are not shouting.
export const ACRONYMS = new Set(`API APIS URL URLS JSON YAML TOML HTML CSS JS TS SQL CLI UI UX ID IDS HTTP HTTPS
TCP UDP DNS CPU GPU RAM SSD OK PR PRS CI CD AWS GCP SDK JWT CSV PDF PNG SVG XML REST TODO FIXME README LLM MCP
ENV NPM PNPM IO OS AI DB ORM CORS CSP DOM SSR SSG GQL VM SSH TLS SSL UTF NFC NFKC ASAP FYI IMO IIRC TL DR TLDR MVP
`.trim().split(/\s+/));


// Display labels are authored derivations of the canonical matching terms.
const DISPLAY_OVERRIDES: Readonly<Record<string, string>> = {
  'check the': 'Check the…', 'read the': 'Read the…', 'look at': 'Look at…',
  'can you': 'Can you…', lgtm: 'LGTM',
};
export const displayLexiconTerm = (term: string) =>
  (Object.hasOwn(DISPLAY_OVERRIDES, term) ? DISPLAY_OVERRIDES[term] : undefined) ?? term.charAt(0).toUpperCase() + term.slice(1).replaceAll("'", '’');

export const LEXICON_DISPLAY: Readonly<Record<string, string>> = Object.fromEntries(
  CATEGORIES.flatMap(category => category.phrases.map(term => [term, displayLexiconTerm(term)])),
);

export const HEADLINE_TERMS: Partial<Record<CategoryId, readonly string[]>> = {
  'agent-agree': ["you're absolutely right", 'you are absolutely right', "you're wrong"],
  'agent-confident': ['perfect', 'excellent', 'production ready', 'all tests pass'],
  praise: ['perfect', 'excellent'],
};
