// Curated lexicons for the content-analysis prototype.
// Every list in this file was written by hand for Coauthored. No third-party word list is copied here.
// Production would vendor stopwords-iso (MIT) for stopwords; see ../RESEARCH.md for license verdicts.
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
    id: 'swear-mild', role: 'user', shareEligible: true, censor: false,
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
      'think hard', 'ultrathink', 'be concise', 'no mistakes', 'double check', 'run the tests', 'write tests',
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
      'great question', 'good catch', 'great catch', 'great idea', 'good point', 'great point', 'absolutely'],
  },
  {
    id: 'agent-sorry', role: 'agent', shareEligible: true,
    phrases: ['i apologize', 'my apologies', 'apologies for', 'sorry for the confusion', 'sorry about that',
      'i made an error', 'i made a mistake', 'my mistake'],
  },
  {
    id: 'agent-confident', role: 'agent', shareEligible: true,
    phrases: ['perfect', 'excellent', 'production-ready', 'production ready', 'comprehensive', 'robust',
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

// A short hand-written stopword list (EN plus a few function words in DE/FR/ES/RU).
// Production replaces this with stopwords-iso (MIT), selected by detected language.
export const STOPWORDS = new Set(`
a an the and or but if then else so to of in on at by for with from into onto over under about as is are was were be
been being am do does did done have has had having it its it's this that these those there here i me my mine we us our
you your yours he she they them their what which who whom when where how than too very can could should would will
shall may might must not no nor up down out off again just also only own same such both each few more most other some
any all now then once can't don't won't isn't aren't wasn't weren't i'm i've i'll i'd you're you've we're they're let's
let me get got make made use using used like via per vs etc ok
der die das und oder ist nicht ein eine ich du wir sie es mit für auf zu den dem des
le la les un une et ou est pas je tu nous vous il elle de du des en que qui
el los las y o es no un una yo tú que de en por para con
и в на не что это я ты мы вы он она они с по как но да
`.trim().split(/\s+/));

// Upper-case words that are not shouting.
export const ACRONYMS = new Set(`API APIS URL URLS JSON YAML TOML HTML CSS JS TS SQL CLI UI UX ID IDS HTTP HTTPS
TCP UDP DNS CPU GPU RAM SSD OK PR PRS CI CD AWS GCP SDK JWT CSV PDF PNG SVG XML REST TODO FIXME README LLM MCP
ENV NPM PNPM IO OS AI DB ORM CORS CSP DOM SSR SSG GQL VM SSH TLS SSL UTF NFC NFKC ASAP FYI IMO IIRC TL DR TLDR MVP
`.trim().split(/\s+/));
