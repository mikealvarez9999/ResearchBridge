import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import type { CircularPdfAttachment, Posting } from "@/lib/types/domain";
import { MAX_CIRCULAR_PDF_BYTES } from "@/lib/validators/posting";

export const CIRCULAR_BUCKET_NAME = "posting-circulars";
const PDF_MAGIC_PREFIX = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

const globalForStorage = globalThis as typeof globalThis & {
  __rbLocalCircularFiles?: Map<string, { bytes: Uint8Array; name: string }>;
};

const localCircularFiles =
  globalForStorage.__rbLocalCircularFiles ??
  (globalForStorage.__rbLocalCircularFiles = new Map<
    string,
    { bytes: Uint8Array; name: string }
  >());

export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < PDF_MAGIC_PREFIX.length) return false;
  return PDF_MAGIC_PREFIX.every((byte, idx) => bytes[idx] === byte);
}

export function sanitizeCircularFilename(filename: string): string {
  const base = filename
    .trim()
    .toLowerCase()
    .replace(/\.pdf$/i, "")
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "circular"}.pdf`;
}

export function buildCircularStoragePath(input: {
  filename: string;
  isDemo: boolean;
  demoSessionId: string | null;
  postingKey?: string;
}): string {
  const safeName = sanitizeCircularFilename(input.filename);
  const folder = input.postingKey?.trim() || "drafts";
  const prefix =
    input.isDemo && input.demoSessionId
      ? `demo/${input.demoSessionId}/${folder}`
      : `pilot/${folder}`;
  const uniqueId = crypto.randomUUID().slice(0, 8);
  return `${prefix}/${uniqueId}-${safeName}`;
}

function getSupabaseAdminClient() {
  const env = getEnv();
  if (!env.hasSupabaseStorage) return null;
  return createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function uploadCircularPdf(input: {
  bytes: Uint8Array;
  filename: string;
  isDemo: boolean;
  demoSessionId: string | null;
  postingKey?: string;
}): Promise<CircularPdfAttachment> {
  if (input.bytes.byteLength <= 0) {
    throw new Error("EMPTY_PDF_FILE");
  }
  if (input.bytes.byteLength > MAX_CIRCULAR_PDF_BYTES) {
    throw new Error("PAYLOAD_TOO_LARGE");
  }
  if (!hasPdfMagicBytes(input.bytes)) {
    throw new Error("INVALID_PDF_MAGIC_BYTES");
  }

  const storagePath = buildCircularStoragePath({
    filename: input.filename,
    isDemo: input.isDemo,
    demoSessionId: input.demoSessionId,
    postingKey: input.postingKey,
  });

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { error } = await supabase.storage
      .from(CIRCULAR_BUCKET_NAME)
      .upload(storagePath, input.bytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (error) {
      throw new Error(`SUPABASE_STORAGE_UPLOAD_FAILED: ${error.message}`);
    }
  } else {
    localCircularFiles.set(storagePath, {
      bytes: new Uint8Array(input.bytes),
      name: input.filename,
    });
  }

  return {
    path: storagePath,
    name: input.filename,
    sizeBytes: input.bytes.byteLength,
    uploadedAt: new Date().toISOString(),
  };
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function buildFallbackCircularPdfBytes(posting: Posting): Uint8Array {
  const title = escapePdfText(posting.title);
  const faculty = escapePdfText(
    `${posting.facultyName} (${posting.facultyDesignation})`
  );
  const filename = escapePdfText(posting.circularPdf?.name ?? "project-circular.pdf");
  const streamContent = `BT\n/F1 14 Tf\n50 750 Td\n(${title}) Tj\n0 -24 Td\n/F1 11 Tf\n(Supervisor: ${faculty}) Tj\n0 -20 Td\n(Document: ${filename}) Tj\n0 -20 Td\n(IUB CSE ResearchBridge Circular) Tj\nET`;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new TextEncoder().encode(body);
}

export async function getCircularDownloadResponseByPath(input: {
  path: string;
  name: string;
  inline?: boolean;
  fallbackPosting?: Posting;
}): Promise<Response> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase.storage
      .from(CIRCULAR_BUCKET_NAME)
      .createSignedUrl(input.path, 120, {
        download: input.inline ? undefined : input.name,
      });
    if (!error && data?.signedUrl) {
      return NextResponse.redirect(data.signedUrl, { status: 302 });
    }
  }

  const stored = localCircularFiles.get(input.path);
  if (!stored && !input.fallbackPosting) {
    return NextResponse.json(
      { message: "Circular PDF not found for this posting." },
      { status: 404 }
    );
  }

  const bytes = stored
    ? stored.bytes
    : buildFallbackCircularPdfBytes(input.fallbackPosting!);
  const disposition = input.inline ? "inline" : "attachment";
  const safeHeaderName = input.name.replace(/"/g, "");

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${disposition}; filename="${safeHeaderName}"`,
      "cache-control": "private, no-store",
    },
  });
}

export async function getCircularDownloadResponse(input: {
  posting: Posting;
  inline?: boolean;
}): Promise<Response> {
  const circular = input.posting.circularPdf;
  if (!circular) {
    return NextResponse.json(
      { message: "This posting does not have an attached circular PDF." },
      { status: 404 }
    );
  }

  return getCircularDownloadResponseByPath({
    path: circular.path,
    name: circular.name,
    inline: input.inline,
    fallbackPosting: input.posting,
  });
}
