import type { GeneratedFile } from "@/lib/generated-project";
import type { Platform } from "@/lib/factory";

export type DeploymentRequest = {
  platform: Platform;
  projectName: string;
  files: GeneratedFile[];
};

export type DeploymentResult = {
  status: "deployed" | "prepared" | "skipped";
  target: "Vercel" | "Expo";
  url?: string;
  reason?: string;
  deploymentSteps: string[];
  checks: string[];
};

export async function deployGeneratedProject({
  platform,
  projectName,
  files,
}: DeploymentRequest): Promise<DeploymentResult> {
  if (platform === "React Native") {
    return deployExpoProject(projectName);
  }

  return deployVercelProject(projectName, files);
}

async function deployVercelProject(projectName: string, files: GeneratedFile[]): Promise<DeploymentResult> {
  const token = process.env.VERCEL_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID;

  if (!token) {
    return {
      status: "prepared",
      target: "Vercel",
      reason: "Set VERCEL_TOKEN to deploy generated web apps.",
      deploymentSteps: ["create generated project files", "push to GitHub if configured", "set VERCEL_TOKEN", "deploy to Vercel"],
      checks: ["generated files are ready", "deployment credentials missing"],
    };
  }

  const url = new URL("https://api.vercel.com/v13/deployments");
  if (teamId) {
    url.searchParams.set("teamId", teamId);
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: process.env.VERCEL_PROJECT_NAME || projectName,
      project: process.env.VERCEL_PROJECT_NAME || projectName,
      files: files.map((file) => ({
        file: file.path,
        data: file.content,
      })),
      projectSettings: {
        framework: "nextjs",
        buildCommand: "next build",
        installCommand: "npm install",
      },
      target: "production",
    }),
  });

  if (!response.ok) {
    return {
      status: "prepared",
      target: "Vercel",
      reason: `Vercel deployment failed: ${response.status} ${await response.text()}`,
      deploymentSteps: ["fix Vercel credentials or project settings", "retry deployment"],
      checks: ["generated files are ready", "deployment request failed"],
    };
  }

  const data = (await response.json()) as { url?: string };
  const deploymentUrl = data.url ? `https://${data.url}` : undefined;

  return {
    status: deploymentUrl ? "deployed" : "prepared",
    target: "Vercel",
    url: deploymentUrl,
    deploymentSteps: ["generated files sent to Vercel REST API", "Vercel created deployment"],
    checks: ["deployment request accepted", deploymentUrl ? "live demo URL returned" : "deployment URL pending"],
  };
}

function deployExpoProject(projectName: string): DeploymentResult {
  const token = process.env.EXPO_TOKEN;
  const projectId = process.env.EXPO_PROJECT_ID;

  if (!token || !projectId) {
    return {
      status: "prepared",
      target: "Expo",
      reason: "Set EXPO_TOKEN and EXPO_PROJECT_ID to publish mobile builds through Expo/EAS.",
      deploymentSteps: ["create Expo project files", "configure EAS project", "set EXPO_TOKEN and EXPO_PROJECT_ID", "run EAS build/update"],
      checks: ["generated mobile project is ready", "Expo credentials missing"],
    };
  }

  return {
    status: "prepared",
    target: "Expo",
    url: `https://expo.dev/accounts/${projectId}/projects/${projectName}`,
    reason: "Expo direct publishing is prepared; EAS build execution should run in a worker with Expo CLI installed.",
    deploymentSteps: ["generated Expo project files", "EAS project metadata configured", "ready for EAS build/update worker"],
    checks: ["Expo credentials detected", "mobile deployment worker required"],
  };
}
