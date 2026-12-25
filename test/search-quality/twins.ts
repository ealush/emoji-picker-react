/** One letter missing, extra, wrong or swapped: the corpus's own definition. */
export function oneEdit(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return (
    x.slice(1) === y.slice(1) ||
    x.slice(1) === y ||
    x === y.slice(1) ||
    (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
  );
}

type Query = { query: string; accept: string[] };

const letters = (text: string) =>
  text.replace(/[\s\p{Cf}]/gu, '').toLowerCase();

/** Too alike to be on two sides of the split. */
export function areTwins(a: Query, b: Query): boolean {
  if (!a.accept.some((id) => b.accept.includes(id))) return false;
  const [x, y] = [letters(a.query), letters(b.query)];
  return x === y || oneEdit(x, y);
}
