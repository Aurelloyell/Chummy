export interface FeedFilterTarget {
  author?: string | null;
  rawText?: string | null;
  segments?: Array<{ type?: string; text?: string }> | null;
}

export interface FeedKeywordMatch {
  matched: boolean;
  mention: boolean;
  terms: string[];
}

export function feedMessageText(message: FeedFilterTarget): string {
  if (typeof message.rawText === 'string' && message.rawText.trim()) {
    return message.rawText;
  }
  if (!Array.isArray(message.segments)) return '';
  return message.segments
    .filter((segment) => segment && segment.type === 'text' && typeof segment.text === 'string')
    .map((segment) => segment!.text)
    .join('');
}

export function matchFeedKeywords(
  message: FeedFilterTarget,
  keywords: readonly string[]
): FeedKeywordMatch {
  const terms = keywords
    .map((keyword) => keyword.trim().replace(/^@+/, ''))
    .filter(Boolean);
  if (terms.length === 0) return { matched: false, mention: false, terms: [] };

  const author = String(message.author || '').toLowerCase();
  const text = feedMessageText(message).toLowerCase();
  let matched = false;
  let mention = false;
  const hitTerms: string[] = [];

  for (const term of terms) {
    const needle = term.toLowerCase();
    const authorHit = author === needle;
    const mentionHit = authorHit || text.includes(`@${needle}`);
    const termHit = mentionHit || text.includes(needle);
    if (mentionHit) mention = true;
    if (termHit) {
      matched = true;
      hitTerms.push(term);
    }
  }
  return { matched, mention, terms: hitTerms };
}

export function hasFeedMention(message: FeedFilterTarget): boolean {
  return /(?:^|\s)@[a-z0-9_.-]{2,}/i.test(feedMessageText(message));
}

export function feedMessageVisible(
  message: FeedFilterTarget,
  keywords: readonly string[],
  keywordFilterEnabled: boolean,
  mentionsOnly: boolean
): boolean {
  if (!Array.isArray(keywords) || keywords.length === 0) {
    return mentionsOnly ? hasFeedMention(message) : true;
  }
  const match = matchFeedKeywords(message, keywords);
  if (mentionsOnly) return match.mention;
  if (keywordFilterEnabled) return match.matched;
  return true;
}
