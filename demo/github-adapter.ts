import type { WorkbenchAdapter, WorkbenchNode } from '@/index';

// An example of a custom adapter over a third-party API (#41). It is not part
// of the package: copy it and adjust it to your source.

export interface GithubAdapterOptions {
  owner: string;
  repo: string;
  /** Branch, tag or commit SHA. Defaults to the repository's default branch. */
  ref?: string;
  /**
   * Extra request headers. Never put a personal access token here in browser
   * code: send it from a server-side proxy reached through `baseUrl`.
   */
  headers?: Record<string, string>;
  /** API base URL, for a proxy. Defaults to `https://api.github.com`. */
  baseUrl?: string;
}

/** One entry of a Contents API directory listing. */
interface GithubContent {
  name: string;
  path: string;
  type: string;
  /** `null` for a submodule, which a listing reports as `type: 'file'`. */
  download_url: string | null;
}

const kindOrder = { directory: 0, file: 1 } as const;

// Directories first, then by name, like `createFsAdapter`.
const compareNodes = (a: WorkbenchNode, b: WorkbenchNode) => {
  if (a.kind !== b.kind) {
    return kindOrder[a.kind] - kindOrder[b.kind];
  }

  return a.name.localeCompare(b.name);
};

// Submodules point at other repositories, so they are left out. A symlink is
// listed as a file and reads as its target's contents.
const toNode = ({ name, path, type, download_url }: GithubContent) => {
  if (type === 'dir') {
    return { id: path, name, kind: 'directory' } satisfies WorkbenchNode;
  }

  if (type === 'file' && download_url !== null) {
    return { id: path, name, kind: 'file' } satisfies WorkbenchNode;
  }

  return undefined;
};

const describeFailure = (method: string, path: string, response: Response) => {
  const target = `${method} ${path || '/'} failed: ${response.status}`;
  const isRateLimited =
    (response.status === 403 || response.status === 429) &&
    response.headers.get('x-ratelimit-remaining') === '0';

  if (!isRateLimited) {
    return target;
  }

  const reset = Number(response.headers.get('x-ratelimit-reset'));
  const resetAt = new Date(reset * 1000).toLocaleTimeString();

  return `${target} (GitHub API rate limit reached; it resets at ${resetAt})`;
};

/**
 * A read-only adapter over the GitHub Contents API. Listing is lazy, one
 * directory per request, so every expanded folder and opened file costs one
 * request against the rate limit (60 an hour per IP without a token).
 */
export const createGithubAdapter = ({
  owner,
  repo,
  ref,
  headers,
  baseUrl = 'https://api.github.com',
}: GithubAdapterOptions): WorkbenchAdapter => {
  const request = async (method: string, path: string, accept: string) => {
    const encodedPath = path.split('/').map(encodeURIComponent).join('/');
    const url = new URL(
      `${baseUrl}/repos/${owner}/${repo}/contents/${encodedPath}`,
    );

    if (ref) {
      url.searchParams.set('ref', ref);
    }

    const response = await fetch(url, {
      headers: {
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...headers,
      },
    });

    if (!response.ok) {
      throw new Error(describeFailure(method, path, response));
    }

    return response;
  };

  const list = async (method: string, path: string) => {
    const response = await request(method, path, 'application/vnd.github+json');
    const contents: unknown = await response.json();

    if (!Array.isArray(contents)) {
      throw new Error(`${method} ${path || '/'} is not a directory`);
    }

    return (contents as GithubContent[])
      .map(toNode)
      .filter(node => node !== undefined)
      .sort(compareNodes);
  };

  return {
    getTree: () => list('getTree', ''),
    loadChildren: node => list('loadChildren', node.id),
    readFile: async node => {
      const response = await request(
        'readFile',
        node.id,
        'application/vnd.github.raw+json',
      );

      return response.text();
    },
    writeFile: async () => {
      throw new Error('The GitHub adapter is read-only.');
    },
  };
};
