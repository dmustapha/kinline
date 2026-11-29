// File: web/lib/share.ts
// Invite-your-backer link (E-3). Pure functions, no network: the pledge link with the borrower prefilled, the
// WhatsApp share URL, the plain-language message, and a QR code model drawn locally.
// A link is not an on-chain relationship; the copy says "link" and names the pledge as a gift.
import qrcode from "qrcode-generator";
import { isAddress } from "viem";

export const PLEDGE_PATH = "/app/pledge";

/** The pledge page with the borrower address prefilled. Throws on a malformed address so a bad link is never shown. */
export function buildPledgeLink(origin: string, borrower: string): string {
  if (!isAddress(borrower)) throw new Error("Not a valid wallet address, so no invite link was made.");
  const base = origin.replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+$/.test(base)) throw new Error("The site address is missing, so no invite link was made.");
  return `${base}${PLEDGE_PATH}?borrower=${borrower}`;
}

/** What the backer reads in WhatsApp. States the gift nature and the refund rules in plain words. */
export function inviteMessage(link: string): string {
  return [
    "Hi, I took a small dollar loan on QIELend and I would like you to back it.",
    "If you open this link you can set aside a small pledge. It stays your money in a contract that can only be spent on repaying my loan, and only when my loan gets close to the danger line.",
    "Treat it as a gift: if my loan needs help, part of it is spent on my debt and does not come back. Whatever is not spent returns to you when I repay, or after 30 days if I do not.",
    link,
  ].join("\n\n");
}

/** A wa.me deep link that opens WhatsApp with the message ready to send. */
export function buildWhatsAppUrl(link: string): string {
  return `https://wa.me/?text=${encodeURIComponent(inviteMessage(link))}`;
}

export interface QrModel {
  /** Modules per side, quiet zone included. */
  size: number;
  /** SVG path data: one 1x1 square per dark module. */
  path: string;
}

const QUIET_ZONE = 4;

/** Builds a QR code model offline. Error correction level M; the link fits version 4 to 6. */
export function buildQrModel(text: string): QrModel {
  if (text.length === 0 || text.length > 300) throw new Error("The link is too long or empty to draw as a QR code.");
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const squares: string[] = [];
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) squares.push(`M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`);
    }
  }
  return { size: count + QUIET_ZONE * 2, path: squares.join("") };
}
