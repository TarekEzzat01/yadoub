// Defense in depth: the app sanitizes first; the server refuses anything that still looks personal.
export function looksSensitive(s: string): boolean {
  return (
    /\bSA\s?\d{2}(?:\s?[0-9A-Z]{4}){5}\b|\bSA\d{22}\b/i.test(s) || // IBAN
    /[*xX•]{2,}\s?\d{2,}/.test(s) || // masked card
    /\b\d{9,19}\b/.test(s) || // full card / account
    /(?:\+|00)966|\b05\d{8}\b/.test(s) || // Saudi phone
    /(?:الرصيد|balance|bal)\s*[:：]?\s*(?:SAR|ر\.?س)?\s*\d/i.test(s) // balance with a number
  );
}
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
