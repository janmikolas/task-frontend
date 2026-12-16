import {colors, fontFamily, fontSizes, fontWeights, radii} from './tokens';

export function applyTheme(element: HTMLElement) {
  const properties = {
    '--text-primary': colors.text.primary,
    '--text-secondary': colors.text.secondary,
    '--text-tertiary': colors.text.tertiary,
    '--text-white': colors.text.white,
    '--text-danger': colors.text.danger,
    '--fill-brand': colors.fill.brand,
    '--fill-brand-hover': colors.fill.brandHover,
    '--fill-gray': colors.fill.gray,
    '--fill-gray-hover': colors.fill.grayHover,
    '--fill-white': colors.fill.white,
    '--border-brand': colors.border.brand,
    '--border-gray': colors.border.gray,
    '--border-danger': colors.border.danger,
    '--font': fontFamily,
    '--text-base': fontSizes.text.base,
    '--text-small': fontSizes.text.small,
    '--heading-size': fontSizes.heading[3],
    '--weight-base': fontWeights.text.base,
    '--weight-medium': fontWeights.text.alternative,
    '--weight-semibold': fontWeights.heading[2],
    '--weight-bold': fontWeights.heading[1],
    '--button-radius': radii.button,
  };
  Object.entries(properties).forEach(([name, value]) =>
    element.style.setProperty(name, String(value))
  );
}
