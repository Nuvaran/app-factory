import type { GeneratedFile } from "@/lib/generated-project";

export type GithubPublishRequest = {
  repositoryFullName?: string;
  branch?: string;
  rootPath: string;
  files: GeneratedFile[];
  message: string;
};

export type GithubPublishResult = {
  status: "pushed" | "skipped";
  repositoryFullName?: string;
  branch?: string;
  url?: string;
  filesWritten: number;
  reason?: string;
};

export async function publishGeneratedProjectToGithub({
  repositoryFullName = process.env.GITHUB_REPOSITORY_FULL_NAME,
  branch = process.env.GITHUB_BRANCH || "main",
  rootPath,
  files,
  message,
}: GithubPublishRequest): Promise<GithubPublishResult> {
  const token = process.env.GITHUB_TOKEN;

  if (!token || !repositoryFullName) {
    return {
      status: "skipped",
      filesWritten: 0,
      reason: "Set GITHUB_TOKEN and GITHUB_REPOSITORY_FULL_NAME to push generated projects.",
    };
  }

  let filesWritten = 0;

  for (const file of files) {
    const path = `${rootPath}/${file.path}`.replace(/^\/+/, "");
    const existingSha = await fetchExistingSha({ token, repositoryFullName, path, branch });
    await putFile({
      token,
      repositoryFullName,
      branch,
      path,
      content: file.content,
      message,
      sha: existingSha,
    });
    filesWritten += 1;
  }

  return {
    status: "pushed",
    repositoryFullName,
    branch,
    filesWritten,
    url: `https://github.com/${repositoryFullName}/tree/${branch}/${rootPath}`,
  };
}

async function fetchExistingSha({
  token,
  repositoryFullName,
  path,
  branch,
}: {
  token: string;
  repositoryFullName: string;
  path: string;
  branch: string;
}) {
  const response = await fetch(
    `https://api.github.com/repos/${repositoryFullName}/contents/${encodeURIComponentPath(path)}?ref=${encodeURIComponent(branch)}`,
    {
      headers: githubHeaders(token),
    },
  );

  if (response.status === 404) {
    return undefined;
  }

  if (!response.ok) {
    throw new Error(`GitHub file lookup failed: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as { sha?: string };
  return data.sha;
}

async function putFile({
  token,
  repositoryFullName,
  branch,
  path,
  content,
  message,
  sha,
}: {
  token: string;
  repositoryFullName: string;
  branch: string;
  path: string;
  content: string;
  message: string;
  sha?: string;
}) {
  const response = await fetch(
    `https://api.github.com/repos/${repositoryFullName}/contents/${encodeURIComponentPath(path)}`,
    {
      method: "PUT",
      headers: githubHeaders(token),
      body: JSON.stringify({
        message,
        content: Buffer.from(content, "utf8").toString("base64"),
        branch,
        ...(sha ? { sha } : {}),
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`GitHub file write failed: ${response.status} ${await response.text()}`);
  }
}

function githubHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function encodeURIComponentPath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}
