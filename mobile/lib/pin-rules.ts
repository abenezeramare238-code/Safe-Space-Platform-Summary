/** Six digits that a curious person might try on a calculator are refused. */
export function isGuessable(pin: string): boolean {
  const steps = new Set([...pin].slice(1).map((d, i) => Number(d) - Number(pin[i])));
  if (steps.size === 1 && [0, 1, -1].includes([...steps][0])) return true;
  return pin.slice(0, 3) === pin.slice(3) || /^(..)\1\1$/.test(pin);
}
