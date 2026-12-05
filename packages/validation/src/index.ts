import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { relative } from "node:path";
import yauzl from "yauzl";
import yazl from "yazl";
import type { ArtifactFile, ValidationResult } from "@skill-library/domain";
import { validateSkillMd } from "./skill-md.js";

export { readSkillDescription, readSkillName } from "./skill-md.js";
export { packForClaudeApp, readSkillFolder } from "./claude-app-zip.js";

// Rule catalog: docs/validation-rules.md

export interface PackageTreeEntry {
  path: string;
  content?: Uint8Array | string;
  /**
   * How to interpret string `content`. "utf8" (default) keeps the existing
   * text behavior; "base64" decodes binary assets (images, .pptx, etc.) so they
   * round-trip byte-for-byte over JSON. Ignored when content is already bytes.
   */
  encoding?: "utf8" | "base64";
  kind?: "file" | "directory";
}

/** Decode an entry's content to raw bytes, honoring its encoding. */
function entryBuffer(
  entry: Pick<Required<PackageTreeEntry>, "content" | "encoding">
): Buffer {
  if (typeof entry.content !== "string") {
    return Buffer.from(entry.content);
  }
  return Buffer.from(
    entry.content,
    entry.encoding === "base64" ? "base64" : "utf8"
  );
}

export function validatePackageTree(
  entries: PackageTreeEntry[]
): ValidationResult {
  const normalized = entries.map(normalizeEntry);
  const issues: ValidationResult["issues"] = normalized.flatMap((entry) =>
    validatePath(entry.path)
  );
  const safeEntries = normalized.filter(
    (entry) =>
      !validatePath(entry.path).some((issue) => issue.severity === "error")
  );
  const skillRoot = findSkillRoot(safeEntries.map((entry) => entry.path));

  if (!skillRoot) {
    issues.push({
      ruleId: "required-skill-md",
      severity: "error",
      message: "Package must contain exactly one skill root with SKILL.md.",
      path: "SKILL.md",
    });
  } else {
    const skillMdPath =
      skillRoot === "." ? "SKILL.md" : `${skillRoot}/SKILL.md`;
    const skillMdEntry = safeEntries.find(
      (entry) => entry.path === skillMdPath && entry.kind === "file"
    );

    if (skillMdEntry) {
      const content = entryBuffer(skillMdEntry).toString("utf8");
      issues.push(...validateSkillMd(content, skillRoot, skillMdPath));
    }
  }

  const files = safeEntries
    .map(toArtifactFile)
    .sort((left, right) => left.path.localeCompare(right.path));
  const digest = digestFiles(files);

  return {
    ok: !issues.some((issue) => issue.severity === "error"),
    digest,
    skillRoot,
    files,
    issues,
  };
}

export async function readPackageDirectory(
  rootDir: string
): Promise<PackageTreeEntry[]> {
  const entries: PackageTreeEntry[] = [];

  await collectDirectoryEntries(rootDir, rootDir, entries);

  return entries;
}

export async function readPackageZip(
  archivePath: string
): Promise<PackageTreeEntry[]> {
  return new Promise((resolve, reject) => {
    yauzl.open(archivePath, { lazyEntries: true }, (openError, zipFile) =>
      collectZipEntries(openError, zipFile, resolve, reject)
    );
  });
}

/**
 * Reads a zip held in memory. `maxUnpackedBytes` caps the total size of the
 * files once unpacked, so a small, highly compressed upload can't exhaust
 * memory; the declared sizes are checked before anything is unpacked, and
 * yauzl refuses an entry whose real size differs from the declared one.
 */
export async function readPackageZipBuffer(
  archive: Buffer,
  options: { maxUnpackedBytes?: number } = {}
): Promise<PackageTreeEntry[]> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(archive, { lazyEntries: true }, (openError, zipFile) =>
      collectZipEntries(
        openError,
        zipFile,
        resolve,
        reject,
        options.maxUnpackedBytes
      )
    );
  });
}

export class ZipTooLargeError extends Error {}

function collectZipEntries(
  openError: Error | null,
  zipFile: yauzl.ZipFile | undefined,
  resolve: (entries: PackageTreeEntry[]) => void,
  reject: (error: Error) => void,
  maxUnpackedBytes = Infinity
) {
  if (openError) {
    reject(openError);
    return;
  }

  if (!zipFile) {
    reject(new Error("Unable to open archive"));
    return;
  }

  const entries: PackageTreeEntry[] = [];
  let unpackedBytes = 0;

  zipFile.readEntry();
  zipFile.on("entry", (entry) => {
    unpackedBytes += entry.uncompressedSize;
    if (unpackedBytes > maxUnpackedBytes) {
      zipFile.close();
      reject(
        new ZipTooLargeError(
          `The archive unpacks to more than ${maxUnpackedBytes} bytes.`
        )
      );
      return;
    }

    if (entry.fileName.endsWith("/")) {
      entries.push({
        path: entry.fileName.replace(/\/$/, ""),
        kind: "directory",
      });
      zipFile.readEntry();
      return;
    }

    zipFile.openReadStream(entry, (streamError, stream) => {
      if (streamError) {
        reject(streamError);
        return;
      }

      if (!stream) {
        reject(new Error(`Unable to read archive entry: ${entry.fileName}`));
        return;
      }

      const chunks: Buffer[] = [];
      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.on("error", reject);
      stream.on("end", () => {
        entries.push({
          path: entry.fileName,
          content: Buffer.concat(chunks),
          kind: "file",
        });
        zipFile.readEntry();
      });
    });
  });
  zipFile.on("error", reject);
  zipFile.on("end", () => resolve(entries));
}

export async function packPackageZip(
  entries: PackageTreeEntry[]
): Promise<Buffer> {
  const zip = new yazl.ZipFile();

  for (const entry of entries
    .map(normalizeEntry)
    .sort((left, right) => left.path.localeCompare(right.path))) {
    if (entry.kind === "directory") {
      zip.addEmptyDirectory(entry.path);
      continue;
    }

    zip.addBuffer(entryBuffer(entry), entry.path);
  }

  zip.end();

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    zip.outputStream.on("data", (chunk: Buffer) => chunks.push(chunk));
    zip.outputStream.on("end", () => resolve(Buffer.concat(chunks)));
    zip.outputStream.on("error", reject);
  });
}

function normalizeEntry(entry: PackageTreeEntry): Required<PackageTreeEntry> {
  return {
    path: entry.path.replaceAll("\\", "/").replace(/^\/+/, ""),
    content: entry.content ?? "",
    encoding: entry.encoding ?? "utf8",
    kind: entry.kind ?? "file",
  };
}

async function collectDirectoryEntries(
  rootDir: string,
  currentDir: string,
  entries: PackageTreeEntry[]
) {
  const dirEntries = await readdir(currentDir, { withFileTypes: true });

  for (const dirEntry of dirEntries) {
    const absolutePath = `${currentDir}/${dirEntry.name}`;
    const path = relative(rootDir, absolutePath).replaceAll("\\", "/");

    if (dirEntry.isDirectory()) {
      entries.push({ path, kind: "directory" });
      await collectDirectoryEntries(rootDir, absolutePath, entries);
      continue;
    }

    if (dirEntry.isFile()) {
      entries.push({
        path,
        content: await readFile(absolutePath),
        kind: "file",
      });
    }
  }
}

function validatePath(path: string) {
  const issues = [];
  const segments = path.split("/");

  if (!path || path === ".") {
    issues.push({
      ruleId: "invalid-path",
      severity: "error" as const,
      message: "Package entries must have a file-relative path.",
      path,
    });
  }

  if (segments.includes("..")) {
    issues.push({
      ruleId: "path-traversal",
      severity: "error" as const,
      message: "Package entries cannot traverse outside the skill root.",
      path,
    });
  }

  return issues;
}

function findSkillRoot(paths: string[]): string | undefined {
  const roots = paths
    .filter((path) => path.endsWith("SKILL.md"))
    .map((path) => path.slice(0, -"SKILL.md".length).replace(/\/$/, ""))
    .map((root) => root || ".");

  return roots.length === 1 ? roots[0] : undefined;
}

function toArtifactFile(entry: Required<PackageTreeEntry>): ArtifactFile {
  const content = entryBuffer(entry);

  return {
    path: entry.path,
    size: entry.kind === "directory" ? 0 : content.byteLength,
    digest:
      entry.kind === "directory"
        ? ""
        : createHash("sha256").update(content).digest("hex"),
    kind: entry.kind,
  };
}

function digestFiles(files: ArtifactFile[]): string {
  const hash = createHash("sha256");

  for (const file of files) {
    hash.update(file.path);
    hash.update("\0");
    hash.update(file.kind);
    hash.update("\0");
    hash.update(file.digest);
    hash.update("\0");
  }

  return `sha256:${hash.digest("hex")}`;
}
