import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { vi } from 'vitest';

/** The normative contract; tests use its response examples as mock payloads. */
const contractPath = resolve(import.meta.dirname, '../../../api/openapi.yaml');

type Json = Record<string, unknown>;

const spec = parse(readFileSync(contractPath, 'utf8')) as Json;

function resolveRef(node: Json): Json {
  const ref = node.$ref;
  if (typeof ref !== 'string') return node;
  const target = ref
    .replace(/^#\//, '')
    .split('/')
    .reduce<unknown>((acc, part) => (acc as Json)[part], spec);
  return resolveRef(target as Json);
}

export interface ContractExample {
  status: number;
  contentType: string;
  body: unknown;
}

/** Looks up `paths[path][method].responses[status].content.*.examples[name].value`. */
export function contractExample(
  path: string,
  status: number,
  name: string,
  method = 'get',
): ContractExample {
  const operation = ((spec.paths as Json)[path] as Json)[method] as Json;
  const response = resolveRef((operation.responses as Json)[String(status)] as Json);
  const [contentType, media] = Object.entries(response.content as Json)[0] as [string, Json];
  const example = (media.examples as Json)[name] as Json | undefined;
  if (!example) throw new Error(`No example '${name}' for ${method.toUpperCase()} ${path} ${status}`);
  return { status, contentType, body: structuredClone(resolveRef(example).value) };
}

export function contractExampleNames(path: string, status: number, method = 'get'): string[] {
  const operation = ((spec.paths as Json)[path] as Json)[method] as Json;
  const response = resolveRef((operation.responses as Json)[String(status)] as Json);
  const [, media] = Object.entries(response.content as Json)[0] as [string, Json];
  return Object.keys(media.examples as Json);
}

export function toResponse(example: ContractExample): Response {
  return new Response(JSON.stringify(example.body), {
    status: example.status,
    headers: { 'content-type': example.contentType },
  });
}

type Route =
  | ContractExample
  | Error
  | Promise<ContractExample | Error>
  | (() => ContractExample | Error | Promise<ContractExample | Error>);

/**
 * Stubs global fetch. Routes are keyed by pathname (e.g. '/api/v1/companies').
 * Values may be swapped later via the returned `routes` object. Returns recorded request URLs.
 */
export function mockApi(initial: Record<string, Route>) {
  const routes: Record<string, Route> = { ...initial };
  const calls: string[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push(raw);
    const url = new URL(raw, 'http://localhost');
    let route = routes[url.pathname];
    if (typeof route === 'function') route = await route();
    if (route instanceof Promise) route = await route;
    if (route === undefined) throw new Error(`Unmocked request: ${raw}`);
    if (route instanceof Error) throw route;
    return toResponse(route);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { routes, calls, fetchMock };
}

/** Standard happy-path routes built purely from contract examples. */
export function defaultRoutes(): Record<string, Route> {
  return {
    '/api/v1/environment': contractExample('/api/v1/environment', 200, 'local'),
    '/api/v1/health': contractExample('/api/v1/health', 200, 'up'),
    '/api/v1/companies': contractExample('/api/v1/companies', 200, 'default'),
    '/api/v1/companies/AURX': contractExample('/api/v1/companies/{ticker}', 200, 'aurora'),
    '/api/v1/companies/AURX/history': contractExample(
      '/api/v1/companies/{ticker}/history',
      200,
      'aurora',
    ),
    '/api/v1/companies/ZZZZ/history': contractExample(
      '/api/v1/companies/{ticker}/history',
      404,
      'notFound',
    ),
  };
}
