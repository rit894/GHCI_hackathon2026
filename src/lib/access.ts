export const speeds = [0.75, 1, 1.25, 1.5];
export function rate(value: unknown) {
  return speeds.includes(Number(value)) ? Number(value) : 1;
}
export function speak(text: string, lang: string) {
  return text.replace(
    /(-?\d+(?:\.\d+)?)\s+(m\/s|m|s)\b/g,
    (_, n: string, u: string) => {
      const unit =
        lang === 'ta'
          ? u === 's'
            ? 'வினாடி'
            : u === 'm'
              ? 'மீட்டர்'
              : 'மீட்டர் ஒரு வினாடிக்கு'
          : (u === 's' ? 'second' : 'metre') +
            (Math.abs(Number(n)) === 1 ? '' : 's') +
            (u === 'm/s' ? ' per second' : '');
      return n + ' ' + unit;
    },
  );
}
export function zoomOrigin(box: {
  left: number;
  top: number;
  width: number;
  height: number;
}) {
  return (
    Math.max(0, box.left + box.width / 2) +
    'px ' +
    Math.max(0, box.top + box.height / 2) +
    'px'
  );
}
export function vibrator() {
  let last = -Infinity;
  return (enabled: boolean, now: number, send: (ms: number) => boolean) => {
    if (!enabled || now - last < 1200) return false;
    last = now;
    try {
      return send(35);
    } catch {
      return false;
    }
  };
}
