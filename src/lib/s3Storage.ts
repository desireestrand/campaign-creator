import "server-only";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getStorageSettings } from "@/database/settings";
import { decryptSecret } from "@/lib/ai/secrets";

export interface S3Config {
  bucket: string;
  region: string;
  endpoint: string | null;
  publicUrl: string;
  accessKeyId: string;
  secretAccessKey: string;
  source: "settings" | "env";
}

const trimSlash = (url: string) => url.replace(/\/+$/, "");

function defaultPublicUrl(bucket: string, region: string, endpoint: string | null) {
  return endpoint
    ? `${trimSlash(endpoint)}/${bucket}`
    : `https://${bucket}.s3.${region}.amazonaws.com`;
}

export function buildS3Config(
  values: {
    bucket: string | null | undefined;
    region: string | null | undefined;
    endpoint?: string | null;
    publicUrl?: string | null;
    accessKeyId: string | null | undefined;
    secretAccessKey: string | null | undefined;
  },
  source: S3Config["source"],
): S3Config | null {
  const { bucket, region, accessKeyId, secretAccessKey } = values;
  if (!bucket || !region || !accessKeyId || !secretAccessKey) return null;
  const endpoint = values.endpoint || null;
  return {
    bucket,
    region,
    endpoint,
    publicUrl: trimSlash(values.publicUrl || defaultPublicUrl(bucket, region, endpoint)),
    accessKeyId,
    secretAccessKey,
    source,
  };
}

export async function resolveS3Config(): Promise<S3Config | null> {
  const s = await getStorageSettings();
  if (s.s3Bucket) {
    return buildS3Config(
      {
        bucket: s.s3Bucket,
        region: s.s3Region,
        endpoint: s.s3Endpoint,
        publicUrl: s.s3PublicUrl,
        accessKeyId: s.s3AccessKeyId,
        secretAccessKey: decryptSecret(s.s3SecretAccessKeyEncrypted),
      },
      "settings",
    );
  }
  const env = process.env;
  return buildS3Config(
    {
      bucket: env.S3_BUCKET,
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      publicUrl: env.S3_PUBLIC_URL,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    "env",
  );
}

function client(config: S3Config) {
  return new S3Client({
    region: config.region,
    ...(config.endpoint && { endpoint: config.endpoint, forcePathStyle: true }),
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

export async function s3Put(
  config: S3Config,
  key: string,
  data: Buffer,
  contentType: string,
) {
  await client(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: data,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
      // S3 can't send a CSP header like /uploads does. Opened directly, an
      // SVG could run scripts on the bucket's domain, so make browsers
      // download it instead. <img> ignores this and still renders it.
      ...(contentType === "image/svg+xml" && {
        ContentDisposition: "attachment",
      }),
    }),
  );
  return `${config.publicUrl}/${key}`;
}

export function s3KeyFromUrl(config: S3Config, url: string) {
  const prefix = `${config.publicUrl}/`;
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}

export async function s3Get(config: S3Config, key: string) {
  const res = await client(config).send(
    new GetObjectCommand({ Bucket: config.bucket, Key: key }),
  );
  if (!res.Body) return null;
  return {
    data: Buffer.from(await res.Body.transformToByteArray()),
    contentType: res.ContentType ?? "application/octet-stream",
  };
}

export async function s3DeletePrefix(config: S3Config, prefix: string) {
  const s3 = client(config);
  let token: string | undefined;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({
        Bucket: config.bucket,
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []));
    if (keys.length) {
      await s3.send(
        new DeleteObjectsCommand({ Bucket: config.bucket, Delete: { Objects: keys } }),
      );
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}

export async function s3DeleteKey(config: S3Config, key: string) {
  await client(config).send(
    new DeleteObjectsCommand({
      Bucket: config.bucket,
      Delete: { Objects: [{ Key: key }] },
    }),
  );
}

export async function s3Verify(config: S3Config) {
  await client(config).send(new HeadBucketCommand({ Bucket: config.bucket }));
}
