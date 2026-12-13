export type MoodGradient = [string, string, string];

const MOOD_GRADIENTS: Record<string, MoodGradient> = {
  calm: ['#0E1B2A', '#1B334B', '#2C4A5E'],
  serene: ['#101D29', '#1E3A4C', '#2D5263'],
  reflective: ['#141624', '#232840', '#383B5C'],
  energetic: ['#261614', '#4A261E', '#703D27'],
  grounded: ['#131C16', '#213326', '#334D3A'],
  hopeful: ['#191C2B', '#2D3452', '#4D4B69'],
  disciplined: ['#121318', '#222631', '#343A47'],
  warm: ['#241715', '#442A23', '#613D31'],
};

const DEFAULT_GRADIENT: MoodGradient = ['#0F1622', '#1C2A3B', '#2B3E52'];

export function getMoodGradient(mood: string): MoodGradient {
  const key = mood.trim().toLowerCase();
  return MOOD_GRADIENTS[key] ?? DEFAULT_GRADIENT;
}

export interface GlassThemeTokens {
  blurTint: 'dark' | 'light' | 'systemMaterialDark' | 'systemMaterialLight';
  blurIntensity: number;
  cardFill: string;
  cardBorder: string;
  innerHighlight: string;
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  accentGold: string;
  scrimTop: string;
  scrimMiddle: string;
  scrimBottom: string;
  buttonFill: string;
  buttonBorder: string;
  buttonDisabledOpacity: number;
}

export function getGlassTokens(isDark: boolean): GlassThemeTokens {
  if (isDark) {
    return {
      blurTint: 'dark',
      blurIntensity: 52,
      cardFill: 'rgba(16, 20, 28, 0.36)',
      cardBorder: 'rgba(255, 255, 255, 0.2)',
      innerHighlight: 'rgba(255, 255, 255, 0.14)',
      primaryText: '#F8F9FA',
      secondaryText: 'rgba(248, 249, 250, 0.84)',
      mutedText: 'rgba(248, 249, 250, 0.62)',
      accentGold: '#E8D5B5',
      scrimTop: 'rgba(8, 11, 16, 0.45)',
      scrimMiddle: 'rgba(8, 11, 16, 0.34)',
      scrimBottom: 'rgba(8, 11, 16, 0.58)',
      buttonFill: 'rgba(255, 255, 255, 0.14)',
      buttonBorder: 'rgba(255, 255, 255, 0.2)',
      buttonDisabledOpacity: 0.35,
    };
  }

  return {
    blurTint: 'dark',
    blurIntensity: 48,
    cardFill: 'rgba(18, 22, 30, 0.3)',
    cardBorder: 'rgba(255, 255, 255, 0.22)',
    innerHighlight: 'rgba(255, 255, 255, 0.22)',
    primaryText: '#FFFFFF',
    secondaryText: 'rgba(255, 255, 255, 0.88)',
    mutedText: 'rgba(255, 255, 255, 0.68)',
    accentGold: '#F0DFC2',
    scrimTop: 'rgba(10, 14, 20, 0.36)',
    scrimMiddle: 'rgba(10, 14, 20, 0.26)',
    scrimBottom: 'rgba(10, 14, 20, 0.5)',
    buttonFill: 'rgba(255, 255, 255, 0.16)',
    buttonBorder: 'rgba(255, 255, 255, 0.24)',
    buttonDisabledOpacity: 0.35,
  };
}
