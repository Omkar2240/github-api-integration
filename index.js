#!/usr/bin/env node
const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const CACHE_FILE = path.resolve(__dirname, 'cache.json');
const GITHUB_API = 'https://api.github.com';
const TIMEOUT_MS = 7000;

const client = axios.create({
  baseURL: GITHUB_API,
  timeout: TIMEOUT_MS,
  headers: { 'User-Agent': 'global-trend-assignment' },
});

async function readCache() {
  try {
    const raw = await fs.readFile(CACHE_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
}

async function writeCache(data) {
  await fs.writeFile(CACHE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

async function fetchUser(username, forceRefresh = false) {
  const cache = await readCache();
  if (!forceRefresh && cache.users && cache.users[username]) return cache.users[username];

  try {
    const res = await client.get(`/users/${encodeURIComponent(username)}`);
    const user = res.data;
    cache.users = cache.users || {};
    cache.users[username] = { fetchedAt: new Date().toISOString(), data: user };
    await writeCache(cache);
    return cache.users[username];
  } catch (err) {
    handleAxiosError(err, `fetching user ${username}`);
  }
}

async function fetchRepos(username, forceRefresh = false) {
  const cache = await readCache();
  if (!forceRefresh && cache.repos && cache.repos[username]) return cache.repos[username];

  try {
    const res = await client.get(`/users/${encodeURIComponent(username)}/repos`, {
      params: { per_page: 100, sort: 'updated' },
    });
    const repos = res.data;
    cache.repos = cache.repos || {};
    cache.repos[username] = { fetchedAt: new Date().toISOString(), data: repos };
    await writeCache(cache);
    return cache.repos[username];
  } catch (err) {
    handleAxiosError(err, `fetching repos for ${username}`);
  }
}

function handleAxiosError(err, context = '') {
  if (err.code === 'ECONNABORTED') {
    console.error(`Timeout while ${context}.`);
    process.exit(2);
  }
  if (err.response) {
    console.error(`HTTP ${err.response.status} response while ${context}:`, err.response.data && err.response.data.message ? err.response.data.message : err.response.data);
    process.exit(3);
  } else if (err.request) {
    console.error(`No response received while ${context}. Network issue?`);
    process.exit(4);
  } else {
    console.error(`Error ${context}:`, err.message);
    process.exit(5);
  }
}

function filterRepos(repos, { language, minStars }) {
  return repos.filter(r => {
    if (language && (!r.language || r.language.toLowerCase() !== language.toLowerCase())) return false;
    if (minStars && (r.stargazers_count < Number(minStars))) return false;
    return true;
  });
}

async function main() {
  const argv = yargs(hideBin(process.argv))
    .command('list <username>', 'List repos for a user', y => y
      .positional('username', { type: 'string' })
      .option('language', { type: 'string', describe: 'Filter by language' })
      .option('minStars', { type: 'number', describe: 'Min stars' })
      .option('refresh', { type: 'boolean', default: false, describe: 'Force refresh cache' }))
    .command('show <username> <repo>', 'Show detailed repo info', y => y
      .positional('username', { type: 'string' })
      .positional('repo', { type: 'string' })
      .option('refresh', { type: 'boolean', default: false }))
    .demandCommand(1)
    .help()
    .argv;

  const [cmd] = argv._;

  if (cmd === 'list') {
    const username = argv.username;
    const userWrap = await fetchUser(username, argv.refresh);
    if (!userWrap || !userWrap.data) {
      console.error('User not found or malformed response.');
      process.exit(6);
    }
    const reposWrap = await fetchRepos(username, argv.refresh);
    const repos = reposWrap && reposWrap.data ? reposWrap.data : [];
    const filtered = filterRepos(repos, { language: argv.language, minStars: argv.minStars });
    if (!filtered.length) {
      console.log('No repositories matched your filters.');
      return;
    }
    console.table(filtered.map(r => ({
      id: r.id, name: r.name, language: r.language, stars: r.stargazers_count, forks: r.forks_count, updated: r.updated_at
    })));
  } else if (cmd === 'show') {
    const username = argv.username;
    const repoName = argv.repo;
    try {
      const res = await client.get(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repoName)}`);
      const r = res.data;
      // basic validations
      if (!r || !r.id || !r.name) {
        console.error('Malformed repo response.');
        process.exit(7);
      }
      console.log('--- Repository details ---');
      console.log(`Name: ${r.full_name}`);
      console.log(`ID: ${r.id}`);
      console.log(`Description: ${r.description || '—'}`);
      console.log(`Language: ${r.language}`);
      console.log(`Stars: ${r.stargazers_count}`);
      console.log(`Forks: ${r.forks_count}`);
      console.log(`Open Issues: ${r.open_issues_count}`);
      console.log(`URL: ${r.html_url}`);
      console.log(`Pushed at: ${r.pushed_at}`);
    } catch (err) {
      handleAxiosError(err, `fetching repo ${username}/${repoName}`);
    }
  } else {
    console.error('Unknown command');
    process.exit(1);
  }
}

main();
