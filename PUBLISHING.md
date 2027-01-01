# Publishing

Status as of v0.1.0 (1 January 2027):

- GitHub repository: published at https://github.com/KUSHALPURIRI7/citetrust-mcp
- GitHub release v0.1.0: published
- npm: **not published**. The name `citetrust-mcp` was unclaimed on npm when checked, but publishing needs an npm account login.
- Official MCP Registry: **not published**. It needs the npm package to exist first, plus a registry login with GitHub (`io.github.KUSHALPURIRI7/*` namespace).

## 1. Publish to npm

```bash
cd citetrust-mcp
npm login                      # or: npm login --auth-type=web
npm whoami                     # confirm the account
npm ci
npm test                       # all tests must pass
npm pack --dry-run             # check that dist/, README.md, LICENSE and server.json are included
npm publish --access public
npm view citetrust-mcp version # should print 0.1.0
```

`package.json` already contains `"mcpName": "io.github.KUSHALPURIRI7/citetrust-mcp"`, which the MCP Registry uses to verify that the npm package belongs to this server. Do not remove it.

After npm publishing, the install snippets in the README can be simplified from `npx -y github:KUSHALPURIRI7/citetrust-mcp` to `npx -y citetrust-mcp`.

## 2. Publish to the official MCP Registry

`server.json` follows the registry schema `https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json` and validates against it.

```bash
# Install mcp-publisher (macOS/Linux)
curl -L "https://github.com/modelcontextprotocol/registry/releases/latest/download/mcp-publisher_$(uname -s | tr '[:upper:]' '[:lower:]')_$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/').tar.gz" | tar xz mcp-publisher

./mcp-publisher login github   # opens a GitHub device-code login; sign in as KUSHALPURIRI7
./mcp-publisher publish        # reads ./server.json
```

Check the listing:

```bash
curl "https://registry.modelcontextprotocol.io/v0/servers?search=io.github.KUSHALPURIRI7/citetrust-mcp"
```

For later versions, bump `version` in `package.json` and both `version` fields in `server.json`, publish to npm, then run `./mcp-publisher publish` again. Publishing can also be automated with GitHub Actions using OIDC; see the registry docs: https://github.com/modelcontextprotocol/registry/tree/main/docs

## 3. Glama and awesome-mcp-servers

[punkpeye/awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers) accepts new servers by pull request, but its CONTRIBUTING rules require the server to be listed and evaluated on Glama, with a Glama score badge in the list entry:

```
[![KUSHALPURIRI7/citetrust-mcp MCP server](https://glama.ai/mcp/servers/KUSHALPURIRI7/citetrust-mcp/badges/score.svg)](https://glama.ai/mcp/servers/KUSHALPURIRI7/citetrust-mcp)
```

Glama listing requires submitting the server at https://glama.ai/mcp/servers while signed in, and adding a Dockerfile in Glama's admin panel so it can build and start the server. Once the Glama listing has a score, open one PR that adds this line under **Security**, in alphabetical order:

```
- [KUSHALPURIRI7/citetrust-mcp](https://github.com/KUSHALPURIRI7/citetrust-mcp) [![KUSHALPURIRI7/citetrust-mcp MCP server](https://glama.ai/mcp/servers/KUSHALPURIRI7/citetrust-mcp/badges/score.svg)](https://glama.ai/mcp/servers/KUSHALPURIRI7/citetrust-mcp) 📇 🏠 🍎 🪟 🐧 - Local compliance tools: answer security questionnaires using only exact quotes from your own policy files with file and line citations (or "GAP: needs human input"), score privacy policies against 12 DPDP Act 2023 / Rules 2025 criteria, turn yes/no answers into a prioritised SOC 2 Security gap list, and get questionnaire templates by category.
```
