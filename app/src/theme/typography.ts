export const FONT_FAMILIES = {
  serifRegular: 'PlayfairDisplay_400Regular',
  serifMedium: 'PlayfairDisplay_500Medium',
  serifItalic: 'PlayfairDisplay_400Regular_Italic',
  sansRegular: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
} as const;

export interface QuoteTypeMetrics {
  fontSize: number;
  lineHeight: number;
}

/**
 * Scales quote typography gracefully for short aphorisms vs longer passages
 * while remaining legible across compact and Pro Max iPhone screens.
 */
export function getQuoteTypography(
  quoteLength: number,
  screenHeight: number
): QuoteTypeMetrics {
  const compactScreen = screenHeight < 700;
  const scale = compactScreen ? 0.88 : 1;

  if (quoteLength <= 75) {
    return {
      fontSize: Math.round(30 * scale),
      lineHeight: Math.round(41 * scale),
    };
  }
  if (quoteLength <= 130) {
    return {
      fontSize: Math.round(25 * scale),
      lineHeight: Math.round(35 * scale),
    };
  }
  if (quoteLength <= 190) {
    return {
      fontSize: Math.round(21 * scale),
      lineHeight: Math.round(30 * scale),
    };
  }
  return {
    fontSize: Math.round(18 * scale),
    lineHeight: Math.round(26 * scale),
  };
}
