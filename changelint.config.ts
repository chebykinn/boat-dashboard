import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  findChange,
  listEnvFiles,
  listOpenPullRequests,
  listRemotes,
  listRepositoryRoot,
  readBranchStates,
  readCommitChangedLines,
  readCommitDiff,
  readCommitMessage,
  readDisk,
  readGitOperation,
  readMachine,
  readPendingCommits,
  readPullRequestStacks,
  readUsages,
  runCommand,
} from "changelint";

const root = import.meta.dirname;

function run(command: string, args: string[]): string {
  try {
    return execFileSync(command, args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    const failed = error as { stdout?: string; stderr?: string };
    return `${failed.stdout ?? ""}${failed.stderr ?? ""}`;
  }
}

function mainProtection() {
  const hook = resolve(root, run("git", ["rev-parse", "--git-path", "hooks/pre-push"]).trim());
  const endpoint = "repos/{owner}/{repo}/branches/main/protection";
  return {
    prePushHook: existsSync(hook) ? readFileSync(hook, "utf8") : null,
    branchProtection: { command: `gh api ${endpoint}`, output: run("gh", ["api", endpoint]) },
  };
}

const packageJson = readFileSync(resolve(root, "package.json"), "utf8");
const { scripts } = JSON.parse(packageJson) as { scripts: Record<string, string | undefined> };
const commands = (["lint", "typecheck", "test"] as const).flatMap((kind) => {
  const line = packageJson.split("\n").findIndex((text) => text.includes(`"${kind}":`)) + 1;
  const command = scripts[kind];
  return line && command ? [{ kind, command, file: "package.json", line, covers: "all" as const }] : [];
});
function exportedNames(path: string, content: string): string[] {
  if (!/\.tsx?$/.test(path)) return [];
  return [...content.matchAll(/^export (?:async )?(?:function|const|type|class) (\w+)/gm)].map((match) => match[1]!);
}

const change = findChange();
const isCode = (path: string) => /\.tsx?$/.test(path);
const changeConsumers = readUsages(exportedNames, change).map((file) => ({ ...file, usedBy: file.usedBy.filter((usage) => isCode(usage.path)) }));
const consumerPaths = [...new Set(changeConsumers.flatMap((file) => file.usedBy.map((usage) => usage.path)))];
const contentAfter = (path: string) => (change.hash ? run("git", ["show", `${change.hash}:${path}`]) : readFileSync(resolve(root, path), "utf8"));
const openPullRequests = listOpenPullRequests();
const pendingCommits = readPendingCommits().map((commit) => {
  const open = openPullRequests.find((each) => each.branch === commit.branch);
  return { ...commit, pullRequest: open ? `#${open.number}` : null };
});
const machine = readMachine();
const disk = readDisk(root);
const rootEntries = listRepositoryRoot();

export default {
  state: {
    rootEntries,
    remotes: listRemotes(),
    remoteUrls: listRemotes().map((remote) => run("git", ["remote", "get-url", remote]).trim()),
    packageManager: rootEntries.includes("bun.lock") ? "bun" : null,
    envFiles: listEnvFiles(),
    mainProtection: mainProtection(),
    lintCommand: "bun run lint",
    typecheckCommand: "bun run typecheck",
    testCommand: "bun run test",
    buildCommand: { absent: "Bun runs the TypeScript server directly and bundles web/index.html when it starts, so there is no build output to produce or ship" },
    commandScripts: { lint: scripts.lint ?? null, test: scripts.test ?? null },
    commandSourceFiles: [{ path: "package.json", content: packageJson }],
    modules: ["."],
    moduleDependencies: [{ path: ".", dependsOn: [] }],
    // Neither the repository nor GitHub had a pipeline when this was written: fill it in when one is added.
    ci: [],
    production: { no_deployment: "A dashboard run with `bun run start` on the user's own machine, as the README describes; the repository has no deployment" },
    commands,
    disabledModules: [],
    testFiles: run("git", ["ls-files", "--cached", "--others", "--exclude-standard", "--", "*.test.ts", "*.test.tsx"]).split("\n").filter(Boolean),
    machine,
    disk,
    lintResult: await runCommand("bun run lint", { kind: "lint" }),
    typecheckResult: await runCommand("bun run typecheck", { kind: "typecheck" }),
    testResult: await runCommand("bun run test", { kind: "test" }),
    buildResult: null,
    changeSource: change.source,
    commitHash: change.hash,
    commitMessage: readCommitMessage(change),
    commitChangedLines: readCommitChangedLines(change),
    commitDiff: readCommitDiff(change),
    changeConsumers,
    consumerFiles: consumerPaths.map((path) => ({ path, content: contentAfter(path) })),
    gitOperation: readGitOperation(),
    pendingCommits,
    branchStates: readBranchStates(pendingCommits, { fetch: false }),
    openPullRequests,
    pullRequestStacks: readPullRequestStacks(pendingCommits),
  },
};
