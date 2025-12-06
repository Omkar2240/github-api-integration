# API Integration CLI

Simple Node.js CLI that lists GitHub repositories and shows repo details.

**Files**
- `index.js` — CLI entrypoint
- `cache.json` — local cache created by the tool (auto-generated)

**Prerequisites**
- Node.js (v14+ recommended)
- Either `npm` or `pnpm` to install dependencies

**Install**
Open PowerShell in the project directory and run one of the following:

```powershell
npm install
# or, if you prefer pnpm
pnpm install
```

**Usage**
Run the CLI from the project root. Examples below use PowerShell on Windows.

- List public repos for a user:

```powershell
node .\index.js list octocat
```

- Filter by language or minimum stars:

```powershell
node .\index.js list octocat --language JavaScript
node .\index.js list octocat --minStars 10
node .\index.js list octocat --language TypeScript --minStars 5 --refresh
```

- Show a repository's details:

```powershell
node .\index.js show octocat Hello-World
node .\index.js show octocat Hello-World --refresh
```

- Show help:

```powershell
node .\index.js --help
```

**Notes**
- The CLI caches fetched user and repo lists to `cache.json`. Use the `--refresh` flag to force a fresh fetch.
- The GitHub API enforces rate limits for unauthenticated requests. If you hit rate limits frequently, you can use a personal access token (PAT) to increase limits.

  To run with a token (PowerShell example):

```powershell
$env:GITHUB_TOKEN = 'your_token_here'
node .\index.js list octocat --refresh
```

  The current code does not automatically add the token to requests. To make the script use `GITHUB_TOKEN`, add the header in `index.js` when creating the axios client, for example:

```js
const client = axios.create({
  baseURL: GITHUB_API,
  timeout: TIMEOUT_MS,
  headers: {
    'User-Agent': 'global-trend-assignment',
    ...(process.env.GITHUB_TOKEN ? { Authorization: `token ${process.env.GITHUB_TOKEN}` } : {}),
  },
});
```

**Troubleshooting**
- If you run `node .\index.js` with no command you'll see an error from `yargs` telling you a command is required — run `list` or `show` as shown above.
- If requests time out or network fails, the script prints an error and exits with a non-zero status.

**License**
This project has no license file. Add one if needed.
