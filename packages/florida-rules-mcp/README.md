# @lanai/florida-rules-mcp

An MCP server that tells an agent what a Florida home really costs, with the law behind every number. It runs
[@lanai/florida-rules](../florida-rules/README.md) over stdio.

```json
{
  "mcpServers": {
    "florida-rules": {
      "command": "npx",
      "args": ["-y", "@lanai/florida-rules-mcp"]
    }
  }
}
```

| Tool                         | Arguments            | Returns                                                                    |
| ---------------------------- | -------------------- | -------------------------------------------------------------------------- |
| `florida_home_cost_estimate` | `inputs`             | Every Cost line with its amount, `citation`, `url` and `verifiedOn`        |
| `florida_law_for_cost_line`  | `costLine`, `inputs` | The plain answers for one Cost line, such as `deedDocStamps`, and its law  |
| `florida_law_changes_since`  | `since` (YYYY-MM-DD) | The laws behind home costs that take effect or sunset on or after that day |

Every number in a result sits next to the Citation of the law that sets it and the date that law was last verified.
Estimates only: verify with your closing agent before you rely on any number.

## License

Source-available under the repository's [LICENSE](https://github.com/lanaihq/lanai/blob/main/LICENSE): free for
individuals and for evaluation, business use under a signed agreement.

The license and its business-use clause are **Needs professional sign-off**
([register row 10](https://github.com/lanaihq/lanai/blob/main/docs/legal/sign-offs.md)).
