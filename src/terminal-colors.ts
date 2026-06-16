import type { AppearanceMode } from "./types.js";

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export type TerminalDefaultColorKind = "foreground" | "background";

export interface TerminalDefaultColorResponse {
  kind: TerminalDefaultColorKind;
  color: RgbColor;
}

export const TERMINAL_DEFAULT_COLOR_QUERY_SEQUENCE = "\x1b]10;?\x1b\\\x1b]11;?\x1b\\";

const BEL = "\x07";
const ST = "\x1b\\";
const OSC_FOREGROUND_PREFIX = "\x1b]10;";
const OSC_BACKGROUND_PREFIX = "\x1b]11;";

export function appearanceModeFromBackgroundColor(color: RgbColor): AppearanceMode {
  const brightness = (color.r * 299 + color.g * 587 + color.b * 114) / 1000;
  return brightness >= 128 ? "light" : "dark";
}

export function parseTerminalDefaultColorResponse(
  sequence: string,
): TerminalDefaultColorResponse | undefined {
  const body = sequence.startsWith("\x1b]") ? sequence.slice(2) : undefined;
  if (!body) return undefined;

  const payload = body.endsWith(ST)
    ? body.slice(0, -ST.length)
    : body.endsWith(BEL)
      ? body.slice(0, -BEL.length)
      : undefined;
  if (!payload) return undefined;

  const separator = payload.indexOf(";");
  if (separator === -1) return undefined;

  const command = payload.slice(0, separator);
  const value = payload.slice(separator + 1);
  const kind = command === "10" ? "foreground" : command === "11" ? "background" : undefined;
  if (!kind) return undefined;

  const color = parseRgbColor(value);
  return color ? { kind, color } : undefined;
}

export function extractTerminalDefaultColorResponses(input: string): {
  responses: TerminalDefaultColorResponse[];
  text: string;
  pending: string;
} {
  const responses: TerminalDefaultColorResponse[] = [];
  let text = "";
  let cursor = 0;

  while (cursor < input.length) {
    const foregroundStart = input.indexOf(OSC_FOREGROUND_PREFIX, cursor);
    const backgroundStart = input.indexOf(OSC_BACKGROUND_PREFIX, cursor);
    const start = firstExistingIndex(foregroundStart, backgroundStart);

    if (start === undefined) {
      text += input.slice(cursor);
      return { responses, text, pending: "" };
    }

    text += input.slice(cursor, start);

    const belEnd = input.indexOf(BEL, start);
    const stEnd = input.indexOf(ST, start);
    const terminator = firstTerminator(belEnd, stEnd);

    if (!terminator) {
      return { responses, text, pending: input.slice(start) };
    }

    const sequenceEnd = terminator.index + terminator.length;
    const sequence = input.slice(start, sequenceEnd);
    const response = parseTerminalDefaultColorResponse(sequence);

    if (response) {
      responses.push(response);
    } else {
      text += sequence;
    }

    cursor = sequenceEnd;
  }

  return { responses, text, pending: "" };
}

function parseRgbColor(value: string): RgbColor | undefined {
  if (value.startsWith("rgb:")) {
    const parts = value.slice(4).split("/");
    if (parts.length !== 3) return undefined;

    const [r, g, b] = parts.map(parseHexComponent);
    return r === undefined || g === undefined || b === undefined ? undefined : { r, g, b };
  }

  if (value.startsWith("#")) {
    const hex = value.slice(1);
    const digits = hex.length / 3;
    if (!Number.isInteger(digits) || digits < 1 || digits > 4) return undefined;

    const r = parseHexComponent(hex.slice(0, digits));
    const g = parseHexComponent(hex.slice(digits, digits * 2));
    const b = parseHexComponent(hex.slice(digits * 2));
    return r === undefined || g === undefined || b === undefined ? undefined : { r, g, b };
  }

  return undefined;
}

function parseHexComponent(component: string): number | undefined {
  if (!/^[0-9a-fA-F]{1,4}$/.test(component)) return undefined;

  const value = Number.parseInt(component, 16);
  const max = 2 ** (component.length * 4) - 1;
  return Math.round((value * 255) / max);
}

function firstExistingIndex(...indexes: number[]): number | undefined {
  const existing = indexes.filter((index) => index >= 0);
  return existing.length ? Math.min(...existing) : undefined;
}

function firstTerminator(
  belEnd: number,
  stEnd: number,
): { index: number; length: number } | undefined {
  if (belEnd === -1 && stEnd === -1) return undefined;
  if (belEnd === -1) return { index: stEnd, length: ST.length };
  if (stEnd === -1) return { index: belEnd, length: BEL.length };
  return belEnd < stEnd ? { index: belEnd, length: BEL.length } : { index: stEnd, length: ST.length };
}
