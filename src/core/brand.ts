// Change the product name here and every card, photo and screen follows.
export const APP_NAME = 'Skrybix';
export const MAKER_NAME = 'Gathering Moss';

/** The name every build shows. The closed test's old name ended when Skrybix went to production. */
export const appName = (): string => APP_NAME;

/** The origin line. Always present on every card and every stamped photo. */
export const originLine = (): string => `Made with ${appName()} by ${MAKER_NAME}`;

// The words for anyone selling: a sale event is a Sale, and a post for one item is a Listing.
export const SHOWCASE = 'Sale';
export const MARKET_LISTING = 'Listing';

// The Commons room has its own words for the same two things. Only the Commons format uses them.
export const COMMONS_SHOWCASE = 'Grower Showcase';
export const COMMONS_LISTING = 'Market Listing';

/** What one thing for sale is called: plain item for everyone, plant inside the Commons format. */
export const itemWords = (formatId?: string | null): { one: string; many: string; Many: string } =>
  formatId === 'commons' ? { one: 'plant', many: 'plants', Many: 'Plants' } : { one: 'item', many: 'items', Many: 'Items' };

/** What a sale is called in this format: the Commons room's word, or plain Sale for everyone else. */
export const showcaseWord = (formatId?: string | null): string => (formatId === 'commons' ? COMMONS_SHOWCASE : SHOWCASE);

/** The Feature Suggestions form. Suggestions go to the team for the weekly read. Its own title still says SprigList, and the link stays exactly as it is. */
export const SUGGESTIONS_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSeqyTCBVGbXSpM6xs7R93fhsWX29JUXmnaTcKU3zAJbwRqD-A/viewform';

/**
 * The template Google Form a seller makes their own copy of: its copy link, which Google opens as a
 * "Make a copy" page. The setup always sends the seller here. There is no build it by hand route.
 */
export const CHECKOUT_FORM_TEMPLATE_URL = 'https://docs.google.com/forms/d/1EsRdlHm6XPlchFB5IQdq4W9vTPNzuGH3LMaRjmP9zoE/copy';

/** Where the privacy policy is hosted. The paywall links to it, next to the subscription terms. */
export const PRIVACY_URL = 'https://gatheringmoss.shop/pages/skrybix-privacy-policy';

/**
 * The hosted setup guide (a PDF). Empty until it is hosted. The Help entry in Profile shows only
 * when this is not empty, so no build ships a dead link. Fill it in here and nothing else changes.
 */
export const SKRYBIX_GUIDE_URL = '';
